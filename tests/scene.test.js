'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {create}=require('../src/sim');
const {board,mapCamera}=require('../src/archipelago');
const {berth,sailPath,distanceFromSegment}=require('../src/navigation');
const {lens}=require('../src/lens');
const {islandModel,blades,orrery}=require('../src/coasts');
const {vessel}=require('../src/vessels');
const fixture=(quick,w=1138,h=640)=>({sim:create(77,1,quick),lens:lens(),ui:{w,h,t:1},top:0,bottom:0,safe:0});
test('3D camera keeps port centers visible and matches hit testing and WebGL at all bearings',()=>{
 for(const quick of [false,true])for(const [w,h] of [[1380,638],[944,787],[1138,640],[1550,590],[944,944]]){
  const a=fixture(quick,w,h),nodes=board(a);
  for(let step=0;step<24;step++)for(const tilt of [-.305,0,.45]){
   Object.assign(a.lens,{yaw:step*Math.PI/12,tilt});
   const cam=mapCamera(a,nodes),m=cam.matrix;
   for(const p of nodes){
    const v=cam.project(p.x,0,p.z),water=cam.sea(v.x,v.y);
    assert(v.x>0&&v.x<w&&v.y>=60&&v.y<h-99);
    assert(Math.hypot(water[0]-p.x,water[2]-p.z)<.0001);
    const c=i=>m[i]*p.x+m[i+8]*p.z+m[i+12];
    assert(Math.abs(v.x-(1+c(0)/c(3))*w/2)<.001);
    assert(Math.abs(v.y-(1-c(1)/c(3))*h/2)<.001)
   }
  }
 }
});
test('ship routes stay off beaches for every island pair and both sides',()=>{
 for(const quick of [false,true])for(const [w,h] of [[1380,638],[944,787],[1138,640]]){
  const a=fixture(quick,w,h),nodes=board(a);
  for(let p=0;p<2;p++){
   const ships=[{p,k:0,dest:p,back:0}];
   const spots=nodes.map((_,i)=>{ships[0].dest=i;return berth(ships[0],i,nodes,ships)});
   for(const from of spots)for(const to of spots){
    if(from===to)continue;
    const path=sailPath(from,to,nodes);
    assert(Math.hypot(to.x-path.sample(1).x,to.z-path.sample(1).z)<.0001);
    assert(path.length>=Math.hypot(from.x-to.x,from.z-to.z)-1e-6);
    for(let i=1;i<path.chain.length;i++)for(const n of nodes)assert(distanceFromSegment(path.chain[i-1],path.chain[i],n)>n.r+.185)
   }
  }
 }
});
test('all 3D set pieces produce finite triangle data within mobile geometry budget',()=>{
 const pieces=[...Array.from({length:7},(_,i)=>islandModel(i)),blades(),orrery(),vessel(0,1,true),vessel(1,0),vessel(0,2)];
 for(const v of pieces){
  assert(v instanceof Float32Array);assert(v.every(Number.isFinite));
  assert(v.length>0&&v.length%33===0);assert(v.length/33<6000);
 }
});
