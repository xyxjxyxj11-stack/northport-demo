'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/sim'),{Paint}=require('../src/paint');
const {battle,layout}=require('../src/battle'),{lens}=require('../src/lens');
const {controls}=require('../src/chart'),{waveButton}=require('../src/wave-hud');

function game(quick,side=0,[width,height,gap=0,top=0,bottom=0,wx=false]=[844,390]){
 const text=[],noop=()=>{},gradient=()=>({addColorStop:noop});
 const ctx=new Proxy({measureText:str=>({width:str.length*16}),fillText:str=>text.push(str),
  createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noop});
 const w=Math.max(width,height),h=Math.min(width,height),ratio=w/h;
 const W=M.clamp(ratio*640,944,Math.max(1380,ratio*590)),s=w/W;
 const ui=new Paint(ctx,{}),sim=M.create(12,-1,quick);
 return {side,sim,ui,text,lens:lens(),pref:{},disable3d:true,selected:-1,time:1,indicators:[],speed:1,
  safe:gap/s,top:top/s,bottom:bottom/s,extra:wx?Math.min(162,104/s):0,scalex:s,
  casts:[],castWave(){this.casts.push(M.issue(sim,side,{kind:'wave'}))},ask(){this.asked=true},
  draw(){text.length=0;ui.start(W,h/s,this.time);battle(this)},
  zone(id){return ui.zones.find(z=>z.id===id)},
  tap(id){const z=this.zone(id);assert.equal(ui.pick(z.x+z.w/2,z.y+z.h/2),z);z.fn()}
 }
}
test('both toolbars preserve the quiz reward and route all wave taps through the client',()=>{
 for(const quick of [false,true])for(const p of [0,1]){
  const a=game(quick,p),g=a.sim;
  a.draw();assert.match(a.zone('challenge').label,quick?/造船/:/金币/);
  a.tap('challenge');assert.ok(a.asked);
  assert.match(a.zone('wave').label,/答对获得/);a.tap('wave');assert.ok(a.casts[0]);
  M.challenge(g,p,0,true);a.draw();assert.match(a.zone('wave').label,/可用 1 次/);
  a.tap('wave');assert.equal(a.casts[1],'');
  a.draw();assert.match(a.zone('wave').label,/冷却 14 秒/);
  M.challenge(g,p,1,true);a.draw();assert.match(a.zone('wave').label,/已存 1 次.*冷却 14 秒/);
  a.tap('wave');assert.ok(a.casts[2]);assert.equal(g.players[p].waveCharge,1);
  for(let i=0;i<70;i++)M.step(g);
  a.draw();assert.match(a.zone('wave').label,/可用 1 次/);
  a.tap('wave');assert.equal(a.casts[3],'')
 }
});
test('simultaneous slowdowns are shown from either seat and expire separately on match time',()=>{
 for(const quick of [false,true])for(const p of [0,1]){
  const a=game(quick,p),g=a.sim;
  g.players[p].waveUntil=3.2;g.players[1-p].waveUntil=1.8;
  a.selected=1;a.draw();
  assert(a.text.includes('我方减速 40% · 4秒'));assert(a.text.includes('对方减速 40% · 2秒'));
  assert(a.text.some(t=>t.includes('已选中')));
  a.time+=10;g.t=1.8;a.draw();
  assert(a.text.includes('我方减速 40% · 2秒'));assert(!a.text.some(t=>t.includes('对方减速')));
  g.t=3.2;a.draw();assert(!a.text.some(t=>t.includes('减速')))
 }
});
test('the answer card has no wave hit during cooldown and enables the same action when ready',()=>{
 const a=game(true),m=a.sim.players[0];
 m.waveCharge=1;m.waveReady=5;
 const card=()=>{a.ui.start(944,640,1);waveButton(a,40,400,230,60,true)};
 card();assert(!a.zone('wave'));assert(a.text.includes('造浪 · 5 秒'));
 a.sim.t=5;card();assert.match(a.zone('wave').label,/立即造浪.*敌舰减速 40%.*4 秒/);
 a.tap('wave');assert.equal(a.casts.length,1)
});
test('legacy rooms show that waves are unavailable without dropping the normal reward',()=>{
 for(const quick of [false,true]){
  const a=game(quick,1),g=a.sim;
  a.netPlay=true;g.waveEnabled=false;
  assert.ok(M.challenge(g,1,0,true).reward);
  a.draw();assert.match(a.zone('wave').label,/本局未开启/);
  a.tap('wave');assert.ok(a.casts[0]);assert.equal(g.players[0].waveUntil,0)
 }
});
test('wave controls keep clear of safe areas, other actions and camera controls on rotated and landscape screens',()=>{
 const screens=[[480,320],[320,568],[390,844],[1024,768],[1440,900],
  [568,320,44,24,21,true],[844,390,44,24,21,true],[768,1024,0,24,20,true]];
 for(const quick of [false,true])for(const screen of screens){
  const a=game(quick,0,screen),u=a.ui;
  a.draw();a.cam={yaw:0};controls(a,layout(a));
  const buttons=u.zones.filter(z=>!/^(port|fleet)\d+$/.test(z.id));
  assert.equal(buttons.filter(z=>z.id==='wave').length,1);
  const wave=a.zone('wave');
  assert(Math.min(wave.w,wave.h)*a.scalex>=40,'wave touch target');
  for(const z of buttons){
   const where=screen.slice(0,2).join('x')+' '+z.id;
   assert(z.x>=a.safe&&z.x+z.w<=u.w-a.safe&&z.y>=a.top&&z.y+z.h<=u.h-a.bottom,where);
   if(z.y<a.top+74)assert(z.x+z.w<=u.w-a.safe-a.extra,where+' capsule');
   for(const o of buttons)if(o!==z)assert(z.x+z.w<=o.x||o.x+o.w<=z.x||z.y+z.h<=o.y||o.y+o.h<=z.y,where+' / '+o.id)
  }
  a.tap('wave');assert.equal(a.casts.length,1)
 }
});
