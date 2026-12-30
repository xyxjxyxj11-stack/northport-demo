'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Paint}=require('../src/paint'),M=require('../src/sim');
const {RADIUS,FLIGHT}=require('../src/cannon'),aim=require('../src/cannon-aim');
const chart=require('../src/chart'),{battle,layout}=require('../src/battle');
const {lens}=require('../src/lens'),wave=require('../src/wave-view');

const close=(actual,expected)=>assert(M.dist(actual,expected)<1e-9,JSON.stringify({actual,expected}));
function game(quick,flat,side=0,w=844,h=390){
 const noop=()=>{},gradient=()=>({addColorStop:noop}),text=[];
 const c=new Proxy({measureText:s=>({width:s.length*16}),fillText:s=>text.push(s),
  createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,k)=>obj[k]??noop});
 const ui=new Paint(c,{}),g=M.create(19,-1,quick);
 const ratio=Math.max(w,h)/Math.min(w,h),width=M.clamp(ratio*640,944,Math.max(1380,ratio*590));
 const a={sim:g,ui,side,aim:{},view:'battle',time:1,top:0,bottom:0,safe:0,extra:0,
  scalex:Math.max(w,h)/width,ratio:1,selected:-1,speed:1,lens:lens(),disable3d:flat,disableStudio:true,
  kit:{surface:noop},renderer:{resize:noop,render:()=>true},pref:{},text,
  cancelAim(){this.aim=null},
  fireCannon(x,y){assert.equal(M.issue(g,side,{kind:'cannon',x,y}),'');this.aim=null},
  draw(){
   text.length=0;ui.start(width,width/ratio,this.time);wave.begin(this);
   const b=this.b=layout(this);
   if(!chart.map(this,b)){this.cam=this.map=null;b.units=chart.flatFleet(this,b)}
   ui.hit('normal',0,0,ui.w,ui.h,()=>assert.fail('underlying map command'));
   aim.draw(this,b);wave.finish(this)
  },
  zone(id){return ui.zones.find(v=>v.id===id)},
  tap(p,id='cannonAim'){
   this.cursorX=p.x+(this.waveTransform?.tx||0);this.cursorY=p.y+(this.waveTransform?.ty||0);
   const zone=ui.pick(this.cursorX,this.cursorY);assert.equal(zone?.id,id);zone.fn()
  },
  button(id){
   const z=this.zone(id),x=z.x+z.w/2,y=z.y+z.h/2;
   assert.equal(ui.pick(x,y),z);z.fn()
  },
  hull(k){
   if(this.cam){const v=this.map.ships.find(v=>v.s.p!==side&&v.s.k===k);return this.cam.project(v.pos.x,0,v.pos.z)}
   const v=this.b.units.find(v=>v.s.p!==side&&v.s.k===k);return {x:v.x,y:v.sy}
  }
 };
 g.players[side].shells=1;wave.seed(a);a.draw();return a
}

test('all island centres follow the active chart, including classic offsets, camera changes and flat fallback',()=>{
 for(const quick of [false,true]){
  const a=game(quick,false),nodes=M.nodes(a.sim);
  for(const [yaw,tilt,zoom] of [[0,0,1],[1.41,.17,1.4],[-2.16,-.22,1]]){
   Object.assign(a.lens,{yaw,tilt,zoom});a.draw();
   for(const [i,n] of nodes.entries()){
    const v=a.map.nodes[i],pos=aim.project(a,a.b,n.x,n.y);
    close(pos,a.cam.project(v.x,0,v.z));
    if(!yaw){a.tap(pos);close(a.aim,n)}
   }
  }
  a.disable3d=true;a.draw();
  nodes.forEach((n,i)=>close(aim.project(a,a.b,n.x,n.y),a.b.points[i]))
 }
});
test('a swell translates each tap once, including the WebGL camera ray, and the range ring uses sim.dist',()=>{
 for(const quick of [false,true])for(const flat of [false,true]){
  const a=game(quick,flat),me=a.sim.players[0];
  me.waveUntil=4;me.waveId=1;
  let rim;
  const path=a.ui.path.bind(a.ui);
  a.ui.path=(points,...args)=>{if(points.length>80)rim=points;path(points,...args)};
  a.draw();assert(a.waveTransform?.tx&&a.waveTransform?.ty);
  for(const p of [{x:.358,y:.34},{x:.625,y:.488},{x:.726,y:.715}]){
   a.tap(aim.project(a,a.b,p.x,p.y));close(a.aim,p)
  }
  a.draw();assert(rim);
  for(const t of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
   const p={x:a.aim.x+RADIUS*Math.cos(t),y:a.aim.y+RADIUS*Math.sin(t)/.57};
   const q=aim.project(a,a.b,p.x,p.y);
   assert(rim.some((x,i)=>i%2===0&&Math.hypot(q.x-x,q.y-rim[i+1])<1e-7))
  }
  a.button('cannonFire');close(me.shot,{x:.726,y:.715})
 }
});
test('only confirm spends a shell, and a tap on either visual berth hits one defender after three seconds',()=>{
 for(const quick of [false,true])for(const flat of [false,true])for(const side of [0,1]){
  const a=game(quick,flat,side),g=a.sim,me=g.players[side],port=M.nodes(g)[1-side];
  assert.deepEqual(a.ui.zones.map(v=>v.id),['cannonAim','cannonCancel']);
  assert(a.text.some(v=>v.includes(FLIGHT+' 秒后落弹')));
  for(const k of [0,1]){a.tap(a.hull(k));close(a.aim,port)}
  assert.equal(me.shells,1);assert.equal(me.shot,null);
  a.draw();a.button('cannonFire');close(me.shot,port);
  for(let i=0;i<FLIGHT/M.STEP-1;i++)M.step(g);
  assert.equal(me.impact,null);M.step(g);
  assert.equal(me.impact.k,0);assert.equal(M.docked(g,1-side,1-side).length,1)
 }
});
test('every rendered island and its label select the garrison instead of issuing a movement order',()=>{
 for(const quick of [false,true])for(const flat of [false,true]){
  const a=game(quick,flat),g=a.sim,u=a.ui,nodes=M.nodes(g),ports=[];
  const block=u.block.bind(u);
  u.block=()=>{ports.push(...u.zones.filter(z=>/^port\d+$/.test(z.id)));block()};
  u.start(u.w,u.h,a.time);battle(a);
  assert.equal(ports.length,nodes.length);
  for(const z of ports){
   const i=Number(z.id.slice(4)),p=nodes[i];
   a.tap(aim.project(a,a.b,p.x,p.y));assert.equal(a.aim.port,i);
   a.tap({x:z.x+z.w/2,y:z.y+z.h-15});close(a.aim,p)
  }
  assert(g.players.every(p=>!p.moves));
  const n=nodes[2],ship=M.mines(g,1)[0];
  Object.assign(ship,{x:n.x,y:n.y,at:2,dest:2});
  a.tap(aim.project(a,a.b,n.x,n.y));u.start(u.w,u.h,a.time);battle(a);a.button('cannonFire');
  for(let i=0;i<FLIGHT/M.STEP;i++)M.step(g);
  assert(ship.back>0);assert.equal(g.players[0].impact.k,ship.k)
 }
});
test('moving hull selection samples the current position without following it or estimating the future',()=>{
 for(const flat of [false,true]){
  const a=game(true,flat),g=a.sim,foe=M.mines(g,1)[0];
  assert.equal(M.issue(g,1,{kind:'move',k:0,to:2}),'');
  for(let i=0;i<12;i++){M.step(g);a.time+=M.STEP;a.draw()}
  a.tap(a.hull(0));const saved={x:foe.x,y:foe.y};close(a.aim,saved);
  for(let i=0;i<7;i++){M.step(g);a.time+=M.STEP;a.draw()}
  close(a.aim,saved);assert(M.dist(foe,saved)>RADIUS);
  a.tap(aim.project(a,a.b,.23,.27));close(a.aim,{x:.23,y:.27});
  a.draw();a.button('cannonCancel');assert.equal(a.aim,null);assert.equal(g.players[0].shells,1)
 }
});
test('cancel and confirm have independent touch areas outside the chart on small screens and tablets',()=>{
 for(const [w,h] of [[480,320],[320,568],[844,390],[768,1024],[1440,900]]){
  const a=game(true,true,0,w,h);
  a.safe=44/a.scalex;a.extra=Math.min(162,104/a.scalex);a.top=24/a.scalex;a.bottom=21/a.scalex;
  a.aim={x:.5,y:.5};a.draw();
  for(const id of ['cannonCancel','cannonFire']){
   const z=a.zone(id);
   assert(Math.min(z.h,z.w)*a.scalex>=40);
   assert(z.x>=a.safe&&z.x+z.w<=a.ui.w-a.safe&&z.y+z.h<=a.ui.h-a.bottom);
   assert(a.zone('cannonAim').y+a.zone('cannonAim').h<=z.y+1e-9);
   assert.equal(a.ui.pick(z.x+z.w*.5,z.y+z.h*.5),z)
  }
 }
});
