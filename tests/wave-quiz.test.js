'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/sim'),B=require('../src/bank'),Wave=require('../src/wave');
const {Paint}=require('../src/paint'),{quiz}=require('../src/quiz'),waveView=require('../src/wave-view');

function match(side=0,quick=true){
 const noop=()=>{},ctx=new Proxy({measureText:s=>({width:s.length*13}),createLinearGradient:()=>({addColorStop:noop})},
  {get:(obj,key)=>obj[key]??noop});
 const sim=M.create(18,-1,quick),q=B.get(B.UNITS[0].normal[0]);
 const a={sim,side,time:0,view:'battle',overlay:'quiz',ui:new Paint(ctx,{}),safe:0,top:0,bottom:0,scalex:1,
  question:{q,slot:0,translation:true,practice:false},
  answer(pick){
   const ok=pick===q.correct;
   this.question.result={...M.challenge(sim,side,this.question.slot,ok,pick===-1),ok,pick}
  },
  castWave(){assert.equal(M.issue(sim,side,{kind:'wave'}),'');this.close()},
  close(){this.overlay=''},ask(){this.question={q,slot:sim.players[side].challenges,practice:false}},
  drill(advanced,id,back,scope){this.question={q,practice:true,scope}}
 };
 a.render=(w=1120,h=640)=>{
  a.ui.start(w,h,a.time,null,null);a.text=[];
  a.ui.text=s=>a.text.push(s);waveView.begin(a);quiz(a);waveView.finish(a);
  return Object.fromEntries(a.ui.zones.map(z=>[z.id,z]))
 };
 a.solve=()=>a.render()['option'+q.correct].fn();
 return a
}

test('a correct answer keeps the normal reward, explanation and both navigation choices',()=>{
 for(const side of [0,1])for(const quick of [true,false]){
  const a=match(side,quick),g=a.sim,p=g.players[side],enemy=g.players[1-side];
  assert(!a.render().wave);assert.match(a.text.join(' '),/敌舰减速 40% · 4 秒/);
  a.solve();
  const buttons=a.render();
  assert(buttons.wave&&buttons.next&&buttons.back);
  assert.match(a.text.join(' '),quick?/第 3 队造船 −6 秒/:/金币 \+45/);
  assert(a.text.includes(a.question.q.why));
  assert.equal(p.waveCharge,1);assert.equal(enemy.waveUntil,0);
  buttons.next.fn();assert(!a.render().wave);
  a.solve();assert.equal(p.waveCharge,1);
  a.render().back.fn();assert.equal(a.overlay,'');assert.equal(p.waveCharge,1);
  a.ask();a.overlay='quiz';a.solve();a.render().wave.fn();
  assert.equal(a.overlay,'');assert.equal(p.waveCharge,0);assert.equal(enemy.waveUntil,Wave.DURATION);
  a.ask();a.overlay='quiz';a.solve();
  assert.equal(p.waveCharge,1);assert(!a.render().wave);
  for(let i=1;i<Wave.COOLDOWN/M.STEP;i++)M.step(g);
  assert(!a.render().wave);M.step(g);assert(a.render().wave)
 }
});

test('pending, skipped, incorrect, offline and review states cannot use an earlier wave',()=>{
 const a=match(),q=a.question.q;
 a.sim.players[0].waveCharge=1;
 for(const pick of [-1,(q.correct+1)%4]){
  a.question.result={ok:false,pick};assert(!a.render().wave)
 }
 a.question.result={ok:true,pick:q.correct};
 for(const change of [{view:'result'},{pendingAnswer:true},{pendingWave:3},{pending:'join'},{offline:true},{status:{paused:true}}]){
  const trial=match();trial.sim.players[0].waveCharge=1;
  Object.assign(trial,{question:a.question},change);assert(!trial.render().wave)
 }
 a.sim.waveEnabled=false;assert(!a.render().wave);
 a.sim.waveEnabled=true;a.sim.end={w:0};assert(!a.render().wave);
 a.sim.end=null;a.question.practice=true;a.question.back='roundLog';a.view='result';
 const log=a.render();assert(!log.wave);assert.equal(log.next.label,'返回列表');
 a.question.back='';a.view='journal';a.sim=null;a.question.scope=[1,4];
 const practice=a.render();assert(!practice.wave);
 practice.next.fn();assert.deepEqual(a.question.scope,[1,4]);assert(!a.render().wave)
});

test('the quiz moves its controls together during a hit and fits the WeChat inset',()=>{
 for(const [w,h,gap,top,bottom,extra] of [[568,320,0,0,0,0],[844,390,44,24,21,104],[777,333,44,28,22,104],[1024,768,0,0,0,0],[1440,900,0,0,0,0]]){
  const a=match(),W=M.clamp(w/h*640,944,Math.max(1380,w/h*590)),s=w/W;
  Object.assign(a,{scalex:s,safe:gap/s,top:top/s,bottom:bottom/s,extra:Math.min(162,extra/s)});
  a.solve();
  const layout=()=>Object.values(a.render(W,h/s)).map(({id,x,y,w,h})=>({id,x,y,w,h}));
  const before=layout();a.sim.players[1].waveCharge=1;
  assert.equal(M.issue(a.sim,1,{kind:'wave'}),'');
  const hit=layout(),{tx,ty}=a.waveTransform;
  assert(Math.hypot(tx,ty)>0);assert.match(a.text.join(' '),/我方减速 4 秒/);
  assert.deepEqual(hit,before.map(z=>({...z,x:z.x+tx,y:z.y+ty})));
  a.pref={reducedMotion:true};assert.deepEqual(layout(),before);
  assert(before.some(z=>z.id==='wave'));
  for(const z of before){
   if(z.id!=='fold'){
    assert(z.x>=a.safe&&z.x+z.w<=W-a.safe&&z.y>=a.top&&z.y+z.h<=h/s-a.bottom,z.id);
    if(z.y<a.top+74)assert(z.x+z.w<=W-a.safe-a.extra,z.id)
   }
   for(const o of before)if(o!==z)assert(z.x+z.w<=o.x||o.x+o.w<=z.x||z.y+z.h<=o.y||o.y+o.h<=z.y,z.id+' / '+o.id)
  }
 }
});
