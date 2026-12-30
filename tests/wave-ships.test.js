'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/sim'),{FACTOR,DURATION}=require('../src/wave');
const {lens}=require('../src/lens'),{compose,map,flatFleet}=require('../src/chart');
const {layout}=require('../src/battle'),{Paint}=require('../src/paint');

function game(side=0,quick=true){
 return {sim:M.create(81,-1,quick),lens:lens(),pref:{},selected:-1,indicators:[],time:1,
  speed:1,side,top:0,bottom:0,safe:0,ui:{w:1380,h:638,t:1}}
}
function frame(a,dt=0){
 a.ui.t=a.time+=dt;
 if(!a.disable3d)return compose(a);
 const box=layout(a);assert.equal(map(a,box),false);
 return flatFleet(a,box)
}
function cast(a,target){
 const p=1-target;
 assert(M.challenge(a.sim,p,a.sim.players[p].challenges,true));
 assert.equal(M.issue(a.sim,p,{kind:'wave'}),'')
}
const hulls=view=>view.s.draw.filter(d=>d.key.startsWith('ship')).map(d=>d.matrix);
const has=(view,key)=>view.s.motes.some(d=>d.key===key);
const water=view=>view.s.motes.filter(d=>/^(wake|wave)\//.test(d.key));
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' != '+y);

test('both seats see the struck team heel, rise and recover without moving the chase camera or berths',()=>{
 for(const side of [0,1])for(const target of [0,1]){
  const a=game(side),normal=game(side);
  a.lens.follow=normal.lens.follow=0;
  frame(a);frame(normal);cast(a,target);
  const snap=JSON.stringify(a.sim);
  frame(a);
  const hit=frame(a,.13),before=frame(normal,.13);
  assert.deepEqual(hit.cam.matrix,before.cam.matrix);
  assert.equal(hit.s.wakes,undefined);
  assert(has(hit,'wave/crest'));assert(has(hit,'wave/foam'));
  for(const [i,v] of hit.ships.entries()){
   assert.deepEqual(v.pos,before.ships[i].pos);
   const m=hulls(hit)[i],base=hulls(before)[i];
   if(v.s.p!==target){assert.deepEqual(m,base);continue}
   assert.equal(m[12],base[12]);assert.equal(m[14],base[14]);
   assert(m[13]>base[13]);assert(Math.abs(m[1]-base[1])>.05);
   assert(Math.abs(m[9]-base[9])>.04)
  }
  assert.equal(JSON.stringify(a.sim),snap);
  for(let i=0;i<DURATION/M.STEP;i++){M.step(a.sim);M.step(normal.sim)}
  const after=frame(a,DURATION),control=frame(normal,DURATION);
  assert.deepEqual(hulls(after),hulls(control));
  assert(!has(after,'wave/crest'));assert(!has(after,'wave/foam'))
 }
});
test('slower wake travel and stern length follow the same multiplier with wind, tech and fast-forward',()=>{
 for(const quick of [true,false])for(const speed of [1,8]){
  const a=game(1,quick);a.speed=speed;
  a.sim.players[1].tech=1;a.sim.ports[2].owner=1;
  assert.equal(M.issue(a.sim,1,{kind:'boost'}),'');
  assert.equal(M.issue(a.sim,1,{kind:'move',to:2,k:1}),'');
  const base=frame(a).s.wakes[0],moving=frame(a,.04).s.wakes[0];
  cast(a,1);const hit=frame(a).s.wakes[0],slow=frame(a,.04).s.wakes[0];
  near(slow.power,FACTOR*base.power);
  near(slow.length-1.69,FACTOR*(base.length-1.69));
  near(slow.flow-hit.flow,FACTOR*(moving.flow-base.flow));
  for(let i=0;i<DURATION/M.STEP;i++)M.step(a.sim,speed);
  const after=frame(a).s.wakes[0];near(after.length,base.length);near(after.power,base.power)
 }
});
test('flat ships pivot about their original hit position and pitch back through the crest',()=>{
 for(const target of [0,1]){
  const a=game(1-target),noop=()=>{};
  const ctx={save:noop,restore:noop,translate:noop,scale:noop,beginPath:noop,
   arc:noop,moveTo:noop,lineTo:noop,closePath:noop,fill:noop,stroke:noop};
  a.ui=new Paint(ctx,{});a.ui.start(1380,638,1);a.disable3d=true;
  const original=frame(a);cast(a,target);frame(a);
  const up=frame(a,.13);
  M.step(a.sim);M.step(a.sim);
  const down=frame(a,.37);
  for(const [i,v] of up.entries()){
   assert.equal(v.x,original[i].x);assert.equal(v.y,original[i].y);
   if(v.s.p===target){
    assert(v.sy<v.waterY);assert(v.roll*v.s.face<-.2);
    assert(down[i].roll*v.s.face>.13)
   }else{assert.equal(v.roll,0);assert.equal(v.sy,v.waterY)}
  }
  a.pref.reducedMotion=true;
  for(const v of frame(a,.01)){assert.equal(v.sy,v.y);assert.equal(v.roll,0)}
 }
});
test('paused and replaced snapshots do not replay impacts, reduced motion retains only foam, surrender clears it',()=>{
 const a=game();cast(a,0);frame(a);
 const impact=frame(a,.09);
 a.sim=JSON.parse(JSON.stringify(a.sim));a.status={paused:true};
 const frozen=frame(a,5);
 assert.deepEqual(hulls(frozen),hulls(impact));assert.deepEqual(water(frozen),water(impact));
 a.status.paused=false;
 for(let i=0;i<12;i++)M.step(a.sim);
 const onward=frame(a,.05);assert(a.lens.sea.ships[0].wave.age>=2.4);
 a.lens=lens();frame(a);assert(a.lens.sea.ships[0].wave.time>=2.4);
 a.pref.reducedMotion=true;
 const still=frame(a,.08);assert.notDeepEqual(hulls(still),hulls(onward));
 assert(has(still,'wave/foam'));assert(!has(still,'wave/crest'));assert(!has(still,'wake/spray'));
 M.step(a.sim);assert.deepEqual(hulls(frame(a,.2)),hulls(still));
 assert.equal(M.issue(a.sim,0,{kind:'surrender'}),'');
 assert(!has(frame(a),'wave/foam'));assert.equal(a.lens.sea.ships[0].wave,null)
});
test('concurrent waves reuse fixed geometry and fleet slots even after repeated snapshots',()=>{
 const a=game(1,false),keys=new Set();
 for(const s of a.sim.ships.slice())a.sim.ships.push({...s,k:s.k+2});
 for(let i=0;i<300;i++){
  if(i%20===0)for(const p of a.sim.players){p.waveUntil=a.sim.t+DURATION;p.waveId++}
  const view=frame(a,.2);assert(a.lens.sea.ships.length<=8);
  const rows=water(view);assert(rows.length<=8*4);
  for(const {key,build,matrix} of rows){
   assert(matrix.every(Number.isFinite));
   if(keys.has(key))continue;
   keys.add(key);
   const geo=build();assert(geo.every(Number.isFinite));
   assert.equal(geo.length%33,0);assert(geo.length/33<300)
  }
  a.sim=JSON.parse(JSON.stringify(a.sim));M.step(a.sim)
 }
 assert.deepEqual([...keys].sort(),['wake/spray','wave/crest','wave/foam'])
});
