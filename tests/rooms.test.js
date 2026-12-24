'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{Arena}=require('../server/rooms');
const M=require('../src/sim'),B=require('../src/bank'),hello={type:'hello',v:M.VERSION,bank:B.REV,units:[0,1]};
function setup(quick=false){
 let now=500;
 const arena=new Arena({now:()=>now});
 const next=delta=>{now+=delta;arena.pulse()};
 const make=()=>{let list=[];let c=arena.add(m=>list.push(structuredClone(m)),()=>{});return {c,send:m=>arena.message(c,m),last:()=>list.at(-1),seat:()=>list.find(e=>e.type==='seat')}};
 const a=make();a.send({...hello,quick,action:'host'});
 const room=a.seat().room,b=make();
 b.send({...hello,room,action:'join',units:[9]});
 a.send({type:'ready',ready:true,units:[0,1]});b.send({type:'ready',ready:true,units:[9]});
 const r=arena.rooms.get(room);assert.equal(r.game.quick,quick);
 assert.deepEqual(a.last().state,b.last().state);
 const resume=s=>{const v=make();v.send({...hello,room,action:'resume',key:s.seat().key});return v};
 return {arena,make,a,b,next,r,room,resume}
}
test('first interruption resumes at 25 seconds, same person cannot pause twice',()=>{
 const {arena,a,b,next,r,resume}=setup(true);next(2600);
 b.send({type:'cmd',seq:1,cmd:{kind:'move',k:1,to:2}});
 const start=r.game.tick;arena.leave(b.c);next(25000);
 assert.equal(a.last().net.remaining,5);assert.equal(r.game.tick,start);
 a.send({type:'cmd',seq:1,cmd:{kind:'move',k:0,to:3}});assert.equal(a.last().type,'denied');
 const back=resume(b);assert.equal(back.last().net.paused,false);
 assert.equal(back.last().state.ships.find(s=>s.p===1&&s.k===1).dest,2);
 next(1000);assert.equal(r.game.tick,start+5);
 arena.leave(back.c);next(1000);assert.equal(r.game.tick,start+10);assert(!a.last().net.paused);
 next(29000);const again=resume(b);assert.deepEqual(again.last().state,a.last().state);
 arena.leave(a.c);next(300);assert.equal(again.last().net.paused,true)
});
test('35-second outage allows 5 seconds of construction, staggered dropouts use independent clocks',()=>{
 const {arena,a,b,next,r,resume}=setup(false);
 a.send({type:'cmd',seq:1,cmd:{kind:'build',i:2}});arena.leave(a.c);
 next(35000);assert.equal(r.game.t,5);assert(Math.abs(r.game.players[0].build.left-23)<1e-6);
 const c=resume(a);assert.equal(c.last().net.paused,false);assert.equal(c.last().ack,1);
 const s=setup(true);
 s.arena.leave(s.b.c);s.next(12000);s.arena.leave(s.a.c);s.next(19000);
 assert.equal(s.r.game.t,0);const v=s.resume(s.b);
 assert.equal(v.last().net.remaining,11);s.next(12000);assert.equal(s.r.game.t,1);
 assert(!v.last().net.paused)
});
test('server checks answer and does not trust client or duplicate command; other seat does not see answer',()=>{
 const {arena,a,b,next,r,resume}=setup();const gold=r.game.players[0].gold;
 const id=a.last().ids[0];assert(B.unitOf(id)<2);assert(b.last().ids.every(i=>B.unitOf(i)===9));
 const picked=B.get(id).correct;
 const answer={kind:'answer',slot:0,pick:picked,amount:10000,p:1};
 a.send({type:'cmd',seq:1,cmd:answer});assert.equal(r.game.players[0].gold,gold+45);
 a.send({type:'cmd',seq:1,cmd:answer});a.send({type:'cmd',seq:2,cmd:answer});
 assert.equal(r.game.players[0].gold,gold+45);assert.equal(r.game.players[1].gold,gold);
 a.send({type:'cmd',seq:3,cmd:{kind:'answer',slot:1,pick:(B.get(r.seats[0].ids[1]).correct+1)%4,ok:true}});
 a.send({type:'cmd',seq:4,cmd:{kind:'answer',slot:2,pick:-1}});
 assert.equal(a.last().type,'denied');assert.equal(r.seats[0].answers.length,2);
 next(5000);const after=r.game.players[0].gold;
 a.send({type:'cmd',seq:5,cmd:{kind:'answer',slot:2,pick:-1}});
 assert.equal(r.game.players[0].gold,after);assert.equal(r.seats[0].answers.length,3);
 assert.equal(b.last().answers.length,0);
 arena.leave(a.c);next(14800);const fresh=resume(a);assert.equal(fresh.last().answers.length,3);assert.equal(fresh.last().ack,5);
 fresh.send({type:'cmd',seq:6,cmd:{kind:'answer',slot:3,pick:5}});
 assert.equal(fresh.last().type,'denied');assert.equal(r.game.players[0].challenges,3);
 const finalGold=r.game.players[0].gold;b.send({type:'cmd',seq:1,cmd:{kind:'surrender'}});
 assert.equal(fresh.last().state.end.w,0);assert.deepEqual(fresh.last().state.end,b.last().state.end);
 fresh.send({type:'cmd',seq:7,cmd:{kind:'answer',slot:3,pick:B.get(r.seats[0].ids[3]).correct}});
 assert.equal(r.game.players[0].gold,finalGold);
 next(180200);assert.equal(arena.rooms.size,0)
});
test('room rejects third player, unknown room, incompatible protocol or bank and wrong credential',()=>{
 const {make,room}=setup();
 for(const m of [{room,action:'join'},{room:'000001',action:'join'},{v:'old',action:'host'},{bank:'future',action:'host'},{action:'host',units:[0,33]},{room,action:'resume',key:'0'.repeat(48)}]){
  let v=make();v.send({...hello,...m});assert.equal(v.last().type,'denied');assert.equal(v.last().fatal,true)
 }
});
test('classic 18 minutes without commands has an identical result on both screens',()=>{
 const {a,b,next}=setup();next(899000);assert.equal(a.last().state.t,899);next(1000);assert(!b.last().state.end);
 next(179800);assert(!a.last().state.end);next(200);assert.deepEqual(a.last().state.end,b.last().state.end);assert.equal(b.last().state.end.w,-1)
});
test('question streams continue in sync beyond the original four slots',()=>{
 const {a,b,r}=setup(true);
 for(let slot=0;slot<12;slot++){
  const id=a.last().ids[slot];
  assert.equal(typeof id==='string'||Number.isInteger(id),true);
  a.send({type:'cmd',seq:slot+1,cmd:{kind:'answer',slot,pick:B.get(id).correct}});
  assert.equal(r.game.players[0].correct,slot+1);
  assert.equal(a.last().answers[slot].id,id);
  assert.equal(b.last().answers.length,0)
 }
});
