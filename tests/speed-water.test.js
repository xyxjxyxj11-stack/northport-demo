'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/sim'),sea=require('../src/sea-fx');
function sailing(quick=true,p=0,k=1){
 const sim=M.create(93,-1,quick);
 assert.equal(M.issue(sim,p,{kind:'move',k,to:2}),'');
 const s=M.mines(sim,p)[k];
 return {sim,s,side:p,ui:{t:0},speed:1,lens:{},pref:{}}
}
function frame(a,dt=0,close=true){
 a.ui.t+=dt;
 const b=sea.sample(a).ships[sea.slot(a.s)],motes=[];
 const scene={glass(key,build,matrix,opacity){
  if(opacity>.002)motes.push({key,build,matrix,opacity})
 }};
 sea.wake(scene,{pos:{x:0,z:0},scale:1,yaw:0},b,close);
 return {motes,trail:scene.wakes?.[0]}
}
function flat(a){
 const marks=[],noop=()=>{};
 const u={c:{save:noop,restore:noop,translate:noop,rotate:noop},
  line:(...args)=>marks.push(['line',...args]),dot:(...args)=>marks.push(['dot',...args])};
 sea.flatWake(u,a.lens.sea.ships[sea.slot(a.s)],0,0,100,1,0);
 return marks
}
test('a real tailwind increases wake reach, advection and bow lift at the same position for both hulls',()=>{
 for(const quick of [true,false])for(const p of [0,1])for(const k of [0,1]){
  const a=sailing(quick,p,k),start=frame(a),cruise=frame(a,.06),water=flat(a);
  const position={...a.s};
  assert.equal(M.issue(a.sim,p,{kind:'boost'}),'');
  const before=JSON.stringify(a.sim),wind=frame(a),fast=frame(a,.06);
  assert.equal(wind.trail.flow,cruise.trail.flow);
  assert(wind.trail.length>cruise.trail.length*1.3);
  assert(fast.trail.flow-wind.trail.flow>(cruise.trail.flow-start.trail.flow)*1.34);
  assert(wind.motes[0].matrix[5]>cruise.motes[0].matrix[5]);
  const span=marks=>Math.min(...marks.filter(x=>x[0]==='line').map(x=>x[3]));
  assert(span(flat(a))<span(water));
  assert.deepEqual(a.s,position);assert.equal(JSON.stringify(a.sim),before);
  a.sim.players[p].boostUntil=0;
  assert.equal(frame(a).trail.length,cruise.trail.length)
 }
});
test('spray remains attached to the bow and follows the wake crest at every speed',()=>{
 for(const speed of [1,2,4,8])for(const boosted of [true,false]){
  const a=sailing();a.speed=speed;
  if(boosted)assert.equal(M.issue(a.sim,0,{kind:'boost'}),'');
  for(let i=0;i<80;i++){
   const {motes,trail}=frame(a,.033);
   assert.equal(motes.filter(v=>Math.abs(v.matrix[12]-.723)<1e-5).length,2);
   assert(motes.length<=12);
   for(const v of motes){
    const m=v.matrix,d=.83-m[12],crest=.105+.27*Math.sqrt(d)+(.068+.031*trail.power)*d;
    assert(m.every(Number.isFinite));assert(v.opacity<=1);
    assert(Math.abs(Math.abs(m[14])-crest)<.031);
    assert(m[13]>0&&m[13]<.02)
   }
  }
 }
});
test('a wind-assisted departure cannot throw foam past the growing wake',()=>{
 const a=sailing();a.s.at=0;a.s.dest=0;frame(a);
 assert.equal(M.issue(a.sim,0,{kind:'boost'}),'');
 assert.equal(M.issue(a.sim,0,{kind:'move',k:a.s.k,to:2}),'');
 for(let i=0;i<20;i++){
  const {motes,trail}=frame(a,.033);
  for(const v of motes)if(v.key==='wake/spray')assert(.83-v.matrix[12]<trail.length)
 }
});
test('stationary, refitting and finished ships leave no trail, and still or paused foam never advances',()=>{
 const a=sailing(),initial=frame(a),surface=flat(a);
 a.status={paused:true};assert.deepEqual(frame(a,4),initial);assert.deepEqual(flat(a),surface);
 a.status=null;a.pref.reducedMotion=true;
 const still=frame(a),marks=flat(a);
 assert.equal(still.motes.length,0);assert(still.trail);assert.deepEqual(frame(a,2),still);
 assert.deepEqual(flat(a),marks);
 a.pref.reducedMotion=false;
 for(const [at,back] of [[-2,5],[2,0]]){
  Object.assign(a.s,{at,back});assert.deepEqual(frame(a),{motes:[],trail:undefined});assert.deepEqual(flat(a),[])
 }
 a.s.at=-1;M.issue(a.sim,1,{kind:'surrender'});
 assert.deepEqual(frame(a),{motes:[],trail:undefined});assert.deepEqual(flat(a),[])
});
test('eight fleets retain one cached spray mesh within the original triangle and draw budgets, with no targeting data',()=>{
 const a=sailing(false),g=a.sim,builders=new Set();
 for(const s of g.ships.slice())g.ships.push({...s,k:s.k+2});
 for(const s of g.ships)Object.assign(s,{at:-1,dest:2});
 for(const p of g.players){
  p.boostUntil=60;
  Object.defineProperty(p,'shot',{get(){throw Error('water must not inspect a shot')}})
 }
 const state=JSON.stringify(g.ships);a.speed=8;
 for(let j=0;j<120;j++){
  let count=0;
  for(const s of g.ships){
   a.s=s;
   const {motes,trail}=frame(a,s===g.ships[0] ? .033 : 0,s===g.ships[0]);
   assert(trail);count+=motes.length;
   for(const v of motes){assert.equal(v.key,'wake/spray');builders.add(v.build)}
  }
  assert(count<=68);assert.equal(a.lens.sea.ships.length,8)
 }
 assert.equal(builders.size,1);
 const data=[...builders][0]();assert(data.length<=78*33);assert(data.every(Number.isFinite));
 assert.equal(JSON.stringify(g.ships),state)
});
