'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/sim'),C=require('../src/cannon'),Wave=require('../src/wave');
const copy=g=>JSON.parse(JSON.stringify(g));
function run(g,seconds,rate=1){
 for(let i=0;i<Math.round(seconds/M.STEP);i++)M.step(g,rate)
}
function answer(g,p=0,ok=true,skip=false){return M.challenge(g,p,g.players[p].challenges,ok,skip)}
function move(g,p,k,to){assert.equal(M.issue(g,p,{kind:'move',k,to}),'')}
function fire(g,p,{x,y}){assert.equal(M.issue(g,p,{kind:'cannon',x,y}),'')}
function reject(g,p,cmd={kind:'cannon',x:0,y:0}){
 const before=copy(g);
 assert.ok(M.issue(g,p,cmd));assert.deepEqual(g,before)
}
function dock(g,p,k,i){
 const s=M.mines(g,p)[k],{x,y}=M.nodes(g)[i];
 Object.assign(s,{x,y,at:i,dest:i});return s
}
function near(a,b){assert.ok(Math.abs(a-b)<1e-12,a+' vs '+b)}

test('ten fresh answers bank a shell in addition to ordinary rewards and a wave, twenty bank two',()=>{
 assert.deepEqual([C.REQUIRED,C.FLIGHT,C.RADIUS],[10,3,.048]);
 for(const quick of [true,false])for(const p of [0,1]){
  const g=M.create(9,-1,quick),legacy=copy(g),a=g.players[p];
  legacy.cannonEnabled=false;
  for(let n=1;n<=23;n++){
   const r=answer(g,p),ordinary=answer(legacy,p);
   assert.equal(r.reward,ordinary.reward);assert.equal(!!r.shellEarned,n%10===0);
   assert.equal(M.challenge(g,p,n-1,true),null);
   assert.equal(C.stock(g,p),Math.floor(n/10));assert.equal(C.progress(g,p),n%10);
   assert.equal(C.stock(g,1-p),0);assert.equal(C.progress(g,1-p),0);
   assert.equal(a.streak,n);assert(Wave.charged(g,p));
   if(n===9)reject(g,p);
   assert.deepEqual(g.log,legacy.log);assert.equal(g.serial,legacy.serial);
   run(g,.2);run(legacy,.2)
  }
  assert.deepEqual({...a,cannonProgress:0,shells:0},legacy.players[p]);
  assert.deepEqual(g.ships,legacy.ships);assert.deepEqual(g.ports,legacy.ports);
  assert.equal(C.stock(legacy,p),0);assert.equal(C.progress(legacy,p),0);
  legacy.players[p].shells=1;reject(legacy,p)
 }
});

test('wrong answers and skips break only the unfinished run, even during a flight',()=>{
 const g=M.create(10,-1),a=g.players[0];
 for(let i=0;i<29;i++)answer(g);
 assert.equal(C.progress(g,0),9);assert.equal(C.stock(g,0),2);
 assert.equal(M.challenge(g,0,30,true),null);assert.equal(C.progress(g,0),9);
 answer(g,0,true,true);
 assert.equal(a.quizWait,0);assert.equal(C.progress(g,0),0);assert.equal(a.streak,0);
 for(let i=0;i<9;i++)answer(g);
 fire(g,0,{x:0,y:0});answer(g,0,false);
 assert.equal(C.stock(g,0),1);assert.equal(C.progress(g,0),0);assert.equal(a.quizWait,5);
 assert.equal(answer(g),null);assert(Wave.charged(g,0));
 run(g,5);assert.equal(a.impact.k,-1);assert.equal(C.stock(g,0),1);
 for(let i=0;i<9;i++)answer(g);
 assert.equal(C.stock(g,0),1);assert.equal(answer(g).shellEarned,true);assert.equal(C.stock(g,0),2)
});

test('old saves keep their historic streak for ordinary bonuses, with no retroactive shells',()=>{
 const g=M.create(10,-1),a=g.players[0];
 assert.equal(g.v,'northport.1.3');
 for(const p of g.players)for(const key of ['cannonProgress','shells','shot','impact'])delete p[key];
 Object.assign(a,{challenges:39,correct:39,streak:39});
 const original=copy(g);reject(g,0);
 assert.deepEqual([C.stock(g,0),C.progress(g,0),C.left(g,0)],[0,0,0]);assert.deepEqual(g,original);
 assert.equal(answer(g).reward,'40 连对 · 金币 +55');assert.equal(C.progress(g,0),1);
 for(let i=0;i<8;i++)answer(g);
 assert.equal(C.stock(g,0),0);assert.equal(C.progress(g,0),9);reject(g,0);
 const resumed=copy(g);
 for(const game of [g,resumed]){
  assert.equal(answer(game).shellEarned,true);assert.equal(C.stock(game,0),1);
  fire(game,0,M.nodes(game)[1]);run(game,3);assert.equal(game.players[0].impact.id,1)
 }
 assert.deepEqual(g,resumed);assert.equal(a.streak,49)
});

test('launch accepts finite chart coordinates only and spends exactly one shell',()=>{
 const g=M.create(1,-1,true),a=g.players[0];
 reject(g,0);reject(g,2);a.shells=2;
 for(const value of [NaN,Infinity,-Infinity,-.001,1.001,'0',null,[],{},undefined]){
  for(const axis of ['x','y'])reject(g,0,{kind:'cannon',x:.5,y:.5,[axis]:value})
 }
 for(const extra of [{p:1},{counter:true},{shells:1},{id:7},{k:0},{until:2},{radius:1}]){
  reject(g,0,{kind:'cannon',x:.5,y:.5,...extra})
 }
 assert(!C.validAim(0,null));assert(C.validAim(0,1));assert(C.validAim(1,0));
 run(g,1.4);const cmd={kind:'cannon',x:0,y:1};assert.equal(M.issue(g,0,cmd),'');
 assert.deepEqual(a.shot,{id:1,by:0,fired:1.4,until:4.4,x:0,y:1});
 assert.equal(a.impact,null);assert.equal(C.stock(g,0),1);
 assert.deepEqual(g.log.at(-1),{id:2,t:1.4,kind:'cannon',p:0,msg:C.launchText(M.NAMES[0]),node:-1});
 reject(g,0,cmd);cmd.x=.45;reject(g,0,cmd);run(g,3);
 assert.deepEqual(a.impact,{id:1,by:0,at:4.4,x:0,y:1,k:-1,hitX:0,hitY:1});
 assert.equal(a.shot,null);fire(g,0,{x:1,y:0});
 assert.equal(a.shot.id,2);assert.equal(a.impact.id,1);run(g,3);
 assert.equal(a.impact.id,2);assert.equal(C.stock(g,0),0);reject(g,0)
});

test('flight pauses, resumes from a save, and lasts fifteen match steps at every rate',()=>{
 for(const quick of [true,false])for(const rate of [.5,1,8]){
  const g=M.create(11,-1,quick),a=g.players[0];
  a.shells=1;run(g,2.2);fire(g,0,M.nodes(g)[1]);assert.equal(C.left(g,0),3);
  assert.equal(C.left(g,1),0);run(g,1.4,rate);
  const saved=copy(g);run(g,8,0);assert.deepEqual(g,saved);
  for(const current of [g,saved]){
   const p=current.players[0];assert.equal(C.left(current,0),1.6);
   run(current,1.4,rate);assert.equal(C.left(current,0),.2);assert.equal(p.impact,null);
   M.step(current,rate);assert.equal(p.shot,null);assert.equal(C.left(current,0),0);
   assert.equal(p.impact.at,5.2);assert.equal(p.impact.k,0);assert.equal(current.players[1].retreats,1)
  }
  assert.deepEqual(g,saved)
 }
});

test('aiming ahead lands after the last movement, but a mid-flight turn escapes',()=>{
 for(const quick of [true,false])for(const wave of [true,false]){
  const g=M.create(3,-1,quick),a=g.players[0];a.shells=1;
  move(g,1,0,3);run(g,2.2);
  if(wave){answer(g);assert.equal(M.issue(g,0,{kind:'wave'}),'')}
  const control=copy(g);run(control,3);
  const target=M.mines(control,1)[0],start=M.mines(g,1)[0];
  const d=M.dist(start,target),lead=(C.RADIUS-.0001)/d;
  const aim={x:target.x+(target.x-start.x)*lead,y:target.y+(target.y-start.y)*lead};
  assert(M.dist(aim,start)>C.RADIUS);
  fire(g,0,aim);run(g,.6);
  const turned=copy(g);move(turned,1,0,1);run(turned,2.4);
  assert.equal(turned.players[0].impact.k,-1);assert.equal(C.stock(turned,0),0);
  run(g,2.2);assert(M.dist(aim,start)>C.RADIUS);assert.equal(a.impact,null);
  M.step(g);assert.equal(a.impact.k,0);near(a.impact.hitX,target.x);near(a.impact.hitY,target.y);
  assert.equal(start.at,-2);assert.equal(start.back,quick?10:22)
 }
});

test('only the nearest active enemy can sink, with a stable fleet number tie break',()=>{
 for(const [dx,dy,expected] of [[0,0,0],[C.RADIUS,0,0],[0,C.RADIUS/.57,0],[C.RADIUS+.00001,0,-1],[0,(C.RADIUS+.00001)/.57,-1]]){
  const g=M.create(20,-1),v=M.nodes(g)[1];g.players[0].shells=1;
  g.ships.reverse();fire(g,0,{x:v.x+dx,y:v.y+dy});run(g,3);
  assert.equal(g.players[0].impact.k,expected);
  assert.equal(g.players[1].retreats,Number(expected===0))
 }
 const g=M.create(22,-1),a=g.players[0],enemies=M.mines(g,1);a.shells=4;
 const v=M.nodes(g)[1];enemies[0].x-=.025;
 fire(g,0,v);run(g,3);assert.equal(a.impact.k,1);assert.equal(enemies[0].hp,100);
 fire(g,0,v);run(g,3);assert.equal(a.impact.k,0);assert.equal(g.players[1].retreats,2);
 fire(g,0,v);run(g,3);assert.equal(a.impact.k,-1);assert.equal(g.players[1].retreats,2);
 fire(g,0,M.nodes(g)[0]);run(g,3);assert.equal(a.impact.k,-1);assert.equal(a.retreats,0)
});

test('an island hit removes that defender before combat and uses normal refit and quiz repair',()=>{
 for(const quick of [true,false])for(const yard of [0,1,2]){
  const g=M.create(5,-1,quick),a=g.players[0],b=g.players[1];a.shells=1;b.b[4]=yard;
  const ally=dock(g,0,0,3),enemy=dock(g,1,1,3),home=M.nodes(g)[1];
  fire(g,0,enemy);run(g,2.8);
  const hp=ally.hp;assert(g.ports[3].force[1]>0);M.step(g);
  assert.equal(a.impact.k,1);assert.equal(g.ports[3].force[1],0);assert.equal(ally.hp,hp);
  assert.equal(g.ports[3].by,0);assert.equal(b.retreats,1);
  const duration=quick?10:yard?14:22;
  assert.deepEqual([enemy.hp,enemy.at,enemy.dest,enemy.x,enemy.y,enemy.back],[0,-2,1,home.x,home.y,duration]);
  assert.ok(M.issue(g,1,{kind:'move',k:1,to:2}));
  assert.match(answer(g,1).reward,/整备 −6 秒/);assert.equal(enemy.back,duration-6);
  run(g,duration-6);assert.deepEqual([enemy.hp,enemy.back,enemy.at],[100,0,1]);move(g,1,1,2)
 }
});

test('both captains can launch and hit on the same tick with independent IDs and stocks',()=>{
 for(const quick of [true,false]){
  const g=M.create(25,-1,quick);
  for(const p of [0,1]){
   g.players[p].shells=2;fire(g,p,M.nodes(g)[1-p]);reject(g,p);
   assert.equal(C.left(g,p),3);assert.equal(g.players[p].shot.by,p)
  }
  run(g,3);
  for(const p of [1,0]){
   const a=g.players[p];assert.equal(a.retreats,1);
   assert.deepEqual([a.impact.id,a.impact.by,a.impact.k,a.impact.at],[1,p,0,3]);
   assert.equal(C.stock(g,p),1);assert.equal(M.mines(g,p)[1].hp,100)
  }
  fire(g,1,M.nodes(g)[0]);run(g,3);
  assert.equal(g.players[1].impact.id,2);assert.equal(g.players[1].impact.k,1);
  assert.equal(g.players[0].impact.id,1);assert.equal(C.stock(g,0),1)
 }
});

test('the last match tick may land a shot, an earlier finish cancels a pending impact',()=>{
 for(const quick of [true,false])for(const stop of ['timeout','surrender','on-time']){
  const g=M.create(2,-1,quick),a=g.players[0];a.shells=2;
  run(g,(quick?M.QUICK_TIME:M.END)-(stop==='on-time'?3:2.8));fire(g,0,M.nodes(g)[1]);
  if(stop==='surrender')assert.equal(M.issue(g,1,{kind:'surrender'}),'');
  run(g,4);assert(g.end);assert.equal(C.left(g,0),0);assert.equal(a.shot,null);
  assert.equal(g.players[1].retreats,Number(stop==='on-time'));
  if(stop!=='on-time')assert.equal(a.impact,null);
  const final=copy(g);reject(g,0);assert.equal(answer(g),null);run(g,10);assert.deepEqual(g,final)
 }
});

test('the bot can evade on a launch warning without ever reading the incoming point',()=>{
 for(const quick of [true,false])for(const ai of [1,2])for(const sailing of [true,false]){
  const g=M.create(6,ai,quick);g.players[0].shells=2;
  if(sailing)move(g,1,0,3);
  const alternate=copy(g);
  fire(g,0,M.nodes(g)[1]);fire(alternate,0,{x:0,y:0});
  const shot=g.players[0].shot;
  for(const key of ['x','y'])Object.defineProperty(shot,key,{get(){throw Error('peek at '+key)}});
  run(g,2.8);run(alternate,2.8);
  assert.deepEqual(g.brain,alternate.brain);assert.deepEqual(g.players[1],alternate.players[1]);
  assert.deepEqual(g.ships,alternate.ships);assert.deepEqual(g.log,alternate.log);assert.equal(g.rng,alternate.rng);
  if(sailing)assert(g.players[1].boostUntil>g.t);
  else assert.equal(g.players[1].moves,1)
 }
});

test('one standard or hard demonstration follows the first launch with no quiz or inventory fabrication',()=>{
 for(const quick of [true,false])for(const ai of [-1,0,1,2]){
  const g=M.create(17,ai,quick),a=g.players[0],b=g.players[1];a.shells=3;
  run(g,4.6);fire(g,0,{x:.05,y:.05});run(g,3.8,8);fire(g,0,{x:.9,y:.05});
  run(g,2,8);assert.equal(b.shot,null);
  const saved=copy(g);M.step(g,8);M.step(saved,8);assert.deepEqual(g,saved);
  if(ai>0){
   assert.deepEqual([b.shot.id,b.shot.fired,b.shot.until],[1,10.6,13.6]);
   assert.equal(g.log.at(-1).msg,C.launchText(M.NAMES[1],true));
   assert.equal(answer(g,1),null)
  }else assert.equal(b.shot,null);
  run(g,4,8);fire(g,0,{x:.95,y:.05});run(g,20);
  assert.equal(b.shot,null);assert.equal(b.impact?.id||0,Number(ai>0));
  assert.deepEqual([b.correct,b.challenges,b.streak,b.shells,b.cannonProgress],[0,0,0,0,0]);
  assert.equal(a.retreats,Number(ai>0))
 }
});

test('the demonstration waits for a live target and only projects the current visible course',()=>{
 for(const quick of [true,false]){
  const g=M.create(21,1,quick),a=g.players[0],b=g.players[1];a.shells=1;
  for(const s of M.mines(g,0))Object.assign(s,{back:8,hp:0,at:-2});
  fire(g,0,{x:.05,y:.05});run(g,7.8);assert.equal(b.shot,null);
  M.step(g);assert.equal(b.shot.fired,8);assert.equal(b.shot.x,M.nodes(g)[0].x);
  const live=M.create(21,2,quick);live.players[0].shells=1;
  fire(live,0,{x:.05,y:.05});run(live,4);move(live,0,0,3);run(live,2);
  const shot=live.players[1].shot;assert(shot.x>live.ships[0].x);
  const dodge=copy(live);move(dodge,0,0,0);run(dodge,3);run(live,3);
  assert.equal(live.players[1].impact.k,0);assert.equal(dodge.players[1].impact.k,-1)
 }
});

test('the real local save path preserves prior answers and practice never contributes to a shell',()=>{
 const {Client}=require('../src/client'),{Learner}=require('../src/learner'),B=require('../src/bank');
 const records=new Map(),kit={sfx(){},save:(k,v)=>records.set(k,copy(v)),load:k=>records.has(k)?copy(records.get(k)):null};
 const sim=M.create(46,1,true),ids=B.queue([0],sim.seed,[]);
 for(const p of sim.players)for(const field of ['cannonProgress','shells','impact','shot'])delete p[field];
 const answers=[];
 for(let i=0;i<9;i++){
  if(i===ids.length)B.extend(ids,[0],sim.seed);
  const id=ids[i];answers.push({slot:i,id,pick:B.get(id).correct,ok:true,reward:'原有奖励'})
 }
 Object.assign(sim.players[0],{correct:9,streak:9,challenges:9});
 new Learner(kit).local({sim,ids,units:[0],answers,roundId:'pre-cannon',speed:1});
 function resume(){
  const c=Object.create(Client.prototype),learn=new Learner(kit);
  Object.assign(c,{kit,learn,pref:learn.pref});c.startAI(true);
  assert.equal(c.roundId,'pre-cannon');assert.deepEqual(c.answers.slice(0,9),answers);return c
 }
 let c=resume();assert.equal(C.progress(c.sim,0),0);assert.equal(C.stock(c.sim,0),0);
 for(let i=1;i<=9;i++){
  c.ask();c.answer(c.question.q.correct);assert.equal(C.progress(c.sim,0),i);
  assert.equal(C.stock(c.sim,0),0);assert.equal(c.question.result.shellEarned,undefined);
  c=resume()
 }
 const before=copy(c.sim);
 c.drill(false,ids[0]);c.answer(c.question.q.correct);assert.deepEqual(c.sim,before);
 c.ask();c.answer(c.question.q.correct);assert.equal(c.question.result.shellEarned,true);
 c=resume();assert.equal(C.stock(c.sim,0),1);assert.equal(C.progress(c.sim,0),0);
 assert.equal(c.sim.players[0].streak,19);assert.equal(c.answers.length,19)
});
