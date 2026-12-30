'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/sim'),B=require('../src/bank'),{Arena}=require('../server/rooms');
const {MATCH_VERSION:v}=require('../src/net');
const steps=(g,n)=>{for(let i=0;i<n;i++)M.step(g)};
const duel=(quick=true)=>M.create(1,-1,quick);
const game=(quick=true)=>M.create(1,-1,quick,3);
const order=(g,p,m)=>assert.equal(M.issue(g,p,m),'');
const ship=(g,p,k=0)=>M.mines(g,p)[k];
function dock(g,p,i,k=0){
 const b=ship(g,p,k),{x,y}=M.nodes(g)[i];Object.assign(b,{x,y,at:i,dest:i});return b
}
test('three equal starting ports, two equally close objectives and one far objective, no CPU',()=>{
 for(const quick of [true,false]){
  const g=game(quick),nodes=M.nodes(g),d=[];
  assert.equal(g.players.length,3);assert.equal(g.ai,-1);assert.equal(nodes.length,quick?6:9);
  for(let p=0;p<3;p++){
   assert.deepEqual(M.mines(g,p).map(s=>s.at),[p,p]);assert.equal(g.ports[p].owner,p);
   d.push(nodes.slice(3,6).map(n=>M.travel(g,nodes[p],n).toFixed(6)).sort());
   assert.equal(d[p][0],d[p][1]);assert(d[p][2]>d[p][0]);assert.deepEqual(d[0],d[p])
  }
  steps(g,60);assert.equal(g.ships.length,6);assert(g.ships.every(s=>s.dest===s.p))
 }
 assert.throws(()=>M.create(2,-1,true,4));assert.equal(duel().ports.length,5);
});
test('each seat moves simultaneously, gains one point per island-second, and can return to its own harbour',()=>{
 const g=game();
 for(const p of [0,1,2]){
  for(let i=0;i<3;i++)if(i!==p)assert(M.issue(g,p,{kind:'move',k:0,to:i}));
  order(g,p,{kind:'move',k:0,to:3+p});
 }
 steps(g,95);
 for(let p=0;p<3;p++){
  assert.equal(ship(g,p).at,p+3);assert.equal(g.ports[p+3].owner,p);assert(g.players[p].hold>0);
  order(g,p,{kind:'move',k:0,to:p})
 }
 const before=g.players.map(a=>a.hold);steps(g,5);
 assert.deepEqual(g.players.map(a=>a.hold),before.map(h=>Math.round((h+1)*5)/5))
});
test('all neighbouring forces fight and two sides cannot complete a neutral capture together',()=>{
 const g=game();
 const boats=g.players.map((_,p)=>dock(g,p,3));steps(g,5);
 assert.deepEqual(g.ports[3].force,[1,1,1]);assert.equal(g.ports[3].owner,-1);
 assert(boats.every(s=>s.hp<95&&s.hp===boats[0].hp));
 assert.equal(M.closest(g,2,4),1);order(g,0,{kind:'move',to:0,k:0});steps(g,2);
 assert(M.hostile(g.ports[3],1));order(g,1,{kind:'move',to:1,k:0});steps(g,25);
 assert.equal(g.ports[3].owner,2);
});
test('trio goals, tied leaders, classic races and withdrawals are evaluated across active players only',()=>{
 let g=game();g.ports[3].owner=g.ports[4].owner=2;steps(g,449);assert(!g.end);M.step(g);
 assert.equal(g.end.at,90);assert.equal(g.end.w,2);assert.equal(g.end.score[2],180);
 g=game();g.players[2].hold=g.players[0].hold=8;g.t=180;M.judge(g);
 assert.deepEqual(g.end.leaders,[0,2]);assert.equal(g.end.w,-1);
 g=game(false);g.players[2].launch=90;M.judge(g);assert.equal(g.end.w,2);assert.equal(g.end.route,3);
 g=game(false);g.players[1].delivered=600;g.players[2].hold=240;M.judge(g);assert.deepEqual(g.end.leaders,[1,2]);
 g=game();g.ports[3].owner=1;g.players[1].hold=179;order(g,1,{kind:'surrender'});
 assert(!g.end);assert.equal(g.ports[3].owner,-1);assert.equal(M.mines(g,1).length,0);
 assert.equal(M.challenge(g,1,0,true),null);assert(M.issue(g,1,{kind:'boost'}));
 g.players[2].hold=6;steps(g,900);assert.equal(g.end.w,2);assert.equal(g.end.score.length,3);
 g=game(false);order(g,0,{kind:'surrender'});assert(!g.end);order(g,1,{kind:'surrender'});assert.equal(g.end.w,2)
});
test('classical port sieges cannot be combined or carried between enemy bases',()=>{
 const g=game(false);g.tick=3000;g.t=600;
 for(let p=0;p<2;p++)for(let k=0;k<2;k++)dock(g,p,4+p,k);
 dock(g,2,0);steps(g,75);assert(Math.abs(g.players[2].siege-15)<1e-6);
 dock(g,2,1);steps(g,75);assert(!g.end);assert(Math.abs(g.players[2].siege-15)<1e-6);assert.equal(M.siegeAt(g,0),0);
 dock(g,2,0,1);steps(g,70);assert(!g.end);steps(g,5);assert.equal(g.end.w,2);assert.equal(g.end.route,0);
});
test('the third trade route and research and ship upgrades apply to the correct objective',()=>{
 const g=game(false);for(const p of [0,1,2]){g.players[p].b[2]=1;assert.equal(g.players[p].market,6+p)}
 g.ports[8].owner=1;g.ports[5].owner=2;g.ports[4].owner=0;
 g.players[0].res={left:10,full:10};steps(g,5);
 assert(g.players[2].block);assert.equal(g.players[2].income[1],1.4);assert.equal(g.players[0].res.left,8.75);
 order(g,2,{kind:'route',to:6});order(g,1,{kind:'route',to:8});steps(g,1);assert(!g.players[2].block);assert(!g.players[1].block);
 assert(M.issue(g,1,{kind:'route',to:5}));
});
function table(size=3,quick=true){
 let clock=100;const arena=new Arena({now:()=>clock});
 const bump=n=>{clock+=n;arena.pulse()};
 function add(info){
  const inbox=[],c=arena.add(m=>inbox.push(structuredClone(m)),()=>{});
  const send=m=>arena.message(c,m);
  send({type:'hello',units:[1],v,bank:B.REV,quick,...info});
  let seq=inbox[0]?.seq||0;
  return {inbox,c,last:()=>inbox.at(-1),seat:inbox[0],send,ready:()=>send({type:'ready',ready:true,units:info.units||[1]}),
   cmd:(cmd)=>{send({type:'cmd',seq:++seq,cmd});return inbox.at(-1)}}
 }
 const a=add({action:'host',size}),room=a.seat.room;
 const join=(p=1)=>add({action:'join',room,units:[p]});
 const restore=peer=>add({action:'resume',room,key:peer.seat.key});
 return {a,arena,bump,r:arena.rooms.get(room),room,add,join,restore}
}
test('one six-digit room, three independently ready seats, lobby backfill and strict capacity',()=>{
 const {a,join,add,room,r}=table();
 assert.match(room,/^[0-9]{6}$/);
 a.ready();const b=join();b.ready();assert(!r.game);const c=join(2);
 assert.equal(c.seat.p,2);assert(join().last().fatal);
 b.send({type:'leave'});c.ready();assert(!r.game);const replacement=join(3);assert.equal(replacement.seat.p,1);
 assert.deepEqual(replacement.last().wait.ready,[true,false,true]);replacement.ready();
 assert.equal(r.game.players.length,3);assert(join().last().fatal);assert(add({action:'host',size:4}).last().fatal);
 assert(add({action:'host',size:3,v:M.VERSION+'.cannon1'}).last().fatal);
 const two=table(2);two.join();assert(two.join().last().fatal)
});
test('a withheld third seat can resume and expires without deleting either other seat',()=>{
 const {arena,join,r,restore,bump}=table();const b=join(),c=join(2);
 arena.leave(c.c);assert(b.last().wait.reserved[2]);const d=restore(c);assert.equal(d.seat.p,2);
 arena.leave(d.c);bump(90001);assert.equal(r.seats[2],null);assert.equal(join(3).seat.p,2)
});
for(const quick of [true,false])test('independent answers, targeted waves, hidden shots, reconnect and two remaining rivals · '+(quick?'quick':'classic'),()=>{
 const {arena,a,join,r,restore,bump}=table(3,quick);const b=join(2),c=join(3),peers=[a,b,c];peers.forEach(t=>t.ready());
 const g=r.game;
 for(let slot=0;slot<10;slot++)for(let p=0;p<3;p++){
  const t=peers[p],id=t.last().ids[slot];assert.equal(B.unitOf(id),p+1);
  assert.equal(t.cmd({kind:'answer',slot,pick:B.get(id).correct}).answers.length,slot+1);
 }
 for(let p=0;p<3;p++)assert.equal(g.players[p].shells,1);
 for(const command of [{kind:'wave'},{kind:'wave',to:2},{kind:'wave',to:-1},{kind:'wave',to:0,p:1},{kind:'wave',to:'0'}])
  assert.equal(c.cmd(command).type,'denied');
 c.cmd({kind:'wave',to:0});assert.deepEqual(g.players.map(a=>a.waveId),[1,0,0]);
 assert.equal(g.players[0].waveBy,2);assert.equal(b.cmd({kind:'wave',to:0}).type,'denied');
 assert.equal(g.players[1].waveCharge,1);b.cmd({kind:'wave',to:2});
 assert.deepEqual(g.players.map(a=>a.waveId),[1,0,1]);
 for(let p=0;p<3;p++){
  const {x,y}=M.nodes(g)[(p+1)%3];peers[p].cmd({kind:'cannon',x,y})
 }
 for(let i=0;i<3;i++){
  const frame=peers[i].last();assert(frame.state.players[i].shot.x);
  for(const p of M.rivals(g,i))assert.deepEqual(Object.keys(frame.state.players[p].shot),['id','by','fired','until']);
 }
 arena.leave(c.c);bump(12000);assert(b.last().net.paused);assert.equal(g.t,0);
 const restored=restore(c);assert.equal(restored.last().state.players[0].shot.x,undefined);assert.equal(restored.last().answers.length,10);
 assert.equal(restored.last().net.paused,false);bump(2800);assert(g.players[2].shot);bump(200);
 for(let p=0;p<3;p++){assert.equal(g.players[p].impact.victim,(p+1)%3);assert.equal(g.players[p].retreats,1)}
 restored.cmd({kind:'surrender'});assert(!g.end);arena.leave(restored.c);assert(!a.last().net.paused);
 assert.equal(a.cmd({kind:'move',k:1,to:3}).type,'frame');b.send({type:'leave'});assert.equal(a.last().state.end.w,0)
});
