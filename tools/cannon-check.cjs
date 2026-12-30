'use strict';
// Click through the shipped game without injecting a reserve of ammunition
// or replacing the battle logic. The clock keeps the same port usable for
// both touch surfaces and lets us check each of the fifteen combat ticks.
const {browser,url,root}=require('./browser.cjs');
const assert=require('node:assert/strict'), B=require('../src/bank');
const path=require('node:path'),fs=require('node:fs');
const out=process.env.QA_OUTPUT||path.resolve(root,'qa');
fs.mkdirSync(out,{recursive:true});

async function check(browser,site,{width,height,flat=false,reduce=false}){
 const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1,
  reducedMotion:reduce?'reduce':'no-preference'});
 const name='salvo-'+width+(flat?'-flat':'')+(reduce?'-still':'');
 const errors=[];
 page.on('pageerror',err=>errors.push(err.message));page.setDefaultTimeout(10000);
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('np.skirmish.v2')));
 const shot=label=>page.screenshot({path:path.join(out,name+'-'+label+'.png')});
 const zone=id=>page.locator('[data-action="'+id+'"]');
 const point=id=>zone(id).evaluate(el=>[Number(el.dataset.x),Number(el.dataset.y)]);
 const tap=async id=>page.touchscreen.tap(...await point(id));
 if(flat)await page.addInitScript(()=>{
  const original=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){
   return type.includes('webgl')?null:original.call(this,type,...args)
  }
 });
 try{
  await page.clock.install({time:new Date('2026-12-30T02:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-30T02:00:05Z'));
  await page.goto(site,{timeout:45000});
  await tap('ai');await tap('cannon');assert.equal(await zone('cannonAim').count(),0);
  await tap('challenge');
  for(let slot=0;slot<10;slot++){
   if(slot)await tap('next');
   await tap('option'+B.get((await saved()).ids[slot]).correct);
   const q=await saved(),player=q.sim.players[0];
   assert.equal(q.answers[slot].ok,true);
   assert.equal(player.cannonProgress,(slot+1)%10);
   assert.equal(player.shells,slot===9?1:0);
   assert.equal(player.waveCharge,1);
  }
  await shot('ten');await tap('back');const target=await point('port1');
  await tap('cannon');await tap('cannonAim');await tap('cannonCancel');
  assert.equal((await saved()).sim.players[0].shells,1);
  await tap('cannon');await page.touchscreen.tap(...target);await shot('aim');
  await tap('cannonFire');
  const {sim:g}=await saved(),player=g.players[0],shotData=player.shot;
  assert(shotData);assert.equal(player.shells,0);assert.equal(shotData.until,g.t+3);
  assert.equal(player.waveCharge,1);
  for(let tick=1;tick<=15;tick++){
   await page.clock.fastForward(200);
   if(tick===7)await shot('flight');
   if(tick===14){
    await tap('pause');const before=await saved();
    assert(before.sim.players[0].shot);assert(!before.sim.players[0].impact);
    await tap('continue')
   }
  }
  await page.clock.fastForward(140);await shot('impact');await tap('pause');
  const {sim:h}=await saved(),impact=h.players[0].impact;
  assert(!h.players[0].shot);assert(impact&&impact.k>=0);
  assert.equal(impact.at,shotData.until);assert.equal(h.players[0].shells,0);
  assert.equal(h.ships.filter(s=>s.p===1&&s.back>0).length,1);
  assert(h.ships.some(s=>s.p===1&&s.k===impact.k&&s.back>0));
  assert.deepEqual(errors,[]);
  console.log(name,{ten:player.correct,impactAt:impact.at,hit:impact.k,retainedWave:player.waveCharge})
 }catch(error){
  await shot('failure').catch(()=>{});
  console.error(name,await page.locator('[data-action]').evaluateAll(els=>els.map(e=>e.dataset.action)));
  throw error
 }finally{await page.close()}
}
(async()=>{
 const b=await browser();
 try{
  for(const display of [{width:844,height:390},{width:1024,height:768,flat:true},{width:390,height:844,reduce:true}])
   await check(b,process.argv[2]||url,display)
 }finally{await b.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
