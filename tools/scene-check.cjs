'use strict';
// Exercise the delivered HTML in a fresh browser, including simultaneous
// touchscreen contacts, camera picking, fallback and save continuity.
const {browser,root}=require('./browser.cjs'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const file=name=>path.resolve(root,name);
const location='https://northport.test/northport-demo/';
const build=process.argv[2]||'build/pages/index.html',earlier=process.argv[3];
const live=fs.readFileSync(file(build)),prior=earlier?fs.readFileSync(file(earlier)):live;
async function check(b,w,h,fallback=false){
 const page=await b.newPage({viewport:{width:w,height:h},hasTouch:true,isMobile:true,deviceScaleFactor:1});
 const errors=[],requests=[];
 let data=prior;
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(7500);
 await page.route('**/*',route=>{
  if(route.request().url()===location)return route.fulfill({contentType:'text/html; charset=utf-8',body:data});
  requests.push(route.request().url().slice(0,100));return route.abort()
 });
 await page.addInitScript(disabled=>{
  const old=HTMLCanvasElement.prototype.getContext,transform=CanvasRenderingContext2D.prototype.setTransform;
  window.telemetry={frames:[],gl:null};
  HTMLCanvasElement.prototype.getContext=function(type,...opts){
   if(disabled&&type.includes('webgl'))return null;
   const result=old.call(this,type,...opts);
   if(result&&type==='webgl')telemetry.gl=result;return result
  };
  // The 3D scene and the 3D controls now have separate compositing
  // passes. The main canvas sets its transform once per displayed frame.
  CanvasRenderingContext2D.prototype.setTransform=function(...args){
   if(telemetry.gl&&this.canvas.isConnected)telemetry.frames.push(performance.now());
   return transform.apply(this,args)
  }
 },fallback);
 const el=id=>page.locator('[data-action="'+id+'"]'),label=id=>el(id).textContent();
 const pos=id=>el(id).evaluate(e=>[+e.dataset.x,+e.dataset.y]);
 const tap=async id=>page.touchscreen.tap(...await pos(id));
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('np.skirmish.v2')));
 const shot=async name=>page.screenshot({path:file('qa/scene-'+w+'-'+name+'.jpg'),type:'jpeg',quality:92});
 const touch=await page.context().newCDPSession(page);
 const contact=(id,x,y)=>({id,x:Math.round(x),y:Math.round(y),radiusX:3,radiusY:3,force:1});
 const gesture=async steps=>{
  for(let i=0;i<steps.length;i++){
   await touch.send('Input.dispatchTouchEvent',{type:i===0?'touchStart':'touchMove',touchPoints:steps[i]})
  }
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForTimeout(119)
 };
 try{
  await page.goto(location);await tap('ai');await tap('ship1');await tap('port2');
  await tap('challenge');await tap('translate');await tap('option0');await tap('back');
  await tap('pause');await tap('save');
  const before=await read();
  assert.equal(before.sim.players[0].moves,1);assert.equal(before.sim.ships[1].dest,2);
  assert.equal(before.answers.length,1);
  data=live;await page.reload();assert.equal(await label('ai'),'继续游戏');
  await tap('ai');await el('port2').waitFor({state:'attached'});
  const loaded=await read();
  assert.deepEqual(loaded.answers,before.answers);assert.equal(loaded.roundId,before.roundId);
  assert.equal(loaded.sim.ships[1].dest,2);
  if(fallback){
   assert.equal(await el('compass').count(),0);await tap('port3');await tap('pause');
   assert.equal((await read()).sim.players[0].moves,2);
   assert.deepEqual(errors,[]);console.log('OK fallback with WebGL explicitly disabled');return
  }
  await el('compass').waitFor({state:'attached'});
  const initial=await pos('port2');
  const point=(id,x,y)=>w>h?contact(id,w*x,h*y):contact(id,w*(1-y),h*x);
  await gesture(Array.from({length:10},(_,i)=>[point(1,.49-i*.011,.475-i*.006)]));
  const moved=await pos('port2');assert(Math.hypot(initial[0]-moved[0],initial[1]-moved[1])>18);
  await tap('ship0');await tap('port3');await tap('pause');
  const turned=await read();assert.equal(turned.sim.players[0].moves,2);assert.equal(turned.sim.ships[0].dest,3);
  await tap('continue');await tap('compass');assert.deepEqual(await pos('port2'),initial);
  await gesture(Array.from({length:9},(_,i)=>[point(1,.432-i*.012,.458),point(2,.568+i*.012,.458)]));
  assert.equal(await label('zoom'),'缩小海图');
  const a=await pos('port2');
  await gesture(Array.from({length:8},(_,i)=>[point(1,.445+i*.018,.446+i*.014)]));
  assert.notDeepEqual(await pos('port2'),a);
  await tap('compass');await tap('zoom');await shot('zoom');await tap('zoom');await tap('compass');
  await tap('pause');assert.equal((await read()).sim.players[0].moves,2);await tap('continue');
  await page.evaluate(()=>{telemetry.frames=[]});await page.waitForTimeout(1960);
  const perf=await page.evaluate(()=>{const {gl,frames}=telemetry;return {webgl:gl?.getParameter(gl.VERSION),error:gl?.getError(),frames:frames.length,fps:Math.round((frames.length-1)*1000/(frames.at(-1)-frames[0]))}});
  assert.equal(perf.error,0);assert(perf.frames>4);assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  await shot('battle');
  console.log('OK',w,h,perf,earlier?'migrated previous save':'restored current save','no stray taps')
 }finally{await page.close()}
}
(async()=>{const b=await browser();try{
 await check(b,844,390);await check(b,390,844);await check(b,1024,768);await check(b,844,390,true)
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
