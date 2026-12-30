'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Arena,PROTECT}=require('../server/rooms'),{Link,MATCH_VERSION}=require('../src/net');
const M=require('../src/sim'),B=require('../src/bank');
const aim=(x,y)=>({kind:'cannon',x,y});
const shot=aim(.317417601,.692702913),other=aim(.891302155,.117401827);

function match(quick=true,v=MATCH_VERSION){
 let now=1000;
 const arena=new Arena({now:()=>now});
 const next=ms=>{now+=ms;arena.pulse()};
 const open=params=>{
  const messages=[],c=arena.add(m=>messages.push(structuredClone(m)),()=>{});
  const last=()=>messages.at(-1),send=m=>{arena.message(c,m);return last()};
  send({type:'hello',bank:B.REV,v,units:[0],...params});
  const seat=messages.find(m=>m.type==='seat');
  let seq=seat?.seq||0;
  const cmd=(cmd,extra)=>send({type:'cmd',seq:++seq,cmd,...extra});
  const solve=n=>{
   for(let i=0;i<n;i++){
    const s=c.r.seats[c.p],slot=s.answers.length;
    const reply=cmd({kind:'answer',slot,pick:B.get(s.ids[slot]).correct});
    assert(reply.answers?.[slot].ok)
   }
  };
  return {messages,c,seat,last,send,cmd,solve}
 };
 const a=open({action:'host',quick}),room=a.seat.room,r=arena.rooms.get(room);
 const start=()=>{
  const b=open({action:'join',room,units:[9]});
  a.send({type:'ready',ready:true,units:[0]});b.send({type:'ready',ready:true,units:[9]});
  return b
 };
 const resume=(peer,version=v)=>open({action:'resume',room,key:peer.seat.key,v:version});
 return {a,r,room,arena,start,open,next,resume}
}

test('all three wire generations can play their own rules, with no cross-version joins or resumes',()=>{
 const versions=[M.VERSION,M.VERSION+'.wave1',MATCH_VERSION];
 assert.equal(new Set(versions).size,3);
 for(const v of versions){
  const {a,r,room,open,start,resume}=match(true,v),others=versions.filter(x=>x!==v);
  for(const bad of others){
   const denial=open({action:'join',v:bad,room}).last();
   assert.equal(denial.type,'denied');assert(denial.fatal);assert.equal(r.seats[1],null)
  }
  const b=start();
  for(const bad of others){
   assert(resume(b,bad).last().fatal);assert.equal(r.seats[1].c,b.c)
  }
  a.solve(10);
  const modern=v===MATCH_VERSION,waves=v!==M.VERSION;
  assert.equal(r.game.cannonEnabled!==false,modern);
  assert.equal(r.game.players[0].shells,Number(modern));
  assert.equal(a.cmd({kind:'wave'}).type,waves?'frame':'denied');
  assert.equal(r.game.players[1].waveId,Number(waves));
  assert.equal(a.cmd(shot).type,modern?'frame':'denied');
  const previous=b.last().state;
  assert.deepEqual(resume(b).last().state,previous)
 }
});

test('the room validates answers, both coordinates and the entire command, and spends one shell only once',()=>{
 const {a,start,next,r}=match(),b=start(),[mine,theirs]=r.game.players;
 a.solve(9);
 assert.equal(a.cmd(shot).type,'denied');
 assert.equal(a.cmd({kind:'answer',slot:8,pick:0,ok:true,shells:99}).type,'denied');
 const pick=(B.get(r.seats[0].ids[9]).correct+1)%4;
 assert(!a.cmd({kind:'answer',slot:9,pick,ok:true,shells:99}).answers[9].ok);
 assert.equal(mine.cannonProgress,0);next(5000);
 a.solve(9);assert.equal(mine.cannonProgress,9);assert.equal(mine.shells,0);
 a.solve(11);assert.equal(mine.shells,2);assert.equal(theirs.shells,0);
 assert.equal(b.last().answers.length,0);assert.equal(b.cmd(shot).type,'denied');
 next(1000);
 const before=structuredClone(r.game),seen=b.messages.length;
 for(const invalid of [undefined,null,NaN,Infinity,-Infinity,-.0001,1.0001,'0.2',false,[.2],{}]){
  for(const point of [aim(invalid,.2),aim(.2,invalid)])assert.equal(a.cmd(point).type,'denied')
 }
 for(const extra of [{p:1},{target:0},{k:1},{until:1},{shells:4},{counter:true},{hitX:1},{by:1}]){
  assert.equal(a.cmd({...shot,...extra}).type,'denied');
  assert.equal(a.cmd(shot,extra).type,'denied')
 }
 assert.equal(b.messages.length,seen);assert.deepEqual(r.game,before);
 const ack=a.cmd(aim(0,1)).ack;
 assert.equal(mine.shells,1);assert.equal(mine.shot.x,0);assert.equal(mine.shot.y,1);
 assert.equal(a.cmd(shot).type,'denied');assert.equal(mine.shells,1);
 next(3000);
 for(const seq of [ack,ack+1,ack-.5,'2',0,Number.MAX_SAFE_INTEGER])a.send({type:'cmd',seq,cmd:shot});
 assert.equal(mine.shot,null);assert.equal(mine.shells,1);assert.equal(mine.impact.id,1);
 assert.equal(a.cmd(aim(1,0)).type,'frame');assert.equal(mine.shot.id,2);assert.equal(mine.shells,0);
 assert.deepEqual(b.last().state.players[0].impact,mine.impact)
});

function checkView(peer,g){
 const side=peer.seat.p,enemy=1-side,frame=peer.last();
 assert.equal(frame.type,'frame');
 const expected=structuredClone(g),{id,by,fired,until}=g.players[enemy].shot;
 expected.players[enemy].shot={id,by,fired,until};
 assert.deepEqual(frame.state,expected);
 assert.equal(until-fired,3);
 const launch=frame.state.log.findLast(e=>e.kind==='cannon'&&e.p===enemy);
 assert.equal(launch.node,-1);assert.match(launch.msg,/开炮/)
}

test('changing only the hidden aim leaves every opponent message byte-identical until impact',()=>{
 for(const quick of [true,false]){
  const {a,r,start,next}=match(quick),b=start(),peers=[a,b];
  a.solve(10);b.solve(10);
  const shooter=Number(!quick),attacker=peers[shooter],viewer=peers[1-shooter];
  viewer.cmd(other);
  const base=structuredClone(r.game),target=M.nodes(base)[1-shooter];
  let trace;
  // Replay the same position with a miss, a direct hit and an extreme corner.
  // Entire wire messages include logs, clocks, RNG, other ship data and answers.
  for(const point of [shot,aim(target.x,target.y),aim(0,1)]){
   r.game=structuredClone(base);
   const startAt=viewer.messages.length;
   attacker.cmd(point);
   for(let tick=0;tick<15;tick++){
    if(tick)next(200);
    checkView(viewer,r.game);checkView(attacker,r.game);
    assert.equal(r.game.players[shooter].shot.x,point.x);
    assert.equal(r.game.players[shooter].shot.y,point.y)
   }
   const wire=viewer.messages.slice(startAt).map(m=>JSON.stringify(m));
   assert.equal(wire.length,15);
   if(trace)assert.deepEqual(wire,trace);else trace=wire;
   next(200);
   assert.deepEqual(viewer.last().state,attacker.last().state);
   const {impact,shot:inFlight}=viewer.last().state.players[shooter];
   assert.equal(inFlight,null);assert.equal(impact.at,3);
   assert.deepEqual([impact.x,impact.y,impact.k],[point.x,point.y,point.x===target.x?0:-1])
  }
 }
});

test('each side recovers its aim alone during protection, resumed crossfire and staggered impacts',()=>{
 const {a,r,arena,start,next,resume}=match(),b=start();
 a.solve(10);b.solve(10);
 a.cmd(shot);next(600);b.cmd(other);next(200);
 const before=structuredClone(r.game);
 arena.leave(a.c);next(PROTECT-200);
 assert(b.last().net.paused);checkView(b,r.game);
 assert.equal(b.cmd({kind:'wave'}).type,'denied');
 const back=resume(a);assert.equal(back.last().ack,11);checkView(back,r.game);
 const fresh=resume(b);assert(b.c.gone);
 b.cmd({kind:'surrender'});assert.deepEqual(r.game,before);
 checkView(back,r.game);checkView(fresh,r.game);
 next(2200);assert.equal(r.game.t,3);
 assert.deepEqual(fresh.last().state,r.game);checkView(back,r.game);
 assert.equal(back.last().state.players[0].impact.x,shot.x);
 next(600);
 assert.deepEqual(fresh.last().state,back.last().state);
 assert.equal(back.last().state.players[1].impact.x,other.x);
 assert.deepEqual(resume(fresh).last().state,r.game)
});

test('a resumed opponent cannot see private shot or log annotations, and projection leaves the simulation intact',()=>{
 const {a,r,start,resume}=match(),b=start();
 a.solve(10);a.cmd(shot);
 const expected=b.last().state;
 // Simulate adding private target and trajectory details to the host later.
 Object.assign(r.game.players[0].shot,{target:2,path:[shot.x,shot.y]});
 Object.assign(r.game.log.at(-1),{node:2,msg:'target '+shot.x,x:shot.x,y:shot.y});
 const privateState=structuredClone(r.game);
 const back=resume(b);
 assert.deepEqual(back.last().state,expected);
 assert.deepEqual(a.last().state,privateState);
 assert.deepEqual(r.game,privateState)
});

test('a match ending during flight cannot disclose an unresolved aim, including on resume',()=>{
 const {a,start,next,r,resume}=match(),b=start();
 a.solve(10);a.cmd(shot);next(200);
 b.cmd({kind:'surrender'});assert.equal(r.game.end.w,0);
 for(const frame of [b.last(),resume(b).last()]){
  const wire=JSON.stringify(frame);
  assert(!wire.includes(String(shot.x))&&!wire.includes(String(shot.y)));
  assert.equal(frame.state.players[0].impact,null)
 }
});

test('Link sends only aim data and resets the matching pending shot on denial, seat change and stop',()=>{
 let events;
 const sent=[],app={kit:{socket(_,hooks){events=hooks;return {send:m=>sent.push(m),close(){}}}},
  learn:{remote(){}},pref:{quick:true,units:[0]},toast(){}};
 const link=new Link(app);link.start('host','');events.open();
 assert.equal(sent.shift().v,MATCH_VERSION);
 link.cmd({...shot,target:0,shells:5});app.pendingCannon=link.seq;
 assert.deepEqual(sent.shift(),{type:'cmd',seq:1,cmd:shot});
 events.message({type:'denied',seq:0});assert.equal(app.pendingCannon,1);
 events.message({type:'denied',seq:1});assert.equal(app.pendingCannon,0);
 app.pendingCannon=2;
 events.message({type:'seat',room:'123456',p:1,started:true,seq:2});
 assert.equal(app.pendingCannon,0);assert(app.offline);assert.equal(link.seq,2);
 app.pendingCannon=3;link.stop(false);assert.equal(app.pendingCannon,0);
 assert.deepEqual(sent,[])
});
