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
function cast(g,p){
 assert.ok(M.challenge(g,p,g.players[p].challenges,true));
 assert.equal(M.issue(g,p,{kind:'wave'}),'')
}
test('only a successful cast plays water, with distinct attacker and defender cues',()=>{
 for(const quick of [true,false]){
  const {a,events}=round(quick);
  a.castWave();a.ask();a.answer(B.get(0).correct);
  assert.deepEqual(events,['coin']);
  assert.equal(a.castWave(),true);a.castWave();syncAudio(a);
  assert.deepEqual(events,['coin','surge']);
  cast(a.sim,1);syncAudio(a);syncAudio(a);
  assert.deepEqual(events,['coin','surge','breaker']);
  events.length=0;a.setup();syncAudio(a);
  assert.deepEqual(events,[])
 }
});
test('network waves wait for accepted frames and ignore duplicates, rollbacks and elapsed effects',()=>{
 const {a,events}=round();a.room='123456';a.netPlay=true;a.side=1;
 const g=M.create(21,-1,false),frame=state=>a.remoteFrame({
  id:'wave',state:structuredClone(state),answers:[],units:[],ids:[],net:{paused:false}
 });
 M.step(g);frame(g);events.length=0;a.cmd({kind:'wave'});frame(g);
 assert.deepEqual(events,[]);
 const old=structuredClone(g);
 cast(g,1);frame(g);frame(g);frame(old);frame(g);
 assert.deepEqual(events,['surge']);
 a.offline=true;syncAudio(a);a.offline=false;frame(old);frame(g);
 assert.deepEqual(events,['surge']);
 cast(g,0);frame(g);frame(g);
 assert.deepEqual(events,['surge','breaker']);
 for(let i=0;i<70;i++)M.step(g);
 cast(g,1);cast(g,0);frame(g);frame(g);
 assert.deepEqual(events,['surge','breaker','breaker']);
 for(let i=0;i<70;i++)M.step(g);
 cast(g,0);const late=structuredClone(g);
 for(let i=0;i<20;i++)M.step(g);
 frame(g);frame(late);frame(g);
 assert.deepEqual(events,['surge','breaker','breaker']);
 assert.deepEqual(a.sim,g)
});
test('pause, hide, mute, reconnect and leaving battle cannot replay water from skipped frames',()=>{
 for(const key of ['pause','quit','help','hidden','sound','offline','end']){
  const {a,events}=round();
  if(key==='sound')a.pref.sound=false;
  else if(key==='offline'){a.netPlay=true;a.offline=true}
  else if(key==='hidden')a.hidden=true;
  else if(key==='end')a.view='result';
  else a.overlay=key;
  syncAudio(a);cast(a.sim,0);syncAudio(a);
  a.hidden=a.offline=false;a.view='battle';a.pref.sound=true;a.overlay='';syncAudio(a);
  if(key==='offline'){cast(a.sim,1);a.waitSeaFrame=false;syncAudio(a)}
  syncAudio(a);assert.deepEqual(events,[],key);
  if(key!=='offline'){cast(a.sim,1);syncAudio(a);assert.deepEqual(events,['breaker'],key)}
 }
});
const shell=(g,p,hit=true)=>{
 const {x,y}=hit?M.nodes(g)[1-p]:{x:.5,y:.99};
 return {kind:'cannon',x,y}
};
function fire(g,p,hit=true){
 g.players[p].shells++;
 assert.equal(M.issue(g,p,shell(g,p,hit)),'')
}
function advance(g,n=15){for(let j=0;j<n;j++)M.step(g)}
test('only an accepted shot fires, with distinct hit and miss cues on the fifteenth tick',()=>{
 for(const quick of [true,false]){
  const {a,events,run}=round(quick),g=a.sim;
  a.cmd(shell(g,0));assert.deepEqual(events,[]);
  for(let slot=0;slot<10;slot++)assert.ok(M.challenge(g,0,slot,true));
  run(.2);events.length=0; // Let quick-mode shipbuilding finish before firing.
  const {x,y}=shell(g,0);
  a.startAim();a.cancelAim();a.startAim();Object.assign(a.aim,{x,y});
  a.fireCannon(x,y+.1);assert.deepEqual(events,[]);
  assert.equal(a.fireCannon(x,y),true);a.cmd(shell(g,0));run(2.8);
  assert.deepEqual(events,['cannon']);run(.2);syncAudio(a);
  assert.equal(g.players[0].impact.k,0);assert.deepEqual(events,['cannon','sinking']);
  fire(g,1,false);syncAudio(a);run(3);syncAudio(a);
  assert.deepEqual(events,['cannon','sinking','incoming','splash'])
 }
});
test('both seats can fire with the same id, even with redacted aim, merged snapshots and rollback',()=>{
 const {a,events}=round();a.room='123456';a.netPlay=true;a.side=1;
 const g=M.create(31,-1,false),frame=(state=g,paused=false)=>{
  state=structuredClone(state);
  const s=state.players[0].shot;
  if(s){delete s.x;delete s.y}
  a.remoteFrame({id:'salvo',state,answers:[],units:[],ids:[],net:{paused}})
 };
 M.step(g);frame();events.length=0;
 a.cmd(shell(g,1));frame();assert.deepEqual(events,[]);
 fire(g,0);fire(g,1,false);const flight=structuredClone(g);
 frame();frame();assert.deepEqual(events,['incoming','cannon']);
 advance(g);frame();frame(flight);frame();
 assert.deepEqual(events,['incoming','cannon','sinking','splash']);
 events.length=0;fire(g,0,false);advance(g);fire(g,0);frame();frame();
 assert.deepEqual(events,['incoming','splash']);
 events.length=0;a.offline=true;syncAudio(a);a.offline=false;
 frame(flight);frame();advance(g);frame(g,true);frame();frame();
 assert.deepEqual(events,[]);
 fire(g,1,false);advance(g,26);frame();assert.deepEqual(events,[]);
 fire(g,1);frame();assert.deepEqual(events,['cannon'])
});
test('silent baselines consume skipped launches and impacts but keep the next shell audible',()=>{
 for(const key of ['pause','quit','help','hidden','sound','end','fresh']){
  const {a,events}=round(),g=a.sim;
  if(key==='sound')a.pref.sound=false;
  else if(key==='hidden')a.hidden=true;
  else if(key==='end')a.view='result';
  else if(key!=='fresh')a.overlay=key;
  syncAudio(a);fire(g,1);syncAudio(a,key==='fresh');advance(g);syncAudio(a,key==='fresh');
  a.hidden=false;a.view='battle';a.pref.sound=true;a.overlay='';syncAudio(a);
  assert.deepEqual(events,[],key);
  fire(g,1,false);syncAudio(a);a.pop('pause');a.close();syncAudio(a);advance(g);syncAudio(a);
  assert.deepEqual(events,['incoming','splash'],key)
 }
});
test('8x catch-up gives each new impact one cue without keeping unbounded event history',()=>{
 const {a,events}=round(false),g=a.sim;a.speed=8;
 for(let i=0;i<160;i++){
  fire(g,0,false);syncAudio(a);advance(g,14);syncAudio(a);
  advance(g,18);for(let j=0;j<40;j++)syncAudio(a)
 }
 assert.deepEqual(events,Array(160).fill(['cannon','splash']).flat());
 assert.deepEqual(a.seaSound.fired,[160,0]);assert.deepEqual(a.seaSound.landed,[160,0]);
 g.cannonEnabled=false;g.players[1].shot={id:1,by:1,fired:g.t,until:g.t+3};
 syncAudio(a);assert.equal(events.length,320)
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
    const s={connect(node){this.out=node},start(){this.live=true},stop(){this.live=false},disconnect(){this.disconnected=true}};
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
test('waves share three voices, keep quiz feedback audible and release the gain on exit',()=>{
 const {kit,contexts,sources,buffers,clips}=mixer();
 kit.unlock(true);
 const bus={gain:{setTargetAtTime(n){this.value=n}},connect(){},disconnect(){this.disconnected=true}};
 contexts[0].createGain=()=>bus;
 for(const n of ['anchor','gust','impact','surge','surge'])kit.sfx(n);
 assert.equal(sources.length,4);assert.equal(sources.filter(s=>s.live).length,3);
 assert.ok(sources[1].disconnected);assert.equal(sources[3].out,bus);
 assert.equal(bus.gain.value,1);
 const {a}=round();a.kit=kit;a.ask();assert.equal(bus.gain.value,.4);
 kit.sfx('coin');cast(a.sim,1);syncAudio(a);
 assert.equal(sources.at(-1).out,bus);assert.ok(sources[3].disconnected);
 assert.equal(sources.filter(s=>s.live).length,3);assert.deepEqual(clips,['tide','coin']);
 a.close();assert.equal(bus.gain.value,1);
 const peaks=buffers.map(({data,rate,ch})=>{
  assert.equal(ch,1);assert.equal(rate,22050);
  assert.equal(data[0],0);assert.equal(data.at(-1),0);
  return data.reduce((m,x)=>Math.max(m,Math.abs(x)),0)
 });
 assert.ok(peaks.slice(-2).every(v=>v>.09&&v<.2));
 assert.ok(peaks.sort((x,y)=>y-x).slice(0,3).reduce((a,b)=>a+b)<1);
 contexts[0].currentTime=1;kit.sfx('surge');assert.equal(sources.at(-1).buffer,sources[3].buffer);
 a.view='home';syncAudio(a);
 assert.ok(bus.disconnected&&contexts[0].closed&&sources.every(s=>s.disconnected))
});
test('WeChat without gain uses quiet PCM and missing or suspended Web Audio leaves quiz clips alone',()=>{
 const limited=mixer();limited.kit.unlock(true);
 const cues=['surge','breaker','cannon','incoming','sinking','splash'];
 for(const n of cues){limited.kit.sfx(n);limited.contexts[0].currentTime++}
 assert.equal(limited.buffers.length,cues.length);
 for(const [i,{data}] of limited.buffers.entries()){
  const peak=data.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
  assert.ok(peak>.03&&peak<(i<2?.08:.1))
 }
 for(const state of ['missing','suspended','running']){
  const {kit,contexts,clips,sources}=mixer(state);kit.unlock(true);
  if(state==='running')contexts[0].createBuffer=()=>{throw Error('unsupported')};
  kit.sfx('coin');for(const n of cues)kit.sfx(n);kit.sfx('no');
  assert.deepEqual(clips,['tide','coin','no']);assert.equal(sources.length,0)
 }
 const silent=audioKit(()=>undefined,()=>{throw Error('no clip support')},()=>false);
 silent.sound(true);silent.unlock(true);for(const n of cues)silent.sfx(n);
 silent.holdSound(true);silent.sound(false)
});
test('artillery protects warnings, reuses short mono buffers, ducks under quiz clips and releases on pause',()=>{
 const {kit,contexts,sources,buffers,clips}=mixer(),{a}=round();
 kit.unlock(true);a.kit=kit;
 const ctx=contexts[0],bus={gain:{},connect(){},disconnect(){this.disconnected=true}};
 ctx.createGain=()=>bus;
 for(const n of ['anchor','impact','gust','splash','cannon','sinking','incoming'])kit.sfx(n);
 assert.equal(sources.length,7);assert.ok(sources.slice(0,4).every(s=>s.disconnected&&!s.live));
 assert.ok(sources.slice(-3).every(s=>s.live&&s.out===bus));
 assert.equal(bus.gain.value,1);a.ask();assert.equal(bus.gain.value,.4);
 ctx.currentTime=.375;kit.sfx('coin');kit.sfx('cannon');kit.sfx('splash');
 assert.equal(sources.length,8);assert.equal(sources[7].buffer,sources[4].buffer);
 assert.equal(sources.filter(s=>s.live).length,3);assert.deepEqual(clips,['tide','coin']);
 const peaks=buffers.map(({data,ch,rate})=>{
  assert.equal(ch,1);assert.equal(rate,22050);assert.ok(data.length/rate<.81);
  assert.equal(data[0],0);assert.equal(data.at(-1),0);
  return data.reduce((m,x)=>Math.max(m,Math.abs(x)),0)
 });
 assert.ok(peaks.slice(-4).every(v=>v>.09&&v<.27));
 assert.ok(peaks.sort((x,y)=>y-x).slice(0,3).reduce((a,b)=>a+b)<1);
 assert.ok(buffers.slice(-4).reduce((sum,b)=>sum+b.data.byteLength,0)<=220*1024);
 a.close();assert.equal(bus.gain.value,1);
 a.pop('pause');assert.ok(bus.disconnected&&ctx.closed&&sources.every(s=>s.disconnected))
});
