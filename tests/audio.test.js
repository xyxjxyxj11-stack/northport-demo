'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {audioKit,syncAudio}=require('../src/sea-audio');
const M=require('../src/sim'),B=require('../src/bank');
const {Client}=require('../src/client'),{Learner}=require('../src/learner');
function round(quick=true){
 const events=[],kit={sfx:n=>events.push(n),load(){},save(){},sound(){}};
 const learn=new Learner(kit),a=Object.create(Client.prototype);
 Object.assign(a,{kit,learn,pref:learn.pref,sim:M.create(42,-1,quick),side:0,netPlay:false,net:{tick(){},cmd(){return true}},
  time:0,speed:1,roundId:'audio',ids:[0,1,2,3,4],units:[0],answers:[],paint(){}});
 a.setup();events.length=0;
 const run=n=>{for(let i=0;i<Math.round(n*5);i++)a.run(a.last+200)};
 return {a,events,run}
}
const move=(k,to)=>({kind:'move',k,to});
test('only leaving a berth plays the chain, rerouting and opponent orders stay quiet',()=>{
 const {a,events,run}=round();
 a.cmd(move(0,0));a.cmd(move(0,2));a.cmd(move(0,2));a.cmd(move(0,3));
 M.issue(a.sim,1,move(0,4));run(.6);
 assert.deepEqual(events,['anchor']);
 run(1.6);assert.deepEqual(events,['anchor','wake']);
 run(5);events.length=0;run(3);assert(!events.includes('wake'));
 a.cmd(move(0,0));assert.equal(events.at(-1),'anchor');
 a.pop('pause');run(3);a.close();assert.equal(events.filter(n=>n==='anchor').length,1)
});
test('a whole formation shares one launch and one wake at wall-clock speed',()=>{
 const {a,events,run}=round(false);
 M.issue(a.sim,0,move(0,1));M.issue(a.sim,0,move(1,1));
 syncAudio(a);a.speed=8;run(1.8);assert.deepEqual(events,['anchor']);
 run(1.2);assert.deepEqual(events,['anchor','wake']);
 events.length=0;a.setup();assert.deepEqual(events,[]);
 Object.assign(a.sim.ships[0],{at:-2,back:6});syncAudio(a);
 Object.assign(a.sim.ships[0],{at:0,back:0});syncAudio(a);
 assert.deepEqual(events,[])
});
test('the impact follows the first simultaneous presence on an island, once per clash',()=>{
 const {a,events,run}=round();
 a.cmd(move(0,2));M.issue(a.sim,1,move(0,2));run(9);
 assert(!events.includes('impact'));
 run(4);assert.equal(events.filter(n=>n==='impact').length,1);
 M.issue(a.sim,1,move(0,3));run(.6);
 M.issue(a.sim,1,move(0,2));run(2);
 assert.equal(events.filter(n=>n==='impact').length,2)
});
test('shipbuilding, a full wind meter and a rejected boost do not play a gust',()=>{
 const {a,events}=round();
 a.ask();a.answer(B.get(0).correct);
 assert.match(a.answers[0].reward,/造船/);assert.deepEqual(events,['coin']);
 a.cmd({kind:'boost'});a.cmd({kind:'boost'});
 assert.deepEqual(events,['coin','gust']);
 const classic=round(false),c=classic.a;c.cmd(move(0,2));
 for(let i=0;i<5;i++){c.ask();c.answer(B.get(i).correct)}
 assert.equal(c.sim.players[0].boostUntil,20);
 assert.equal(classic.events.filter(n=>n==='gust').length,4);
 assert.match(c.answers[4].reward,/已满/)
});
test('online audio waits for server state and does not replay on reconnect, duplicate frames or pause',()=>{
 const {a,events}=round();a.room='123456';a.netPlay=true;a.side=1;
 const g=M.create(131,-1,true);
 const frame=(paused=false)=>a.remoteFrame({id:'net',state:structuredClone(g),answers:[],units:[],ids:[],net:{paused}});
 M.issue(g,1,move(0,2));frame();events.length=0;
 a.cmd(move(1,4));frame();assert.deepEqual(events,[]);
 M.issue(g,1,move(1,4));frame();frame();assert.deepEqual(events,['anchor']);
 M.issue(g,0,move(0,2));M.issue(g,0,{kind:'boost'});frame();
 assert.deepEqual(events,['anchor']);
 frame(true);M.issue(g,1,{kind:'boost'});frame(true);frame();frame();
 assert.deepEqual(events,['anchor']);
 a.offline=true;syncAudio(a);
 a.offline=false;syncAudio(a);a.time+=4;syncAudio(a);
 g.ports[4].force=[1,1];frame();
 assert.deepEqual(events,['anchor']);
 g.ports[4].force=[0,1];frame();g.ports[4].force=[1,1];frame();
 assert.deepEqual(events,['anchor','impact']);
 const before=JSON.stringify(g);
 for(let i=0;i<80;i++)syncAudio(a);
 assert.equal(JSON.stringify(a.sim),before)
});
function mixer(state='running'){
 const clips=[],buffers=[],sources=[],contexts=[];
 const open=()=>{
  if(state==='missing')return;
  const c={state,currentTime:0,closed:false,resumes:0,
   resume(){this.resumes++},close(){this.closed=true},
   createBuffer(ch,n,rate){
    const data=new Float32Array(n);buffers.push({data,rate,ch});
    return {getChannelData:()=>data}
   },
   createBufferSource(){
    const s={connect(){},start(){this.live=true},stop(){this.live=false},disconnect(){this.disconnected=true}};
    sources.push(s);return s
   }
  };
  contexts.push(c);return c
 };
 const kit=audioKit(open,n=>({paused:true,play(){clips.push(n);this.paused=false},pause(){this.paused=true}}),()=>false);
 kit.sound(true);
 return {kit,clips,buffers,contexts,sources}
}
test('short cached mono cues use at most three sources, preempting the wake, and clear on mute',()=>{
 const {kit,buffers,contexts,sources,clips}=mixer();
 kit.sfx('anchor');assert.equal(contexts.length,0);assert.deepEqual(clips,[]);
 kit.unlock(true);
 for(const name of ['wake','anchor','anchor','gust','impact'])kit.sfx(name);
 assert.equal(sources.length,4);
 assert.equal(sources.filter(s=>s.live).length,3);
 assert.ok(!sources[0].live&&sources[0].disconnected);
 assert.equal(buffers.length,4);
 let bytes=0,maxMix=0;
 for(const {data,rate,ch} of buffers){
  assert.equal(ch,1);bytes+=data.byteLength;
  assert.ok(data.length/rate<.81);
  assert.equal(data[0],0);assert.equal(data.at(-1),0);
  let peak=0;
  for(const f of data)peak=Math.max(peak,Math.abs(f));
  assert.ok(peak>.02&&peak<.45);maxMix+=peak
 }
 assert.ok(bytes<220*1024&&maxMix<1);
 sources[1].live=false;sources[1].onended();assert.ok(sources[1].disconnected);
 contexts[0].currentTime=1;kit.sfx('anchor');
 assert.equal(buffers.length,4);assert.equal(sources.at(-1).buffer,sources[1].buffer);
 kit.sound(false);
 assert.ok(contexts[0].closed&&sources.every(s=>s.disconnected));
 kit.unlock(true);kit.sfx('impact');assert.equal(contexts.length,1)
});
test('suspended audio skips stale events and unsupported hosts only play existing clips',()=>{
 const suspended=mixer('suspended');
 suspended.kit.unlock(true);suspended.kit.sfx('gust');
 assert.equal(suspended.contexts[0].resumes,1);assert.equal(suspended.sources.length,0);
 suspended.contexts[0].state='running';suspended.kit.sfx('anchor');
 assert.equal(suspended.sources.length,1);suspended.kit.holdSound(true);
 assert.ok(suspended.contexts[0].closed);suspended.kit.sfx('wake');
 assert.equal(suspended.contexts.length,1);
 const legacy=mixer('missing');legacy.kit.unlock(true);
 for(const n of ['anchor','wake','gust','impact'])legacy.kit.sfx(n);
 assert.deepEqual(legacy.clips,['tide','sail','bell','bell'])
});
