'use strict';
// Use only the visible controls to play. The room is read to check seat
// ownership, scores, timing and correspondence with the displayed questions.
const {browser,view}=require('./browser.cjs'),{makeServer}=require('../server/index');
const assert=require('node:assert/strict'),B=require('../src/bank');
const wait=ms=>new Promise(done=>setTimeout(done,ms));
async function until(test,label){
 for(let j=0;j<180;j++){if(test())return;await wait(50)}
 throw Error('Timed out waiting for '+label)
}
async function play(b,quick){
 const server=makeServer();
 await new Promise(r=>server.server.listen(0,'127.0.0.1',r));
 const site=server.base(),seats=[],prefix=quick?'quick3-':'classic3-';
 async function windowAt(width,height,link){
  const a=await view(b,width,height,link,true);a.p.setDefaultTimeout(11000);
  seats.push(a);return a
 }
 const all=fn=>Promise.all(seats.map(fn));
 const snap=async(tag)=>{for(const [i,a] of seats.entries())await a.snap(prefix+tag+i)};
 try{
  const a=await windowAt(1180,720,site);
  await a.click('friends');await a.click('players3');await a.click(quick?'roomQuick':'roomClassic');await a.snap(prefix+'settings');
  await a.click('host');await a.wait('ready');await a.wait('newTab');
  await a.click('roomSubjects');await a.click('subject1');await a.click('unit2');await a.click('roomBack');
  const r=[...server.arena.rooms.values()][0];
  console.log(prefix,'host ready');assert.equal(r.seats.length,3);
  const info=await (await fetch(site+'/invite/'+r.room)).json();
  const c=await windowAt(390,844,info.link);
  await c.click('joinRoom');await c.wait('ready');
  await a.click('ready');await c.click('ready');assert(!r.game);
  const d=await windowAt(844,390,site);
  await d.click('friends');await d.click('join');
  for(const x of r.room)await d.click('digit'+x);
  await d.click('joinRoom');await d.wait('ready');
  await d.snap(prefix+'room');await d.click('ready');
  await all(s=>s.wait('challenge'));const g=r.game;
  assert.equal(g.players.length,3);assert.equal(g.quick,quick);
  assert.equal(r.seats[0].units.length,1);assert(r.seats[1].units.length>1);
  await snap('start');
  await all((s,i)=>s.click('port'+(3+i)));
  await until(()=>g.players.every(p=>p.moves===1),'all three departures');
  await all(s=>s.click('boost'));
  console.log(prefix,'all 3 sailing',g.players.map(a=>a.moves));
  if(!quick){
   await d.click('trade');await d.wait('route8');await d.snap(prefix+'trade');await d.click('close');
   await d.click('progress');await d.snap(prefix+'score');await d.click('close');
   await d.click('build');await d.snap(prefix+'yard');await d.click('close');
   await d.click('tech');await d.snap(prefix+'tech');await d.click('close')
  }
  await all(s=>s.click('challenge'));
  for(let slot=0;slot<(quick?10:1);slot++){
   await all(async(s,i)=>{
    await s.click('option'+B.get(r.seats[i].ids[slot]).correct);
    await s.wait('next');
    if(quick&&slot<9)await s.click('next')
   })
  }
  assert(g.players.every(p=>p.correct===(quick?10:1)));
  await a.click('back');await c.click('back');
  await d.click('wave');await d.wait('waveTo0');await d.snap(prefix+'target');await d.click('waveTo0');
  await until(()=>g.players[0].waveId===1,'third seat targeting first');
  assert.equal(g.players[1].waveId,0);assert.equal(g.players[2].waveId,0);
  await d.wait('ship0');await snap('wave');
  if(quick){
   await d.click('cannon');await d.wait('cannonAim');
   const zone=await d.zone('cannonAim').evaluate(el=>[+el.dataset.x,+el.dataset.y]);
   await d.p.touchscreen.tap(...zone);await d.wait('cannonFire');await d.snap(prefix+'aim');
   await d.click('cannonFire');await until(()=>g.players[2].shot,'third seat shot');await snap('flight');
   await until(()=>g.players[2].impact,'impact');assert(!g.players[2].shells);
   await until(()=>g.players.every(p=>p.hold>0),'simultaneous capture and scoring');
   await snap('score');
   console.log(prefix,'three active scores',g.players.map(p=>p.hold));
   console.log(prefix,'10 answers each, targeted wave, third-seat shot and impact')
  }
  await d.click('pause');await d.click('surrender');await d.click('confirm');await d.wait('leaveWatch');
  assert(!g.end);assert(g.players[2].out);await d.snap(prefix+'watch');await d.click('leaveWatch');
  await c.click('pause');await c.click('surrender');await c.click('confirm');
  await a.wait('again');await c.wait('again');assert.equal(g.end.w,0);await a.snap(prefix+'result');
  await a.click('roundLog');await a.snap(prefix+'log');
  for(const s of seats)assert.deepEqual(s.errors,[]);
  console.log('PASS',prefix,g.end.w,g.end.score)
 }catch(e){
  for(const [i,s] of seats.entries()){
   console.log(i,(await s.labels()).map(z=>z.split(' ')[0]).join(' '));
   await s.snap(prefix+'fail'+i).catch(()=>{})
  }
  throw e
 }finally{
  for(const t of seats)await t.p.close().catch(()=>{});
  await server.stop()
 }
}
(async()=>{const b=await browser();try{for(const quick of [true,false])await play(b,quick)}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
