'use strict';
const {browser,view}=require('./browser.cjs');
(async()=>{
 const b=await browser();
 try{
  const [w,h]=process.argv.slice(2).map(Number),q=process.argv[4]||'';
  const {p,click,snap,labels,close}=await view(b,w||1280,h||720,undefined,!!w);
  try{
   const list=process.argv.slice(5);
   for(const step of list.length?list:['.home','settings','classic','.prepare','start','.battle','port3','.move','build','.build','build0','tech','.tech','close','trade','.trade','close','progress','.progress','close','challenge','translate','.quiz','option0','.answered']){
    if(step.startsWith('.'))await snap(q+step.slice(1));
    else if(step.startsWith('~'))await p.waitForTimeout(+step.slice(1));else await click(step)
   }
  }catch(e){console.error((await labels()).join(', '));await snap('error');throw e}
  finally{await close()}
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
