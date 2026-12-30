'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Arena,PROTECT}=require('../server/rooms'),{Link,MATCH_VERSION}=require('../src/net');
const M=require('../src/sim'),B=require('../src/bank');
const wave={kind:'wave'};

// Exercise the real command and frame paths with a controlled room clock.
function table(quick=true,v=MATCH_VERSION){
 let now=1000;
 const arena=new Arena({now:()=>now});
 const next=ms=>{now+=ms;arena.pulse()};
 const open=params=>{
  const inbox=[],c=arena.add(m=>inbox.push(structuredClone(m)),()=>{});
  const last=()=>inbox.at(-1);
  const send=m=>{arena.message(c,m);return last()};
  send({type:'hello',bank:B.REV,units:[0],v,...params});
  const seat=inbox.find(m=>m.type==='seat');
  let seq=seat?.seq||0;
  const cmd=(cmd,n=++seq,extra)=>send({type:'cmd',seq:n,cmd,...extra});
  const correct=slot=>B.get(c.r.seats[c.p].ids[slot]).correct;
  const answer=(slot,pick=correct(slot))=>cmd({kind:'answer',slot,pick});
  return {c,seat,inbox,last,send,cmd,correct,answer}
 };
 const a=open({action:'host',quick}),room=a.seat.room,r=arena.rooms.get(room);
 const start=()=>{
  const b=open({action:'join',room,units:[9]});
  a.send({type:'ready',units:[0],ready:true});b.send({type:'ready',units:[9],ready:true});
  return b
 };
 const resume=peer=>open({action:'resume',room,key:peer.seat.key});
 return {a,arena,next,open,r,room,start,resume}
}

test('the room pins its wire version for joins and resumes, including legacy-only matches',()=>{
 assert.equal(M.VERSION,'northport.1.3');assert.notEqual(MATCH_VERSION,M.VERSION);
 for(const [v,other] of [[M.VERSION,MATCH_VERSION],[MATCH_VERSION,M.VERSION]]){
  const {a,r,start,room,open,resume}=table(false,v);
  for(const invalid of [{v:other},{bank:'wrong'}]){
   const denial=open({action:'join',room,...invalid}).last();
   assert.equal(denial.type,'denied');assert.equal(denial.fatal,true);assert.equal(r.seats[1],null)
  }
  const b=start();
  const attempt=open({action:'resume',room,key:b.seat.key,v:other});
  assert.equal(attempt.last().fatal,true);assert.equal(r.seats[1].c,b.c);
  assert.equal(a.answer(0).answers[0].reward,'金币 +45');
  const modern=v===MATCH_VERSION;
  assert.equal(r.game.players[0].waveCharge,Number(modern));
  assert.equal(a.cmd(wave).type,modern?'frame':'denied');
  assert.equal(r.game.players[1].waveId,Number(modern));
  assert.deepEqual(resume(b).last().state,a.last().state)
 }
});

test('only a verified answer charges its seat and forged wave parameters cannot spend the charge',()=>{
 const {a,start,r,next}=table(),b=start(),[mine,theirs]=r.game.players;
 const wrong=(a.correct(0)+1)%4;
 a.cmd({kind:'answer',slot:0,pick:wrong,ok:true,p:1,waveCharge:1});
 assert.equal(a.last().answers[0].ok,false);
 assert.equal(a.answer(1).type,'denied');next(5000);
 a.answer(1,-1);assert.equal(mine.waveCharge,0);
 assert.equal(a.cmd(wave).type,'denied');assert.equal(theirs.waveId,0);
 a.answer(2);assert.equal(mine.waveCharge,1);assert.equal(theirs.waveCharge,0);
 assert.equal(b.last().answers.length,0);assert(b.last().ids.every(id=>B.unitOf(id)===9));
 const before=structuredClone(r.game);
 for(const extra of [{p:1},{to:0},{target:0},{duration:99},{waveUntil:999},{counter:true},{waveCharge:1}]){
  const m=a.cmd({...wave,...extra});
  assert.equal(m.type,'denied');assert.equal(m.seq,r.seats[0].seq);
  assert.deepEqual(r.game,before)
 }
 for(const cmd of [null,[],{},'wave',{kind:['wave']}]){
  assert.equal(a.cmd(cmd).type,'denied');assert.deepEqual(r.game,before)
 }
 assert.equal(a.cmd(wave,undefined,{p:1,duration:99}).type,'denied');assert.deepEqual(r.game,before);
 assert.equal(b.cmd(wave).type,'denied');assert.deepEqual(r.game,before);
 a.cmd(wave);assert.equal(mine.waveCharge,0);assert.equal(theirs.waveUntil,9);
 assert.equal(a.answer(2).type,'denied');assert.equal(mine.waveCharge,0)
});

test('same-tick waves synchronize in either order, with per-seat sequence and cooldown checks',()=>{
 for(const quick of [true,false]){
  const {a,r,next,start}=table(quick),b=start();
  next(2200);a.answer(0);b.answer(0);
  for(const peer of quick?[a,b]:[b,a])peer.cmd(wave);
  assert.deepEqual(a.last().state,b.last().state);
  for(const p of a.last().state.players)assert.deepEqual([p.waveId,p.waveUntil,p.waveCharge,p.waveReady],[1,6.2,0,16.2]);
  a.answer(1);a.answer(2);next(13800);
  assert.equal(a.cmd(wave).type,'denied');assert.equal(r.game.players[0].waveCharge,1);
  next(200);
  const before=structuredClone(r.game);
  for(const n of [0,1,2,5,5.5,'6',Number.MAX_SAFE_INTEGER])a.cmd(wave,n);
  assert.deepEqual(r.game,before);assert.equal(r.seats[0].seq,5);
  a.cmd(wave);a.cmd(wave,6);
  assert.equal(r.game.players[1].waveId,2);assert.equal(r.game.players[0].waveCharge,0);
  assert.equal(a.last().ack,6);assert.equal(b.last().ack,2);
  assert.deepEqual(a.last().state,b.last().state)
 }
});

test('protection freezes both wave clocks, while displaced connections and post-game casts have no effect',()=>{
 const {a,r,next,start,arena,resume}=table(),b=start();
 a.answer(0);a.cmd(wave);a.answer(1);b.answer(0);next(1200);
 arena.leave(a.c);next(PROTECT-200);
 assert(b.last().net.paused);assert.equal(b.cmd(wave).type,'denied');
 const back=resume(a),frame=back.last();
 assert.equal(frame.ack,3);assert.deepEqual(frame.state,b.last().state);
 assert.equal(frame.state.t,1.2);assert.equal(frame.state.players[1].waveUntil,4);
 assert.equal(frame.state.players[0].waveReady,14);assert.equal(frame.state.players[0].waveCharge,1);
 const fresh=resume(b);b.cmd(wave);assert.equal(r.game.players[0].waveId,0);
 fresh.cmd(wave);assert.equal(r.game.players[0].waveUntil,5.2);
 arena.leave(back.c);next(12800);
 const again=resume(back);assert.equal(again.last().state.t,14);
 again.cmd(wave,3);assert.equal(r.game.players[1].waveId,1);
 fresh.cmd({kind:'surrender'});
 const final=structuredClone(r.game);assert.equal(final.end.w,0);
 again.cmd(wave);assert.deepEqual(r.game,final);assert.deepEqual(again.last().state,fresh.last().state)
});

test('an incoming wave keeps an in-flight quiz open and reconnect never replays an unacknowledged cast',()=>{
 const {Client}=require('../src/client'),{Learner}=require('../src/learner');
 const {a,room,start,open,arena,r}=table(),b=start(),out=[],audio=[];
 // Queue each direction separately to deliver the opponent's frame before
 // our answer and to drop the acknowledgment after a successful cast.
 let hooks,peer;
 const kit={socket(_,callbacks){hooks=callbacks;return {send:m=>out.push(m),close(){}}},
  sfx:name=>audio.push(name),load(){},save(){},sound(){}};
 const learn=new Learner(kit),app=Object.create(Client.prototype);
 learn.remote({room,key:b.seat.key,at:Date.now()});
 Object.assign(app,{kit,learn,pref:learn.pref,time:0,answers:[],view:'home'});
 app.net=new Link(app);
 const deliver=()=>peer.inbox.splice(0).forEach(hooks.message);
 const connect=()=>{
  hooks.open();const hello=out.shift();
  assert.equal(hello.v,MATCH_VERSION);assert.equal(hello.bank,B.REV);
  assert.equal(hello.action,'resume');assert.equal(hello.key,b.seat.key);
  peer=open(hello);hooks.message(peer.inbox.shift());
  assert(app.offline);assert.equal(app.pendingWave,0);
  deliver();assert.equal(app.offline,false)
 };
 app.net.start('resume',room);connect();
 a.answer(0);deliver();
 app.net.cmd({...wave,to:0,duration:100});app.pendingWave=app.net.seq;
 assert.deepEqual(out[0],{type:'cmd',seq:1,cmd:wave});
 app.ask();const question=app.question;app.answer(question.q.correct);
 a.cmd(wave);deliver();
 assert.equal(app.sim.players[1].waveId,1);assert.equal(app.overlay,'quiz');
 assert.equal(app.question,question);assert.equal(app.pendingAnswer,true);
 peer.send(out.shift());deliver();
 assert.equal(app.pendingWave,0);assert.equal(app.pendingAnswer,true);
 peer.send(out.shift());deliver();
 assert.equal(app.pendingAnswer,false);assert(question.result.ok);
 assert.equal(app.answers.length,1);assert.equal(app.sim.players[1].waveCharge,1);
 audio.length=0;app.castWave();app.castWave();
 assert.equal(out.length,1);assert.equal(app.pendingWave,3);peer.send(out.shift());
 assert.equal(r.game.players[0].waveId,1);assert.equal(app.sim.players[0].waveId,0);
 const old=hooks;arena.leave(peer.c);old.close();
 assert(app.offline);app.net.tick(app.net.next);connect();
 assert.equal(app.pendingWave,0);assert.equal(app.net.seq,3);assert.equal(out.length,0);
 old.message({type:'denied',fatal:true});
 assert.deepEqual(app.sim,r.game);assert.equal(app.sim.players[0].waveId,1);
 assert.equal(app.sim.players[1].waveCharge,0);assert.equal(app.answers.length,1);
 assert.equal(app.waveScene.outId,1);assert.deepEqual(audio,[])
});
