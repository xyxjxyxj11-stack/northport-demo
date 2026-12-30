'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/sim'),View=require('../src/wave-view');
const {Client}=require('../src/client'),{Paint}=require('../src/paint');

function create(side=0){
 let depth=0;
 const noop=()=>{},c=new Proxy({
  save(){depth++},restore(){assert(depth>0);depth--},
  createLinearGradient:()=>({addColorStop:noop})
 },{get:(o,k)=>o[k]??noop});
 const a=Object.assign(Object.create(Client.prototype),{
  side,sim:M.create(6,-1,true),view:'battle',overlay:'',pref:{},time:0,roundId:'probe',
  ui:new Paint(c,{}),scalex:1,speed:1,netPlay:false,kit:{sfx:noop},activate(z){this.picked=z.id}
 });
 View.seed(a);
 a.render=()=>{
  const u=a.ui,zones=u.zones,x=a.waveTransform?.tx||0,y=a.waveTransform?.ty||0;
  u.start(1140,640,a.time,a.hover,a.down?.id);
  a.cam={sea:(x,y)=>[x,0,y]};
  View.begin(a);View.track(a,zones,x,y);View.launch(a);
  u.hit('port2',530,195,80,52,noop);
  u.hit('wave',820,545,102,80,noop);
  u.hit('option0',480,300,210,54,noop);
  u.hit('option2',480,363,210,54,noop);
  View.finish(a);assert.equal(depth,0)
 };
 a.cast=p=>{a.sim.players[p].waveCharge=1;assert.equal(M.issue(a.sim,p,{kind:'wave'}),'')};
 return a
}
function near(x,y){assert(Math.abs(x-y)<1e-8,x+' ≠ '+y)}

test('incoming waves translate the entire play field and its hit regions, including sea projection',()=>{
 for(const side of [0,1]){
  const a=create(side);a.render();
  const before=a.ui.zones;
  a.cast(1-side);a.render();
  const snapshot=JSON.stringify(a.sim),range=[[],[]];
  for(let i=0;i<72;i++){
   a.time=i/30;a.render();
   const {tx,ty}=a.waveTransform;
   range[0].push(tx);range[1].push(ty);
   assert(Math.abs(tx)<43&&Math.abs(ty)<36);
   const at=a.cam.sea(570+tx,221+ty);
   near(at[0],570);near(at[2],221);
   for(const [j,z] of a.ui.zones.entries()){
    near(z.x,before[j].x+tx);near(z.y,before[j].y+ty);
    assert.equal(a.ui.pick(z.x+z.w/2,z.y+z.h/2).id,z.id)
   }
  }
  for(const samples of range)assert(Math.max(...samples)-Math.min(...samples)>39);
  assert.equal(JSON.stringify(a.sim),snapshot);
  for(let i=0;i<20;i++)M.step(a.sim);
  a.render();assert.equal(a.waveTransform,null);assert.deepEqual(a.ui.zones,before)
 }
});

test('a fixed finger can release onto a different answer, without converting drags or cancels into taps',()=>{
 const a=create();a.overlay='quiz';a.cast(1);a.render();
 function gesture(end,dx=0){
  a.picked=null;a.time=.2;a.render();
  a.pointer('down',550,358);assert.equal(a.down.id,'option0');
  a.render();assert.equal(a.ui.down,'option0');
  a.time=.4;a.render();assert.equal(a.ui.pick(550,358).id,'option2');
  assert.equal(a.ui.down,'option2');assert.equal(a.down.id,'option0');
  a.pointer(end,550+dx,358);return a.picked
 }
 assert.equal(gesture('up'),'option2');
 assert.equal(gesture('cancel'),null);assert.equal(gesture('up',28),null);
 a.pref.reducedMotion=true;a.render();
 a.pointer('down',550,349);a.pointer('up',550,349);assert.equal(a.picked,'option0');
 a.picked=null;a.pointer('down',550,353);a.pointer('up',550,364);assert.equal(a.picked,null)
});

test('the caster gets only a traveling crest, mutual hits work and restoring a frame never repeats a cast',()=>{
 const a=create();a.cast(0);a.render();a.time=.33;a.render();
 assert(a.waveScene.launch>0);assert.equal(a.waveTransform,null);
 a.cast(1);a.render();assert(a.waveScene.launch>0);assert(a.waveTransform);
 const {outgoing,incoming}=a.waveScene;
 a.sim=structuredClone(a.sim);a.time=.63;a.render();
 assert.equal(a.waveScene.outgoing,outgoing);assert.equal(a.waveScene.incoming,incoming);
 a.time=1;a.render();assert.equal(a.waveScene.launch,0);
 View.seed(a);a.render();assert.equal(a.waveScene.launch,0);assert.equal(a.waveTransform,null);
 a.sim.players.forEach(x=>{x.waveId=0;x.waveUntil=0});a.render();
 a.sim.players.forEach(x=>{x.waveId=1;x.waveUntil=4});a.render();
 assert.equal(a.waveScene.launch,0);assert.equal(a.waveTransform,null)
});

test('pause and reduced motion leave the simulation, charge and timer intact',()=>{
 const a=create();a.cast(1);a.render();
 for(let i=0;i<5;i++)M.step(a.sim);
 const saved=JSON.stringify(a.sim);
 a.time=1;a.render();const phase=a.waveScene.age;
 a.overlay='pause';a.render();a.time=21;a.render();assert.equal(a.waveTransform,null);
 a.overlay='';a.render();assert(a.waveTransform);near(a.waveScene.age,phase);
 a.pref.reducedMotion=true;a.render();assert.equal(a.waveTransform,null);
 assert.equal(JSON.stringify(a.sim),saved);
 a.sim.end={w:1};a.pref.reducedMotion=false;a.render();assert.equal(a.waveTransform,null)
});

test('only confirmed live answers may cast from a quiz, and a net request stays single until ack',()=>{
 const a=create();a.overlay='quiz';a.netPlay=true;a.net={seq:10,cmd(m){this.seq++;assert.deepEqual(m,{kind:'wave'});return true}};
 a.question={q:{advanced:false},practice:false,result:{ok:true,pick:0}};
 a.sim.players[0].waveCharge=1;
 for(const [obj,key,val] of [[a,'offline',true],[a,'status',{paused:true}],[a,'pendingAnswer',true],[a.question,'practice',true],[a.question.q,'advanced',true],[a.question.result,'ok',false],[a.question.result,'pick',-1]]){
  const old=obj[key];obj[key]=val;a.castWave();assert.equal(a.net.seq,10);obj[key]=old
 }
 assert(a.castWave());assert.equal(a.pendingWave,11);assert.equal(a.overlay,'');
 a.castWave();assert.equal(a.net.seq,11);assert.equal(a.sim.players[0].waveCharge,1);
 assert.equal(a.sim.players[1].waveId,0)
});
