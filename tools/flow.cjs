'use strict';
const {browser,view}=require('./browser.cjs'),assert=require('node:assert/strict'),B=require('../src/bank');
(async()=>{
 const b=await browser();
 try{
  let {p,click,zone,wait,snap,labels,close}=await view(b,375,812,undefined,true);
  const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('np.skirmish.v2')));
  const journal=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('np.log.v3')));
  await click('friends');await click('ok');
  await click('settings');await click('subject0');await click('unit0');await click('start');await wait('challenge');
  const game=await save();assert(game.ids.every(i=>B.unitOf(i)===0));assert.equal(game.sim.quick,true);
  await click('challenge');await click('translate');
  const before=(await labels()).filter(s=>s.startsWith('option'));
  await click('close');await click('ship0');await click('port4');await click('challenge');
  const after=(await labels()).filter(s=>s.startsWith('option'));
  assert.deepEqual(before,after);assert.equal(await zone('translate').textContent(),'收起翻译');
  const id=game.ids[0];await click('option'+((B.get(id).correct+1)%4));await p.waitForFunction(()=>document.querySelector('[data-action=next]')?.textContent==='下一题',null,{timeout:13000});await click('next');await click('skip');
  await click('challenge');await click('option'+B.get(game.ids[2]).correct);await click('back');
  let mid=await save();assert.equal(mid.answers.length,3);assert.equal(mid.sim.players[0].correct,1);
  assert.equal(mid.sim.players[0].moves,1);
  await click('pause');await click('save');
  await p.reload();await click('ai');await wait('challenge');assert.equal((await save()).answers.length,3);
  await click('pause');await click('surrender');await click('confirm');await click('roundLog');await click('review0');await click('next');await click('ok');await click('close');
  await click('journal');await click('mistakes');await click('review0');await click('option'+B.get(id).correct);
  await click('next');await click('ok');assert.equal((await journal()).log.length,3);
  assert.match(await zone('mistakes').textContent(),/0$/);
  await click('clear');await click('confirm');assert.equal((await journal()).log.length,0);
  await click('close');await click('settings');await click('all');await click('classic');await click('level0');await click('start');
  await click('build');await click('build3');await click('port2');await click('port3');
  await click('speed');await click('speed');await click('speed');
  await p.waitForTimeout(3100);await click('tech');await wait('research');
  await click('close');await click('challenge');await click('translate');await click('close');
  await click('progress');await click('close');await click('trade');await click('close');
  await click('pause');let state=await save();
  assert.equal(state.sim.quick,false);assert.equal(state.speed,8);assert.ok(state.sim.players[0].res);
  await p.setViewportSize({width:1024,height:768});await p.waitForTimeout(220);await click('continue');
  await snap('classic-tablet');await click('pause');await click('surrender');await click('confirm');
  await wait('advanced');await snap('classic-result');await click('again');await wait('start');
  await close();console.log('Offline mobile + tablet flow passed. Saved, resumed, translated, corrected, cleared, changed modes, and finished.')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
