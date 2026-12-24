'use strict';
const {browser,view}=require('./browser.cjs'),assert=require('node:assert/strict'),B=require('../src/bank');
(async()=>{
 const b=await browser();
 try{
  for(const [w,h] of [[844,390],[1024,768],[1280,720]]){
   const {p,click,wait,zone,snap,close}=await view(b,w,h,undefined,w<1100);
   const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('np.skirmish.v2')));
   await click('settings');await click('subject5');await click('A2');
   await snap('subjects-'+w);await click('start');await wait('challenge');
   const start=await save();
   assert.deepEqual(start.units,[30,31,32]);assert(start.ids.every(id=>start.units.includes(B.unitOf(id))));
   await click('challenge');
   for(let slot=0;slot<6;slot++){
    const state=await save(),id=state.ids[slot];
    assert.ok(id);assert.equal(state.answers.length,slot);assert.equal(state.sim.players[0].challenges,slot);
    await click('translate');await click('option'+B.get(id).correct);
    if(slot===2)await snap('answer-'+w);
    if(slot<5)await click('next');
   }
   const later=await save();
   assert.equal(later.sim.players[0].streak,6);assert.equal(later.sim.players[0].correct,6);
   await click('back');await click('pause');await click('save');await click('ai');
   await click('pause');await click('surrender');await click('confirm');
   await click('roundLog');await click('nextPage');await click('review1');
   assert.match(await zone('next').textContent(),/返回列表/);
   await click('next');await wait('review1');
   assert.equal(await zone('review2').count(),0);
   await click('close');await click('close');await click('journal');
   await click('subject5');await snap('journal-'+w);
   await click('reviewUnit30');await click('option0');await click('next');
   await click('close');await click('close');
   await close();
   console.log('6 consecutive correct answers and second page of battle log passed:',w,h)
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
