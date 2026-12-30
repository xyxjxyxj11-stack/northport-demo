'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/sim');
const {progress,message,shipLabel,quickHud}=require('../src/quick');
const {forecast,submit,received}=require('../src/award');
const {Paint}=require('../src/paint');

function round(side=0){
 const sim=M.create(13,-1,true);
 return {sim,side,selected:-1,time:1,indicators:[],question:{practice:false},
  answer(pick){
   const ok=pick===0;
   this.question.result={...M.challenge(sim,side,sim.players[side].challenges,ok),ok,pick}
  }}
}

test('the possession clock starts at two, pauses with the accumulated time and resumes on recapture',()=>{
 const a=round(1),g=a.sim;
 assert.deepEqual(progress(g,1),{islands:0,hold:0,active:false,status:'未计时'});
 g.ports[2].owner=1;M.step(g);assert.equal(progress(g,1).status,'未计时');
 g.ports[4].owner=1;M.step(g);assert.equal(progress(g,1).status,'累计中');
 g.ports[3].owner=1;M.step(g);assert.equal(progress(g,1).islands,3);
 g.ports[2].owner=-1;g.ports[3].owner=0;M.step(g);
 assert.deepEqual(progress(g,1),{islands:1,hold:.4,active:false,status:'已暂停'});
 g.ports[2].owner=1;M.step(g);assert.equal(progress(g,1).hold,.6);
 assert.equal(progress(g,0).status,'未计时')
});

test('a manual dispatch of team 2 suggests team 1 next, and marks the actual destination',()=>{
 const a=round(),g=a.sim;
 assert.match(message(a)[0],/点岛派出第 1 队/);
 a.selected=1;assert.match(message(a)[0],/第 2 队已选中/);
 assert.equal(M.issue(g,0,{kind:'move',k:a.selected,to:2}),'');
 a.selected=-1;a.note={msg:M.FLEET[1]+'  →  北港',until:2};
 assert.match(message(a)[0],/第 2 队\s*→\s*北港/);
 a.time=3;assert.match(message(a)[0],/第 1 队/);
 assert.equal(shipLabel(g,g.ships[1]),'→ 北港');
 a.selected=1;assert.match(message(a)[0],/点其他岛改道/);
 assert.equal(M.issue(g,0,{kind:'move',k:1,to:4}),'');
 assert.equal(shipLabel(g,g.ships[1]),'→ 金穗岛');
 for(let i=0;i<100;i++)M.step(g);
 assert.equal(shipLabel(g,g.ships[1]),'驻守 金穗岛')
});

test('a completed task keeps its original recipient and server-formatted reward after the next job starts',()=>{
 const a=round(),g=a.sim,m=g.players[0];
 m.build.left=2.2;m.streak=1;
 assert.equal(forecast(g,0).label,'第 3 队造船 −2.2 秒');
 submit(a,0);M.step(g);
 assert.equal(forecast(g,0).label,'风帆研究 −8 秒');
 assert.equal(received(a.question),'2 连对 · 第 3 队造船 −2.2 秒');
 assert.equal(a.question.result.reward,'2 连对 · 造船 −2.2 秒');
 g.ships[0].back=2;g.ships[1].back=5;
 assert.equal(forecast(g,0).label,'第 2 队整备 −5 秒');
 a.question={practice:false};submit(a,0);
 assert.match(received(a.question),/第 2 队整备 −5 秒/);
 assert.equal(forecast(g,0).target,'第 1 队整备');
 g.ships[0].back=0;m.tech=1;
 assert.equal(forecast(g,0).target,'船体研究');
 m.res=null;m.boostUntil=g.t+20;
 assert.equal(forecast(g,0).label,'全队顺风 已满 20 秒')
});

test('a network response or a practice answer never borrows a local prediction',()=>{
 const a=round();a.netPlay=true;
 a.answer=()=>{a.question.result={ok:true,reward:'整备 −3 秒'}};
 submit(a,0);assert.equal(received(a.question),'整备 −3 秒');
 a.netPlay=false;a.question={practice:true};a.sim=null;
 a.answer=()=>{a.question.result={ok:true}};
 submit(a,0);assert.equal(received(a.question),'');
 const g=M.create(7,-1,false);
 assert.equal(forecast(g,0).label,'金币 +45');
 M.issue(g,0,{kind:'build',i:3});
 assert.equal(forecast(g,0).label,'研究院建设 −6 秒')
});

test('quick actions fit landscape phone, tablet, desktop and safe area insets without overlapping',()=>{
 const noop=()=>{};
 const ctx=new Proxy({measureText:s=>({width:s.length*18}),createLinearGradient:()=>({addColorStop:noop})},
  {get:(obj,key)=>obj[key]??noop});
 for(const [w,h,safe,top,bottom,extra] of [[844,390,0,0,0,0],[568,320,0,0,0,0],[1024,768,0,0,0,0],[1440,900,0,0,0,0],[844,390,44,24,21,104]]){
  const a=round(),u=a.ui=new Paint(ctx,{}),W=M.clamp(w/h*640,944,Math.max(1380,w/h*590)),s=w/W;
  Object.assign(a,{scalex:s,safe:safe/s,top:top/s,bottom:bottom/s,extra:Math.min(162,extra/s)});
  for(let i=0;i<180;i++)M.step(a.sim);
  u.start(W,h/s,1,null,null);quickHud(a,{margin:a.safe+13});
  assert.deepEqual(u.zones.map(z=>z.id).sort(),['boost','cannon','challenge','help','pause','ship0','ship1','ship2','wave']);
  for(const z of u.zones){
   assert(z.x>=a.safe&&z.x+z.w<=W-a.safe&&z.y>=a.top&&z.y+z.h<=u.h-a.bottom,z.id);
   if(z.id!=='help'&&z.id!=='pause')assert(z.h*s>=40,z.id+' touch height');
   for(const o of u.zones)if(o!==z)assert(z.x+z.w<=o.x||o.x+o.w<=z.x||z.y+z.h<=o.y||o.y+o.h<=z.y,z.id+' / '+o.id)
  }
 }
});
