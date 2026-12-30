'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/sim'),B=require('../src/bank'),fx=require('../src/cannon-fx');
const {Paint}=require('../src/paint'),{layout}=require('../src/battle'),{quiz}=require('../src/quiz');
const {lens}=require('../src/lens'),chart=require('../src/chart');

function game(side=0,quick=true){
 const marks=[],text=[],rects=[];
 let depth=0;
 const grad=()=>({addColorStop(){}});
 const c=new Proxy({save(){depth++},restore(){assert(depth>0);depth--},
  createLinearGradient:grad,createRadialGradient:grad,measureText:s=>({width:s.length*14}),
  fillText:s=>text.push(s)
 },{get:(o,k)=>o[k]??((...args)=>{
  for(const v of args)if(typeof v==='number')assert(Number.isFinite(v),k+' has finite coordinates');
  marks.push([k,...args])
 })});
 const ui=new Paint(c,{ships:{width:708}}),sim=M.create(5,-1,quick);
 const shape=ui.shape.bind(ui);
 ui.shape=(x,y,w,h,...args)=>{rects.push({x,y,w,h});shape(x,y,w,h,...args)};
 const a={ui,sim,side,view:'battle',roundId:'test',safe:0,top:0,bottom:0,extra:0,speed:1,
  time:0,pref:{},lens:lens(),selected:-1,scalex:1,kit:{},paused(){return this.overlay==='pause'&&!this.netPlay}};
 fx.seed(a);
 a.fire=(p,at=M.nodes(sim)[1-p])=>{
  sim.players[p].shells++;assert.equal(M.issue(sim,p,{kind:'cannon',x:at.x,y:at.y}),'')
 };
 a.step=n=>{for(let i=0;i<n;i++){M.step(sim,a.speed);a.time+=M.STEP/a.speed}};
 a.draw=(w=1140,h=640)=>{
  ui.start(w,h,a.time);const b=layout(a);
  chart.map(a,b);chart.flatFleet(a,b);
  marks.length=0;fx.world(a,b);
  const sea=marks.slice();if(a.overlay==='quiz')quiz(a);
  if(a.overlay==='pause')ui.frame('对局菜单','在线对战仍在继续',495,489,()=>{});
  const zones=ui.zones.slice();
  text.length=marks.length=rects.length=0;
  fx.alert(a);assert.deepEqual(ui.zones,zones);assert.equal(depth,0);
  return {sea,hud:marks.slice(),text:text.join(' '),rects:rects.slice(),zones}
 };
 return a
}

test('incoming shots never read coordinates or paint a map effect until the authoritative landing',()=>{
 for(const side of [0,1])for(const quick of [true,false]){
  const a=game(side,quick),p=1-side;
  a.fire(p);
  const full=a.sim.players[p].shot;
  for(let i=0;i<15;i++){
   const before=a.draw();
   assert.deepEqual(before.sea,[]);
   assert(before.text.includes('敌方开炮 · '+(3-Math.floor(i/5))+' 秒后落弹'));
   a.sim.players[p].shot={id:full.id,by:p,until:full.until,fired:full.fired,
    get x(){assert.fail('read target longitude')},get y(){assert.fail('read target latitude')}};
   assert.deepEqual(a.draw(),before);
   a.sim.players[p].shot=full;a.step(1)
  }
  const after=a.draw();
  assert.match(after.text,/我方第 1 队被击沉/);
  assert.equal(after.sea.filter(([name])=>name==='drawImage').length,1);
  assert(a.sim.ships.find(s=>s.p===side&&s.k===0).back>0)
 }
});

test('the outgoing shell rises, falls, then splashes on a miss without changing either fleet',()=>{
 for(const p of [0,1]){
  const a=game(p);a.fire(p,{x:.5,y:.49});
  const capture=()=>{
   const sim=JSON.stringify(a.sim),v=a.draw();
   assert.equal(JSON.stringify(a.sim),sim);
   const at=v.sea.findLast(([k])=>k==='translate');
   return at.slice(1)
  };
  const fire=capture();a.step(7);const top=capture();a.step(7);const fall=capture();
  assert(top[1]+50<Math.min(fire[1],fall[1]));
  assert((top[0]-fire[0])*(top[0]-fall[0])<0);
  a.step(1);a.draw();a.step(1);
  const miss=a.draw();
  assert.match(miss.text,/我方炮击落空/);assert(miss.sea.some(([k])=>k==='arc'));
  assert(!miss.sea.some(([k])=>k==='drawImage'));
  assert(a.sim.ships.every(s=>!s.back));
  a.step(11);assert.equal(a.draw().text,'');assert.deepEqual(a.draw().sea,[])
 }
});

test('two simultaneous impacts sink at the last visible berths, with one result per side',()=>{
 const a=game();a.fire(0);a.fire(1);a.step(14);
 const before=a.draw();assert.match(before.text,/敌方开炮.*我方开炮/);
 const saved=a.cannonScene.boats[0];assert(saved.x&&saved.z);
 a.step(1);const hit=a.draw();
 assert.match(hit.text,/我方第 1 队被击沉.*击沉敌方第 1 队/);
 assert.equal(hit.sea.filter(([k])=>k==='drawImage').length,2);
 assert(hit.sea.some(([k,x])=>k==='translate'&&x===saved.x*saved.flat));
 a.step(3);assert.notDeepEqual(a.draw().sea,hit.sea);
 a.step(3);assert(!a.draw().sea.some(([k])=>k==='drawImage'));
 a.step(6);assert.deepEqual(a.draw().sea,[]);assert.equal(a.draw().text,'')
});

test('a camera turn keeps the wreck on its berth and a stalled network never predicts a hit',()=>{
 const a=game(),u=a.ui;
 a.netPlay=true;a.fire(1);a.step(14);
 const gl=()=>{
  u.start(1140,640,a.time);
  const b=layout(a);a.map=chart.compose(a);a.cam=a.map.cam;
  const translations=[],translate=u.c.translate;
  u.c.translate=(x,y)=>translations.push([x,y]);
  fx.world(a,b);fx.alert(a);u.c.translate=translate;
  return translations
 };
 assert.deepEqual(gl(),[]);
 const boat=a.map.ships.find(row=>!row.s.p&&!row.s.k);
 a.time+=30;assert.deepEqual(gl(),[]);assert(!a.cannonScene.players[1].hit);
 a.step(1);
 let previous;
 for(const yaw of [0,.35,1.1]){
  a.lens.yaw=yaw;const [at]=gl();
  const expected=a.cam.project(boat.pos.x,0,boat.pos.z);
  assert.deepEqual(at,[expected.x,expected.y]);assert.notDeepEqual(at,previous);
  previous=at
 }
});

test('fast forward advances flight on match time and keeps the instant of impact visible',()=>{
 const a=game();a.speed=8;a.fire(0);
 for(let i=0;i<15;i++){
  const v=a.draw();assert.match(v.text,/我方开炮/);assert(!v.sea.some(([k])=>k==='drawImage'));
  a.step(1)
 }
 assert.equal(a.sim.t,3);assert(Math.abs(a.time-.375)<1e-8);
 const landed=a.draw();assert.match(landed.text,/击沉敌方/);
 assert(landed.sea.some(([k])=>k==='drawImage'));
 a.step(90);assert.deepEqual(a.draw().sea,[])
});

test('the classic alarm leaves the Northport supply clock and camera compass clear',()=>{
 const a=game(0,false);a.fire(1);
 for(const [w,h] of [[944,708],[1138,640],[1380,638]]){
  const result=a.draw(w,h),{cam,nodes}=chart.compose(a),n=nodes[2];
  const peak=cam.project(n.x,n.height,n.z),base=cam.project(n.x,0,n.z);
  const supplyX=base.x-base.scale*n.r*.65;
  for(const r of result.rects){
   assert(r.x>13+28+26);
   assert(r.x+r.w<supplyX-30||r.x>supplyX+30||r.y>peak.y+25||r.y+r.h<peak.y-3)
  }
 }
});

test('a live question, answer or online menu leaves both warnings outside all action buttons',()=>{
 for(const [w,h,gap=0,top=0,bottom=0,extra=0] of [[480,320,32,24,21,104],[568,320],[390,844],[844,390,44,24,21,104],[1024,768],[1440,900]]){
  const a=game(),ratio=Math.max(w,h)/Math.min(w,h),W=M.clamp(ratio*640,944,Math.max(1380,ratio*590)),s=Math.max(w,h)/W;
  Object.assign(a,{scalex:s,safe:gap/s,top:top/s,bottom:bottom/s,extra:Math.min(162,extra/s),netPlay:true});
  a.fire(0);a.fire(1);
  a.question={q:B.get(B.UNITS[0].normal[0]),slot:0,translation:true,practice:false};
  for(const menu of ['quiz','quiz','pause']){
   a.overlay=menu;
   const {rects,text,zones}=a.draw(W,W/ratio);
   assert.match(text,/敌方开炮.*我方开炮/);assert.equal(rects.length,4);
   for(const r of rects){
    assert(r.x>=a.safe&&r.y>=a.top&&r.w>=125);
    for(const z of zones){
     if(z.id==='fold')assert(r.x+r.w<z.w);
     else assert(r.x>=z.x+z.w||r.x+r.w<=z.x||r.y+r.h<=z.y||r.y>=z.y+z.h,z.id)
    }
   }
   a.waveTransform={tx:-21,ty:-18};a.question.result={ok:true,pick:a.question.q.correct}
  }
 }
});

test('pauses, motion preferences, sleeping tabs, reconnects and old rooms never restart effects',()=>{
 const a=game();a.fire(0);a.fire(1);a.draw();a.step(4);
 const start=a.draw();
 a.overlay='pause';a.draw();a.time+=20;assert.deepEqual(a.draw().sea,start.sea);
 a.overlay='';assert.deepEqual(a.draw().sea,start.sea);
 for(const change of [{offline:true},{hidden:true},{pending:'join'},{status:{paused:true}},{waitSeaFrame:true}]){
  const key=Object.keys(change)[0];Object.assign(a,change);
  assert.deepEqual(a.draw().sea,[]);assert.equal(a.draw().text,'');delete a[key]
 }
 a.pref.reducedMotion=true;const quiet=a.draw();a.step(6);
 assert.deepEqual(a.draw().sea,quiet.sea);assert.match(a.draw().text,/敌方开炮 · 1 秒/);
 fx.seed(a);assert.match(a.draw().text,/我方开炮/);
 a.step(5);const hit=a.draw();assert.match(hit.text,/击沉/);
 assert(!hit.sea.some(([k])=>k==='drawImage'));
 a.pref.reducedMotion=false;fx.seed(a);assert.deepEqual(a.draw().sea,[]);assert.equal(a.draw().text,'');
 a.fire(1);a.sim.cannonEnabled=false;assert.equal(a.draw().text,'');
 a.sim.cannonEnabled=true;a.sim.end={w:0};assert.equal(a.draw().text,'')
});

test('crossfire keeps only the local tracer, behind the shell and short even on a wide map',()=>{
 for(const side of [0,1]){
  const a=game(side);a.fire(side);a.step(8);
  const own=a.draw(2380).sea;
  a.fire(1-side);const incoming=a.sim.players[1-side].shot;
  Object.defineProperties(incoming,{x:{get(){assert.fail('read enemy x')}},y:{get(){assert.fail('read enemy y')}}});
  const both=a.draw(2380);
  assert.deepEqual(both.sea,own);assert.match(both.text,/敌方开炮.*我方开炮/);
  const curves=own.filter(([name])=>name==='quadraticCurveTo');
  const [,x,y]=own.findLast(([name])=>name==='translate');
  assert.equal(curves.length,6);
  for(let j=1;j<curves.length;j+=2){
   const [,,,tx,ty]=curves[j];
   assert((side?tx-x:x-tx)>0);assert(Math.hypot(tx-x,ty-y)<=95)
  }
  a.pref.reducedMotion=true;assert(!a.draw().sea.some(([name])=>name==='quadraticCurveTo'))
 }
});

test('impact spray joins nearby chart and hull positions briefly, never spanning a distant berth',()=>{
 for(const delta of [0,46,220]){
  const a=game();a.fire(0);a.step(14);a.draw();
  // Model the rendering offset of a berth without moving the logical fleet.
  const b=layout(a),v=a.cannonScene.boats[4],port=b.points[1];
  v.x=(port.x+delta)/v.flat;v.z=(port.y-b.unit*.45*.24)/(v.flat*.85);
  const bridge=view=>view.sea.some(([name,,,x,y])=>name==='quadraticCurveTo'&&x===0&&y===0);
  a.step(1);const before=JSON.stringify(a.sim),landed=a.draw();
  assert.equal(bridge(landed),delta===46);assert.equal(JSON.stringify(a.sim),before);
  assert(landed.sea.some(([name])=>name==='drawImage'));
  a.pref.reducedMotion=true;assert(!bridge(a.draw()));
  a.pref.reducedMotion=false;a.step(2);assert(!bridge(a.draw()));
  a.step(10);assert.deepEqual(a.draw().sea,[])
 }
});

test('repeated misses reuse the scene and fleet slots and clear all residual spray',()=>{
 const a=game(),scene=a.cannonScene;
 for(let round=0;round<10;round++){
  a.fire(0,{x:.5,y:.49});a.draw();a.step(15);
  const spray=a.draw();
  assert(spray.sea.some(([k])=>k==='arc'));assert.match(spray.text,/落空/);
  assert(!spray.sea.some(([k])=>k==='drawImage'));
  a.step(3);a.draw();a.step(9);assert.deepEqual(a.draw().sea,[]);
  assert.equal(a.cannonScene,scene);assert(scene.boats.length<=8);
  assert.equal(scene.players[0].hit,null);assert.equal(scene.players[0].boat,null)
 }
});
