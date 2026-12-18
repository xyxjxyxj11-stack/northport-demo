'use strict';
const {browser,view}=require('../tools/browser.cjs'),assert=require('node:assert/strict');
(async()=>{
 const b=await browser();try{
  const v=await view(b,1152,648);
  const {p,click,labels,snap}=v;
  const shot=async k=>v.snap('view3d-'+k,1152);
  await click('ai');await v.wait('compass');
  const drag=async(dx,dy)=>{
   await p.mouse.move(440,253);await p.mouse.down();await p.mouse.move(440+dx,253+dy,{steps:10});await p.mouse.up();await p.waitForTimeout(130)
  };
  await drag(-132,-63);await shot('turn');
  await click('compass');await drag(-240,10);await shot('side');
  await click('compass');await click('ship1');await click('zoom');await shot('ship');await drag(235,156);await shot('pan');
  await click('compass');await click('port2');await p.waitForTimeout(2000);await shot('go');
  await click('zoom');await shot('focus');
  await click('compass');await click('ship0');await click('port3');await p.waitForTimeout(4000);await shot('arriving');
  await p.waitForTimeout(5000);await shot('taken');
  await v.close()
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
