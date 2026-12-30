'use strict';
// Exercise a production HTML page through its regular touch surface. The
// browser's clock is controlled so an enemy wave can pass a stationary finger.
const {browser,url,root}=require('./browser.cjs');
const B=require('../src/bank'),assert=require('node:assert/strict'),path=require('node:path');

async function check(b,{width,height,flat=false,reduce=false},site){
 const p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1,
  reducedMotion:reduce?'reduce':'no-preference'});
 const cdp=await p.context().newCDPSession(p),errors=[];
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('np.skirmish.v2')));
 const tag='wave-'+width+(flat?'-flat':'')+(reduce?'-still':'');
 const snap=label=>p.screenshot({path:path.join(root,'qa',tag+'-'+label+'.png')});
 const zone=id=>p.locator('[data-action="'+id+'"]');
 const at=id=>zone(id).evaluate(e=>({x:+e.dataset.x,y:+e.dataset.y}));
 const tap=async id=>{const {x,y}=await at(id);await p.touchscreen.tap(x,y)};
 const advance=async ms=>{
  // Saturating the elapsed-time cap would miss simulation ticks.
  while(ms>0){await p.clock.fastForward(Math.min(ms,400));ms-=400}
 };
 p.on('pageerror',err=>errors.push(err.message));p.setDefaultTimeout(6000);
 if(flat)await p.addInitScript(()=>{
  const original=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){
   return type.includes('webgl')?null:original.call(this,type,...args)
  }
 });
 try{
  await p.clock.install({time:new Date('2026-12-30T01:01:00Z')});
  await p.clock.pauseAt(new Date('2026-12-30T01:01:04Z'));
  await p.goto(site);await zone('ai').waitFor({state:'attached'});
  await tap('ai');await tap('port2');await tap('challenge');
  const g=await saved();
  await tap('option'+B.get(g.ids[0]).correct);
  assert.equal((await saved()).sim.players[0].waveCharge,1);
  await tap('wave');assert.equal((await saved()).sim.players[1].waveId,1);
  await tap('challenge');await tap('translate');
  const a=await at('option0'),c=await at('option2');
  const coords={x:a.x,y:reduce?a.y:(a.y+c.y)/2};
  await advance(6000);await advance(200);
  const down=await at('option0');
  if(reduce)assert.deepEqual(down,a);else assert(down.y>a.y+6);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[coords]});
  await snap('pressed');await advance(200);
  const up=await at('option0');
  if(reduce)assert.deepEqual(up,a);else assert(up.y<a.y-6);
  await snap('drift');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const result=await saved(),ans=result.answers[1];
  assert(result.sim.players[0].waveUntil>result.sim.t);
  assert.equal(ans.pick,reduce?0:2);
  assert.equal(ans.ok,B.get(ans.id).correct===ans.pick);
  assert.equal(result.sim.players[0].quizWait,ans.ok?0:5);
  assert.equal(result.sim.players[0].waveCharge,Number(ans.ok));
  await advance(3600);await tap('back');await tap('pause');
  const ended=await saved();assert(ended.sim.players[0].waveUntil<=ended.sim.t);
  await tap('continue');await snap('settled');assert.deepEqual(errors,[]);
  console.log(tag,{down,up,pick:ans.pick,ok:ans.ok,restoredAt:ended.sim.t})
 }finally{await p.close()}
}
(async()=>{
 const b=await browser();
 try{
  for(const dimensions of [{width:844,height:390},{width:1024,height:768,flat:true},{width:844,height:390,reduce:true}]){
   await check(b,dimensions,process.argv[2]||url)
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
