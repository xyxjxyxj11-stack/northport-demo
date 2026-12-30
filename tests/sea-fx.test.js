'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/sim'),sea=require('../src/sea-fx');
const {compose,map,flatFleet}=require('../src/chart');
const {layout}=require('../src/battle');
const {lens,reset}=require('../src/lens');
const {Paint}=require('../src/paint');
function game(quick=true){
 const a={sim:M.create(231,-1,quick),lens:lens(),pref:{},indicators:[],selected:-1,
  time:1,side:0,speed:1,top:0,bottom:0,safe:0,ui:{w:1380,h:638,t:1}};
 return a
}
function frame(a,dt=0){a.time+=dt;a.ui.t=a.time;return compose(a)}
const has=(s,key)=>s.motes.some(v=>v.key===key);
function send(a,p=0,to=2,k=0){assert.equal(M.issue(a.sim,p,{kind:'move',to,k}),'')}
test('a true departure creates a water impulse only once and leaves it at the berth',()=>{
 const a=game();
 assert.equal(frame(a).s.wakes,undefined);send(a);
 const start=frame(a).s,origin=start.motes.find(r=>r.key==='wake/ripple').matrix;
 assert.equal(start.wakes.length,1);assert(has(start,'wake/spray'));
 M.step(a.sim);a.lens.follow=0;
 const next=frame(a,.2).s,ring=next.motes.find(r=>r.key==='wake/ripple').matrix;
 assert.equal(ring[12],origin[12]);assert.equal(ring[14],origin[14]);
 assert(next.wakes[0].length>start.wakes[0].length);
 reset(a);send(a,0,3);assert(!has(frame(a,.69).s,'wake/ripple'));
 a.sim=JSON.parse(JSON.stringify(a.sim));assert(!has(frame(a,.1).s,'wake/ripple'));
 a.lens=lens();assert(!has(frame(a).s,'wake/ripple'));
 Object.assign(a.sim.ships[0],{back:4,at:-2});assert.equal(frame(a).s.wakes,undefined);
 Object.assign(a.sim.ships[0],{back:0,at:0});M.issue(a.sim,0,{kind:'boost'});
 const moored=frame(a).s;
 assert.equal(moored.wakes,undefined);assert(!has(moored,'wake/spray'));assert(!has(moored,'wind'))
});
test('quick and classic wakes respond to real wind, tech, Northport and match speed without writing rules',()=>{
 for(const quick of [false,true]){
  const a=game(quick);send(a);a.lens.follow=0;
  const base=frame(a).s,plain=base.wakes[0];
  a.sim.players[0].tech=1;const tech=frame(a,.02).s.wakes[0];assert(tech.length>plain.length);
  a.sim.ports[2].owner=0;const island=frame(a).s.wakes[0];
  assert(quick?tech.power===island.power:tech.power<island.power);
  a.speed=2;assert(frame(a).s.wakes[0].power>island.power);
  a.speed=1;M.issue(a.sim,0,{kind:'boost'});
  const snapshot=JSON.stringify(a.sim),boosted=frame(a,.1).s;
  assert(boosted.wakes[0].length>plain.length*1.25);
  const drops=s=>s.motes.filter(r=>r.key==='wake/spray').length;
  assert(drops(boosted)>drops(base));assert.equal(JSON.stringify(a.sim),snapshot);
  a.sim.players[0].boostUntil=a.sim.t;assert.equal(frame(a).s.wakes[0].power,island.power)
 }
});
test('only the live disputed model moves and its shore, camera and targets stay fixed',()=>{
 const a=game(),n=a.sim.ports[2];a.lens.yaw=1.12;a.lens.zoom=1.76;
 a.indicators=[{at:.9,kind:'capture',node:2,p:0}];
 Object.assign(n,{owner:0,by:1,cap:.42,force:[0,1]});
 const initial=frame(a);
 assert(!has(initial.s,'wave/clash'));assert.deepEqual(initial.bodies,initial.nodes);
 n.force[0]=1.24;
 const impact=frame(a,.1);
 assert(has(impact.s,'wave/clash'));assert.notDeepEqual(impact.bodies[2],initial.nodes[2]);
 assert.deepEqual(impact.cam.matrix,initial.cam.matrix);assert.deepEqual(impact.s.reefs,initial.s.reefs);
 assert.deepEqual(impact.nodes,initial.nodes);
 for(const i of [0,1,3,4])assert.equal(impact.bodies[i],impact.nodes[i]);
 const before=initial.cam.project(initial.nodes[2].x,0,initial.nodes[2].z);
 const after=impact.cam.project(impact.bodies[2].x,0,impact.bodies[2].z);
 assert(Math.abs(after.x-before.x)>1&&Math.abs(after.x-before.x)<=5.81);
 assert.notDeepEqual(frame(a,.065).bodies[2],impact.bodies[2]);
 const settled=frame(a,.411);
 assert.deepEqual(settled.bodies,settled.nodes);assert(has(settled.s,'wave/clash'));
 n.force=[0,1];assert(!has(frame(a).s,'wave/clash'));
 n.force=[1,1];const again=frame(a);assert.notDeepEqual(again.bodies,again.nodes);
 n.force=[0,0];const ended=frame(a,.02);assert.deepEqual(ended.bodies,ended.nodes);assert(!has(ended.s,'wave/clash'));
 n.force=[1,1];a.lens=lens();const resumed=frame(a);assert.deepEqual(resumed.bodies,resumed.nodes)
});
test('reduced motion suppresses jolts and airborne spray, including during a chase',()=>{
 const a=game();a.pref.reducedMotion=true;frame(a);send(a);a.lens.follow=0;
 M.issue(a.sim,0,{kind:'boost'});a.sim.ports[3].force=[1,1];
 const f=frame(a,.14),g=frame(a,.32);
 assert.deepEqual(f.nodes,f.bodies);assert.deepEqual(g.nodes,g.bodies);
 assert(has(g.s,'wave/clash'));assert(!has(g.s,'wake/ripple'));assert(!has(g.s,'wake/spray'));
 assert.equal(f.s.wakes[0].flow,g.s.wakes[0].flow);
 a.pref.reducedMotion=false;
 const next=frame(a);assert.deepEqual(next.nodes,next.bodies);assert(!has(next.s,'wake/ripple'))
});
function flatGame(quick){
 const a=game(quick);
 const noop=()=>{},context={save:noop,restore:noop,translate:noop,rotate:noop,scale:noop,moveTo:noop,lineTo:noop,
   beginPath:noop,arc:noop,fill:noop,stroke:noop,closePath:noop,setLineDash:noop};
 a.ui=new Paint(context,{});a.ui.start(1380,638,1);a.disable3d=true;
 return a
}
function flatFrame(a,dt=0){
 a.ui.t=a.time+=dt;
 const b=layout(a);assert.equal(map(a,b),false);
 return {b,ships:flatFleet(a,b)}
}
test('flat chart departs from the berth, changes course continuously and returns on the same tick as the simulation',()=>{
 for(const quick of [true,false]){
  const a=flatGame(quick),control=game(quick);
  function paint(dt=0){
   const {b,ships:[v]}=flatFrame(a,dt);
   for(const p of b.points)assert(Math.hypot(p.x-v.x,p.y-v.y)>p.size*.5);
   assert.deepEqual(a.sim,control.sim);return v
  }
  const go=to=>{send(a,0,to);send(control,0,to)};
  const tick=()=>{M.step(a.sim);M.step(control.sim);return paint(.2)};
  const old=paint();go(2);const launch=paint();
  assert.equal(launch.x,old.x);assert.equal(launch.y,old.y);
  const before=tick();go(4);const redirected=paint();
  assert.equal(before.x,redirected.x);assert.equal(before.y,redirected.y);
  for(let j=0;j<200&&a.sim.ships[0].at<0;j++)tick();
  assert.equal(a.sim.ships[0].at,4);go(0);paint();
  for(let j=0;j<200&&a.sim.ships[0].at<0;j++)tick();
  assert.equal(a.sim.ships[0].at,0);assert(!a.lens.sea.ships[0].moving)
 }
});
test('four classic fleets sailing between the lighthouse and mill clear the central observatory',()=>{
 for(const side of [0,1]){
  const a=flatGame(false),g=a.sim,source=M.PORTS[2];
  g.ships=Array.from({length:4},(_,k)=>({...g.ships[0],p:side,k,x:source.x,y:source.y,at:2,dest:2}));
  flatFrame(a);
  for(const s of g.ships)send(a,side,4,s.k);
  for(let tick=0;tick<150;tick++){
   const {b,ships}=flatFrame(a,.2);
   for(const v of ships)for(const p of b.points){
    assert(Math.hypot(v.x-p.x,v.y-p.y)>p.size*.5,'fleet '+v.s.k+' crosses land')
   }
   if(g.ships.every(s=>s.at===4))break;
   M.step(g)
  }
  assert(g.ships.every(s=>s.at===4))
 }
});
test('pausing freezes current impulses and restoring an old match never replays them',()=>{
 const a=game();frame(a);send(a);a.sim.ports[4].force=[1,1];frame(a);frame(a,.1);
 const before=a.lens.sea.ships[0].kick,age=a.lens.sea.shores[4].age;
 a.paused=()=>true;frame(a,2);
 assert.equal(a.lens.sea.ships[0].kick,before);assert.equal(a.lens.sea.shores[4].age,age);
 a.paused=()=>false;frame(a,.011);assert(a.lens.sea.ships[0].kick>before);
 a.lens=lens();const restored=frame(a);
 assert.deepEqual(restored.bodies,restored.nodes);assert(!has(restored.s,'wake/ripple'))
});
test('mesh keys and geometry are bounded across many departures and simultaneous disputes',()=>{
 const a=game(false),keys=new Set();frame(a);
 for(let i=0;i<400;i++){
  a.sim.ports[3].force=i%13?[1,1]:[1,0];
  for(const s of a.sim.ships){s.at=i%17?-1:s.p;s.dest=s.at<0?4:s.p}
  const {s}=frame(a,.053);
  for(const r of s.motes.filter(v=>/^(wake|wave)\//.test(v.key))){
   assert(r.matrix.every(Number.isFinite));
   if(keys.has(r.key))continue;
   const mesh=r.build();assert(mesh.every(Number.isFinite));assert(mesh.length%33===0&&mesh.length/33<300);
   keys.add(r.key)
  }
 }
 assert.deepEqual([...keys].sort(),['wake/ripple','wake/spray','wave/clash']);
 assert(a.lens.sea.ships.length<=8);assert(a.lens.sea.shores.length<=7)
});
