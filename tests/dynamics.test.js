'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {create}=require('../src/sim');
const {lens,reset}=require('../src/lens');
const {pose}=require('../src/showcase');
const {daylight,illuminate}=require('../src/voyage');
const {board,harborView,clearPitch}=require('../src/archipelago');
const {compose}=require('../src/chart');
const fixture=(quick=true)=>({sim:create(42,1,quick),lens:lens(),ui:{w:1380,h:638,t:1,entry:1,side:0},
 time:1,view:'home',side:0,top:0,bottom:0,safe:0,indicators:[]});

test('automatic light cycle stays bounded and manual switches crossfade without changing game time',()=>{
 let night=0,amber=0;
 for(let i=0;i<=880;i++){
  const [d,n]=daylight(i*.1,0);
  assert(d>=0&&n>=0&&n+d<=1.00001);night+=n;amber+=d
 }
 assert(night>100&&amber>100);
 const a=fixture(),before=a.sim.t;
 const s={time:0};illuminate(a,s);a.lightMode=3;illuminate(a,s);assert.equal(s.night,0);
 s.time=.36;illuminate(a,s);assert(s.night>0&&s.night<1);
 s.time=.82;illuminate(a,s);assert.equal(s.night,1);
 assert.equal(a.sim.t,before)
});

test('every subject, vessel, building and award is a live, non-degenerate 3D mesh',()=>{
 const a=fixture(),mesh=new Set();
 const models=['airship','book','coin','wood','wind','cup','compass',...['subject','ship','isle','yard'].flatMap((k,i)=>Array.from({length:[6,6,7,6][i]},(_,j)=>k+j))];
 for(const kind of models){
  const item={kind,x:244,y:265,size:252,pedestal:true};
  const shot=pose(a.ui,item),later=pose({...a.ui,t:1.437},item);
  for(const object of shot.draw){
   const m=object.matrix;
   assert(m.every(Number.isFinite),kind);
   for(const i of [0,4,8])assert(Math.hypot(m[i],m[i+1],m[i+2])>.0001,kind);
   if(!mesh.has(object.key)){
    const data=object.build();assert(data.length>0&&data.length%33===0&&data.every(Number.isFinite),kind);
    mesh.add(object.key)
   }
  }
  assert.deepEqual(shot.draw.map(k=>k.key),later.draw.map(k=>k.key));
  const prop=shot.draw.filter(v=>v.key!=='art/stand');
  assert(prop.length&&prop.some(v=>!v.matrix.every((x,j)=>x===later.draw.find(w=>w.key===v.key).matrix[j])),kind);
  const stand=shot.draw[0];assert.equal(stand.key,'art/stand');
  const screen=shot.cam.project(...stand.matrix.slice(12,15));
  assert(Math.abs(screen.x-item.x)<.001&&screen.y>item.y+item.size*.34&&screen.y<item.y+item.size*.41,kind)
 }
});

test('changing time reuses a finite set of GPU mesh keys, even across day cycles',()=>{
 const a=fixture(),warm=new Set(),after=new Set();
 for(let i=0;i<590;i++){
  a.ui.t=i*.51;
  const v=harborView(a);
  for(const row of v.draw.concat(v.motes)){
   assert(row.matrix.every(Number.isFinite));(i<295?warm:after).add(row.key)
  }
 }
 assert(warm.size<36);for(let key of after)assert(warm.has(key),key)
});

test('tracking automatically clears the towers, returns to the full view and never orders a ship',()=>{
 for(let q of [false,true]){
  const a=fixture(q),nodes=board(a),home=nodes[0],ship={pos:{x:home.x,z:home.z-1.35}};
  assert(clearPitch(ship,nodes,0,3.1,.38)>.92);
  assert.equal(clearPitch(ship,nodes,Math.PI,3.1,.38),.38);
  const before=JSON.stringify(a.sim);a.lens.follow=0;
  const frame=compose(a);const target=frame.ships.find(v=>v.s.p===0&&v.s.k===0);
  const p=frame.cam.project(target.pos.x,target.scale*.884,target.pos.z);
  assert(Math.abs(p.x-a.ui.w*.49)<.001&&Math.abs(p.y-a.ui.h*.461)<.001);
  a.sim.ships[0].back=8;compose(a);assert.equal(a.lens.follow,null);
  a.sim.ships[0].back=0;reset(a);
  assert.equal(JSON.stringify(a.sim),before)
 }
});

test('construction grows with actual progress and a capture triggers a temporary burst',()=>{
 const a=fixture(false),m=a.sim.players[0];
 m.build={i:0,full:22,left:20};
 const scale=s=>s.draw.find(o=>o.key==='facility00').matrix[5];
 const early=compose(a).s;
 assert(early.draw.find(v=>v.key==='scaffold'));
 m.build.left=3;assert(scale(compose(a).s)>scale(early)*3);
 m.build=null;m.b[0]=1;
 a.indicators=[{at:.84,node:2,p:0,kind:'capture'}];
 const done=compose(a).s;assert(!done.draw.some(v=>v.key==='scaffold'));
 assert(done.motes.some(v=>v.key==='burst0'));
 a.ui.t=3.4;assert(!compose(a).s.motes.some(v=>v.key==='burst0'))
});
