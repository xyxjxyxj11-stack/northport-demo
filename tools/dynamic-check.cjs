'use strict';
// End-to-end checks against the release build. Observe the delivered
// WebGL viewport and canvas, never expose development cheats to players.
const {browser,root}=require('./browser.cjs'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs');
const build=process.argv[2]||'build/pages/index.html';
const file=path.resolve(root,build);
async function exercise(b,w,h){
 const page=await b.newPage({viewport:{width:w,height:h},hasTouch:true,isMobile:true,deviceScaleFactor:1});
 page.setDefaultTimeout(6200);
 const errors=[],issues=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{
  if(m.type()==='error'||/unavailable|3D shader|3D program/.test(m.text()))errors.push(m.text().slice(0,120))
 });
 page.on('request',r=>{if(/^https?:/.test(r.url()))issues.push('Network dependency')});
 await page.addInitScript(()=>{
  const context=HTMLCanvasElement.prototype.getContext;
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  const probe=window.probe={gl:null,layers:0};
  HTMLCanvasElement.prototype.getContext=function(type,...args){
   const r=context.call(this,type,...args);
   if(type==='webgl'&&r)probe.gl=r;return r
  };
  CanvasRenderingContext2D.prototype.drawImage=function(...args){
   if(probe.gl&&args[0]===probe.gl.canvas)probe.layers++;
   return draw.apply(this,args)
  }
 });
 const zone=id=>page.locator('[data-action="'+id+'"]');
 const tap=async id=>{
  const point=await zone(id).evaluate(el=>[+el.dataset.x,+el.dataset.y]);
  await page.touchscreen.tap(...point)
 };
 const snapshot=async name=>page.screenshot({path:path.join(root,'qa/dynamic-'+w+'-'+name+'.jpg'),type:'jpeg',quality:90});
 const status=async name=>{
  const before=await page.evaluate(()=>probe.layers);await page.waitForTimeout(227);
  const value=await page.evaluate(()=>[probe.layers,probe.gl?.getError()]);
  assert(value[0]>=before+2,name+' was not repainted');assert.equal(value[1],0,name+' WebGL');
  assert.deepEqual(errors,[]);assert.deepEqual(issues,[])
 };
 const nav=async(...ids)=>{for(const id of ids)await tap(id)};
 const drag=async (x,y,x2,y2)=>{
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x2,y2,{steps:7});await page.mouse.up()
 };
 const sample=rect=>page.evaluate(rect=>{
  const c=document.querySelector('canvas'),g=c.getContext('2d');
  const pixels=g.getImageData(...rect).data;
  let l=0,data=[];
  for(let i=0;i<pixels.length;i+=32){const v=pixels[i]+pixels[i+1]+pixels[i+2];data.push(v);l+=v}
  return {l:l/data.length,data}
 },rect.map(Math.round));
 const change=(a,b)=>a.data.reduce((n,v,i)=>n+(Math.abs(v-b.data[i])>47?1:0),0)/a.data.length;
 try{
  await page.goto(pathToFileURL(file).href);await zone('daylight').waitFor({state:'attached'});
  await status('home');
  await tap('daylight');await page.waitForTimeout(830);
  const sky=[w*.545,h*.049,w*.241,h*.273],day=await sample(sky);
  await nav('daylight','daylight');await page.waitForTimeout(940);const night=await sample(sky);
  assert(day.l>night.l+65,'sky should dim');
  await snapshot('night');await drag(w*.681,h*.458,w*.86,h*.543);
  assert.match(await zone('homeCamera').textContent(),/复位/);
  await nav('homeCamera','daylight','settings');
  const unitImages=[];
  for(let i=0;i<5;i++){
   await tap('subject'+i);await page.waitForTimeout(574);
   const mid=await zone('start').evaluate(el=>+el.dataset.x);
   const box=[mid-h*.118,h*.131,h*.236,h*.276];
   const initial=await sample(box);await status('subject '+i);const after=await sample(box);
   const diff=change(initial,after);assert(diff>.011,'static subject '+i+' '+diff);unitImages.push(diff);
  }
  await snapshot('subject');await nav('start','ship1','port2','follow');
  assert.equal(await zone('follow').textContent(),'返回全图');
  await status('tracking');await page.waitForTimeout(680);await snapshot('follow');
  await nav('boost','follow','challenge','translate');await status('quiz');
  const left=await zone('fold').evaluate(el=>+el.dataset.x);
  await drag(left,h*.384,left+60,h*.38);
  assert.equal(await zone('translate').textContent(),'收起翻译');
  await snapshot('quiz');await nav('option2','back','pause');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('np.skirmish.v2')));
  assert.equal(saved.sim.players[0].moves,1);assert.equal(saved.answers.length,1);
  await nav('surrender','confirm');await status('result');await snapshot('result');
  await nav('advanced','translate','option1','back','close','journal');
  await status('journal');await nav('close','settings','classic','start','build');
  await status('facilities');await snapshot('build');
  await nav('build0','tech');await status('tech');await nav('close','trade');await status('trade');
  await nav('close','progress');await status('progress');await nav('close','ship0','follow');
  await status('berth');await snapshot('berth');
  await nav('compass');assert.equal(await zone('follow').textContent(),'跟随舰队');
  assert.deepEqual(errors,[]);assert.deepEqual(issues,[]);
  return {w,h,skyBrightness:[Math.round(day.l),Math.round(night.l)],movingSamplePct:unitImages.map(v=>Math.round(v*1000)/10),glError:0};
 }finally{await page.close()}
}
(async()=>{
 const b=await browser(),report=[];
 try{for(const [w,h] of [[844,390],[1024,768]]){
  const r=await exercise(b,w,h);console.log('OK',r);report.push(r)
 }}finally{await b.close()}
 fs.writeFileSync(path.join(root,'qa/dynamic-test.json'),JSON.stringify(report,null,2))
})().catch(e=>{console.error(e);process.exitCode=1});
