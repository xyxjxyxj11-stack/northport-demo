'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/sim'),W=require('../src/wave');
const copy=g=>JSON.parse(JSON.stringify(g));
function advance(g,seconds,rate=1){
 for(let i=0;i<Math.round(seconds/M.STEP);i++)M.step(g,rate)
}
function answer(g,p=0){return M.challenge(g,p,g.players[p].challenges,true)}
function cast(g,p=0){assert.equal(M.issue(g,p,{kind:'wave'}),'')}
function move(g,p,k=0,to=3){assert.equal(M.issue(g,p,{kind:'move',k,to}),'')}
function denied(g,p=0){
 const before=copy(g);
 assert.ok(M.issue(g,p,{kind:'wave'}));
 assert.ok(M.issue(g,p,{kind:'wave',counter:true,waveCharge:1,p:1-p}));
 assert.deepEqual(g,before)
}
function near(actual,expected){assert.ok(Math.abs(actual-expected)<1e-12,actual+' vs '+expected)}

test('only a fresh correct match answer banks one optional wave alongside the normal reward',()=>{
 for(const quick of [true,false]){
  const g=M.create(12,-1,quick),a=g.players[0],b=g.players[1];
  denied(g);denied(g,2);
  assert.equal(M.challenge(g,0,1,true),null);
  M.challenge(g,0,0,false,true);assert.equal(a.quizWait,0);
  M.challenge(g,0,1,false);assert.equal(answer(g),null);
  advance(g,5);assert.equal(W.charged(g,0),false);
  const before=quick?a.build.left:a.gold;
  assert.equal(answer(g).reward,quick?'造船 −6 秒':'金币 +45');
  near(quick?a.build.left:a.gold,before+(quick?-6:45));
  assert.match(answer(g).reward,/2 连对/);
  assert.equal(a.waveCharge,1);assert(W.charged(g,0));assert.equal(b.waveId,0);
  M.challenge(g,0,4,false,true);M.challenge(g,0,5,false);
  assert(W.charged(g,0));cast(g);assert.equal(a.waveCharge,0);
  advance(g,14);assert.equal(M.challenge(g,0,3,true),null);denied(g);
  assert.equal(a.correct,2);assert.equal(b.waveId,1)
 }
});

test('practice answers bypass the match reward path',()=>{
 const {Client}=require('../src/client'),q=require('../src/bank').get(0);
 const sim=M.create(1,-1),before=copy(sim);
 const client={sim,side:0,question:{practice:true,q},learn:{record(){},summary:{missed:[]}},reveal(){},page:0};
 Client.prototype.answer.call(client,q.correct);
 assert.deepEqual(sim,before)
});

test('an idle target is legal, cooldown keeps a banked charge, duplicate casts do nothing',()=>{
 const g=M.create(70,-1,true);
 advance(g,2.2);answer(g);cast(g);
 const a=g.players[0],b=g.players[1];
 assert.deepEqual([W.DURATION,W.COOLDOWN,W.FACTOR],[4,14,.6]);
 assert.deepEqual([a.waveReady,b.waveUntil,b.waveId],[16.2,6.2,1]);
 assert.deepEqual([W.wait(g,0),W.left(g,1),W.wait(g,1),W.left(g,0)],[14,4,0,0]);
 assert.equal(g.log.at(-1).kind,'wave');assert.equal(g.log.at(-1).p,0);
 denied(g);answer(g);answer(g);denied(g);
 const frozen=copy(g);advance(g,8,0);assert.deepEqual(g,frozen);
 advance(g,3.8,8);assert.equal(W.left(g,1),.2);
 M.step(g,8);assert.equal(W.left(g,1),0);assert.equal(W.wait(g,0),10);
 advance(g,9.8,.5);assert.equal(W.wait(g,0),.2);denied(g);
 M.step(g);assert.equal(W.wait(g,0),0);cast(g);
 assert.equal(b.waveId,2);assert.equal(a.waveCharge,0);
 advance(g,14);denied(g)
});

test('exactly 20 movements at 60% including wind, tech, Northport and newly departing ships',()=>{
 for(const quick of [true,false])for(const rate of [.5,1,8]){
  const g=M.create(1,-1,quick);
  advance(g,.6);answer(g);move(g,0);move(g,1);
  g.players[1].tech=1;
  if(!quick)g.ports[2].owner=1;
  assert.equal(M.issue(g,1,{kind:'boost'}),'');
  const [own,,first,second]=g.ships;
  const speed=k=>(quick?.043:k?.023:.029)*1.15*(quick?1:1.18)*1.7;
  M.step(g,rate);cast(g);
  for(let i=1;i<=21;i++){
   if(i===11)move(g,1,1);
   const x={...first},y={...second},z={...own};
   M.step(g,rate);
   const factor=i<=20?.6:1;
   near(M.dist(x,first),M.STEP*speed(0)*factor);
   near(M.dist(y,second),i<=10?0:M.STEP*speed(1)*factor);
   near(M.dist(z,own),M.STEP*(quick?.043:.029));
   assert.equal(first.hp,100);assert.equal(second.hp,100)
  }
 }
});

test('stationary combat, recovery, production and trade are unchanged',()=>{
 const g=M.create(31,-1),b=g.players[1];
 answer(g);b.b[2]=1;
 assert.equal(M.issue(g,1,{kind:'build',i:0}),'');
 Object.assign(g.ships[3],{at:-2,back:8,hp:0});
 for(const s of [g.ships[0],g.ships[2]])Object.assign(s,{at:3,dest:3,x:M.PORTS[3].x,y:M.PORTS[3].y});
 const control=copy(g);cast(g);advance(g,4);advance(control,4);
 assert.deepEqual(g.ships,control.ships);assert.deepEqual(g.ports,control.ports);
 for(const key of ['gold','wood','trade','build','hold'])assert.deepEqual(b[key],control.players[1][key])
});

test('both teams may fire simultaneously, neither can extend an active wave',()=>{
 const g=M.create(320,-1);
 for(const p of [0,1]){answer(g,p);cast(g,p)}
 assert.deepEqual(g.log.filter(e=>e.kind==='wave').map(e=>e.p),[0,1]);
 for(const p of [0,1]){
  assert.equal(W.left(g,p),4);assert.equal(W.wait(g,p),14);
  answer(g,p);g.players[p].waveReady=0;denied(g,p)
 }
 advance(g,4);
 for(const p of [1,0]){cast(g,p);assert.equal(g.players[1-p].waveId,2)}
});

test('missing fields in old saves are inert, a mid-wave save preserves movement and timers',()=>{
 const g=M.create(57,-1);
 assert.equal(g.v,'northport.1.3');
 for(const a of g.players)for(const key of ['waveCharge','waveReady','waveUntil','waveId'])delete a[key];
 move(g,1);advance(g,1.4);
 assert.equal(W.left(g,1),0);assert.equal(W.wait(g,0),0);denied(g);
 answer(g);cast(g);answer(g);advance(g,1.2);
 const resumed=copy(g);
 assert.equal(W.left(resumed,1),2.8);assert(W.charged(resumed,0));
 advance(g,12.8);advance(resumed,12.8);cast(g);cast(resumed);
 assert.equal(resumed.players[1].waveId,2);assert.deepEqual(resumed,g)
});

test('legacy online rooms keep ordinary rewards only, and match end freezes all commands',()=>{
 const legacy=M.create(777,-1);legacy.waveEnabled=false;
 assert.equal(answer(legacy).reward,'金币 +45');assert.equal(legacy.players[0].waveCharge,0);denied(legacy);
 for(const quick of [true,false]){
  const g=M.create(70,-1,quick);advance(g,(quick?M.QUICK_TIME:M.END)-.2);
  answer(g);cast(g);answer(g,1);M.step(g);
  assert(g.end);assert.equal(W.left(g,1),0);assert(!W.charged(g,1));assert.equal(W.wait(g,0),0);
  const final=copy(g);advance(g,30);assert.equal(answer(g),null);denied(g,1);assert.deepEqual(g,final)
 }
});

test('normal and hard bots respond after six match seconds only after a cast, without fake answers or RNG draws',()=>{
 for(const quick of [true,false])for(const ai of [1,2]){
  const g=M.create(2,ai,quick);answer(g);move(g,0,0,quick?4:1);
  const control=copy(g);cast(g);advance(g,5.8,8);advance(control,6,8);
  assert.equal(g.players[0].waveId,0);assert.equal(M.challenge(g,1,0,true),null);denied(g,1);
  const resumed=copy(g);M.step(g,8);M.step(resumed,8);
  assert.deepEqual(g,resumed);assert.equal(g.rng,control.rng);
  assert.equal(W.left(g,0),4);assert.equal(W.wait(g,1),14);assert.equal(g.players[0].waveId,1);
  assert.equal(g.log.at(-1).kind,'wave');assert.equal(g.log.at(-1).p,1);
  assert.equal(g.players[1].correct,0);assert.equal(g.players[1].challenges,0);
  advance(g,20);advance(control,20);move(g,0,0,0);advance(g,2);
  assert.equal(g.players[0].waveId,1);assert.equal(control.players[0].waveId,0)
 }
});

test('bot waits for a sailing target, banks at most one reply and never fires in easy or online play',()=>{
 for(const ai of [-1,0,1]){
  const g=M.create(34,ai);
  answer(g);cast(g);advance(g,14);answer(g);cast(g);advance(g,7);
  assert.equal(g.players[0].waveId,0);
  move(g,0,0,1);M.step(g);assert.equal(g.players[0].waveId,ai===1?1:0);
  advance(g,15);assert.equal(g.players[0].waveId,ai===1?1:0)
 }
});

test('a late bot reply still enforces its own fourteen-second cooldown before the next reply',()=>{
 const g=M.create(1,2);
 answer(g);cast(g);advance(g,10);
 move(g,0,0,1);M.step(g);
 assert.equal(g.players[0].waveId,1);assert.equal(W.wait(g,1),14);
 advance(g,3.8);answer(g);cast(g);
 advance(g,10);assert.equal(g.players[0].waveId,1);assert.equal(W.wait(g,1),.2);
 M.step(g);assert.equal(g.players[0].waveId,2);assert.equal(W.left(g,0),4)
});
