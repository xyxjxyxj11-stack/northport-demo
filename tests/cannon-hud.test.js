'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/sim'),B=require('../src/bank'),{Paint}=require('../src/paint');
const {battle}=require('../src/battle'),{quiz}=require('../src/quiz'),{lens}=require('../src/lens');
const {REQUIRED}=require('../src/cannon'),{received}=require('../src/award');

function match(quick,side=0,[width,height,gap=0,top=0,bottom=0,wx=false]=[844,390]){
 const noop=()=>{},text=[],gradient=()=>({addColorStop:noop});
 const ctx=new Proxy({measureText:s=>({width:s.length*15}),fillText:s=>text.push(s),
  createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,key)=>obj[key]??noop});
 const w=Math.max(width,height),h=Math.min(width,height),r=w/h;
 const W=M.clamp(r*640,944,Math.max(1380,r*590)),s=w/W;
 const ui=new Paint(ctx,{}),sim=M.create(17,-1,quick),player=sim.players[side],q=B.get(B.UNITS[0].normal[0]);
 return {ui,sim,side,player,text,lens:lens(),pref:{},disable3d:true,view:'battle',selected:-1,indicators:[],time:1,speed:1,
  safe:gap/s,top:top/s,bottom:bottom/s,extra:wx?Math.min(162,104/s):0,scalex:s,
  attempts:0,startAim(){this.attempts++},
  ask(){this.overlay='quiz';this.question={q,slot:player.challenges,practice:false,translation:true}},
  answer(pick){
   const t=this.question,ok=pick===q.correct;
   t.result={...M.challenge(sim,side,t.slot,ok,pick===-1),ok,pick}
  },
  close(){this.overlay=''},
  draw(){text.length=0;ui.start(W,h/s,this.time);if(this.overlay)quiz(this);else battle(this)},
  zone(id){return ui.zones.find(z=>z.id===id)},
  tap(id){
   const z=this.zone(id);assert(z,id);assert.equal(ui.pick(z.x+z.w/2,z.y+z.h/2),z);
   z.fn();this.draw()
  },
  solve(){this.tap('option'+q.correct)}
 }
}
test('both seats see their own progress and inventory and every cannon tap goes to startAim',()=>{
 for(const quick of [true,false])for(const side of [0,1]){
  const a=match(quick,side),g=a.sim;
  g.players[1-side].shells=2;
  a.draw();assert.match(a.zone('cannon').label,/炮弹 0 枚.*0\/10.*10 连对/);
  a.tap('cannon');assert.equal(a.attempts,1);
  for(let slot=0;slot<9;slot++)M.challenge(g,side,slot,true);
  a.draw();assert.match(a.zone('cannon').label,/炮弹 0 枚.*9\/10/);
  M.challenge(g,side,9,true);a.draw();assert.match(a.zone('cannon').label,/炮弹 1 枚.*0\/10.*瞄准/);
  a.tap('cannon');assert.equal(a.attempts,2);assert.equal(a.player.shells,1);
  assert.equal(M.issue(g,side,{kind:'cannon',x:.1,y:.1}),'');a.draw();
  assert.match(a.zone('cannon').label,/炮弹 0 枚.*3 秒后落弹/);
  for(let j=0;j<5;j++)M.step(g);
  a.draw();assert.match(a.zone('cannon').label,/2 秒后落弹/);
  assert.match(a.zone('wave').label,/可用 1 次/);assert.ok(a.zone('challenge'))
 }
});
test('ten and twenty correct answers keep the regular reward and wave while the shell meter rolls over',()=>{
 for(const quick of [true,false])for(const side of [0,1]){
  const a=match(quick,side);a.draw();a.tap('challenge');
  for(let i=0;i<2*REQUIRED;i++){
   assert(a.text.some(v=>v.includes(i%REQUIRED+'/'+REQUIRED)));
   assert(!a.text.some(v=>v.includes('炮弹 +1')));
   a.solve();
   const completed=(i+1)%REQUIRED===0;
   assert.equal(a.text.some(v=>v.includes('炮弹 +1')),completed);
   if(completed)assert(a.text.some(v=>v.includes('现有 '+(i+1)/REQUIRED+' 枚')));
   assert(received(a.question));assert(a.text.some(v=>v.includes('回答正确')&&v.includes(received(a.question))));
   assert(a.text.includes(a.question.q.why));
   assert(a.zone('wave')&&a.zone('next')&&a.zone('back'));assert(!a.zone('cannon'));
   a.tap('next')
  }
  a.tap('option'+(a.question.q.correct+1)%4);
  assert(a.text.some(v=>v.includes('0/10')&&v.includes('炮弹 ×2')));
  assert(!a.zone('wave'));a.tap('back');
  assert.match(a.zone('cannon').label,/炮弹 2 枚.*0\/10/);assert(a.zone('wave'))
 }
});
test('old streaks, practice, pending and disabled rooms never announce an unconfirmed shell',()=>{
 const a=match(true);
 a.player.streak=9;a.player.shells=1;
 a.ask();a.draw();a.solve();
 assert(a.text.some(v=>v.includes('10 连对')));
 assert(a.text.some(v=>v.includes('1/10')&&v.includes('炮弹 ×1')));
 assert(!a.text.some(v=>v.includes('炮弹 +1')));
 a.question.result.shellEarned=true;
 for(const change of [{pendingAnswer:true},{offline:true},{status:{paused:true}},{view:'result'}]){
  const copy=match(true);Object.assign(copy,{question:a.question,overlay:'quiz'},change);
  copy.draw();assert(!copy.text.some(v=>v.includes('炮弹 +1')))
 }
 a.question.practice=true;a.question.back='roundLog';a.draw();
 assert(!a.text.some(v=>v.includes('炮弹')));assert.equal(a.zone('next').label,'返回列表');
 for(const quick of [true,false]){
  const old=match(quick);old.sim.cannonEnabled=false;
  old.draw();assert(!old.zone('cannon'));assert(old.zone('wave'));old.tap('challenge');old.solve();
  assert(!old.text.some(v=>v.includes('炮弹')));assert(old.zone('wave'))
 }
});
test('the cannon remains a separate 40 px touch target across rotations and WeChat safe areas',()=>{
 const screens=[[480,320],[320,568],[390,844],[1024,768],[1440,900],
  [480,320,44,24,21,true],[568,320,44,24,21,true],[844,390,44,24,21,true],[768,1024,0,24,20,true]];
 for(const quick of [true,false])for(const screen of screens){
  const a=match(quick,0,screen),u=a.ui;a.draw();
  const gun=a.zone('cannon'),where=screen.join('x')+' quick='+quick;
  assert(gun,where);assert(Math.min(gun.w,gun.h)*a.scalex>=40,where);
  assert(gun.x>=a.safe&&gun.x+gun.w<=u.w-a.safe&&gun.y>=a.top&&gun.y+gun.h<=u.h-a.bottom,where);
  const wave=a.zone('wave');assert(Math.min(wave.w,wave.h)*a.scalex>=40,where);
  assert(wave.x+wave.w<=gun.x&&gun.x+gun.w<=a.zone('challenge').x,where);
  a.tap('cannon');assert.equal(a.attempts,1)
 }
});
test('a narrow quiz uses two readable lines and keeps the WeChat capsule clear',()=>{
 const a=match(true,1,[480,320,44,24,21,true]),u=a.ui;
 for(let slot=0;slot<REQUIRED-1;slot++)M.challenge(a.sim,1,slot,true);
 a.ask();a.draw();
 assert(a.text.some(v=>v.includes('再答对 1 题得炮弹')));
 assert.match(a.zone('fold').label,/连对 9\/10.*炮弹 ×0/);
 a.solve();
 assert(a.text.includes('炮弹 +1'));assert(a.text.includes('现有 1 枚'));
 assert.match(a.zone('fold').label,/炮弹 \+1.*现有 1 枚/);
 for(const z of u.zones)if(z.id!=='fold'){
  assert(z.x>=a.safe&&z.x+z.w<=u.w-a.safe&&z.y>=a.top&&z.y+z.h<=u.h-a.bottom,z.id);
  if(z.y<a.top+74)assert(z.x+z.w<=u.w-a.safe-a.extra,z.id+' capsule');
  for(const o of u.zones)if(z!==o)assert(z.x+z.w<=o.x||o.x+o.w<=z.x||z.y+z.h<=o.y||o.y+o.h<=z.y,z.id+' / '+o.id)
 }
 a.tap('next');assert.match(a.zone('fold').label,/下一枚 0\/10.*炮弹 ×1/)
});
test('a wave may move the fire button under a held finger but cannot confirm the shot',()=>{
 const {Client}=require('../src/client'),wave=require('../src/wave-view');
 for(const quick of [true,false]){
  const a=match(quick),g=a.sim,u=a.ui;
  a.draw();a.aim={x:.5,y:.5};a.player.shells=1;
  a.coords=(x,y)=>[x,y];a.activate=z=>z.fn();
  a.fireCannon=(x,y)=>assert.equal(M.issue(g,a.side,{kind:'cannon',x,y}),'');
  const finger=(kind,x,y)=>Client.prototype.pointer.call(a,kind,x,y);
  const frame=()=>{
   u.start(u.w,u.h,a.time);wave.begin(a);battle(a);wave.finish(a)
  };
  wave.seed(a);g.players[1].waveCharge=1;
  assert.equal(M.issue(g,1,{kind:'wave'}),'');frame();
  M.step(g);a.time+=M.STEP;frame();
  const z=a.zone('cannonFire'),x=z.x+z.w/2,y=z.y-4;
  assert.equal(u.pick(x,y).id,'cannonAim');finger('down',x,y);
  M.step(g);a.time+=M.STEP;frame();
  assert.equal(u.pick(x,y).id,'cannonFire');finger('up',x,y);
  assert.equal(a.player.shells,1);assert(!a.player.shot);
  const fire=a.zone('cannonFire'),cx=fire.x+fire.w/2,cy=fire.y+fire.h/2;
  finger('down',cx,cy);finger('up',cx,cy);
  assert.equal(a.player.shells,0);assert(a.player.shot)
 }
});
