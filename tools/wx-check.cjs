'use strict';
// A browser canvas compatibility harness. Only the platform bindings are
// substituted. It executes the exact, self-contained game/game.js bundle.
const {browser,root}=require('./browser.cjs'),sharp=require('sharp');
const path=require('node:path'),assert=require('node:assert/strict'),B=require('../src/bank');
async function verify(b,W,H,safe,tag){
 const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('https://local.test/**',async route=>{
  let part=new URL(route.request().url()).pathname;
  if(part==='/')return route.fulfill({contentType:'text/html',body:'<!DOCTYPE html><meta charset="utf-8"><body style="margin:0"><canvas id="screen" style="width:100vw;height:100vh;display:block"></canvas></body>'});
  if(/^\/assets\/\w+\.(jpg|png)$/.test(part))return route.fulfill({path:path.join(root,'game',part)});
  return route.abort()
 });
 await p.goto('https://local.test/');
 await p.evaluate(({W,H,safe})=>{
  const on={},cache={},sounds=[];
  window.probe={on,cache,sounds,loaded:0,labels:{}};
  // Capture the actual screen-space positions of labels on the mini-game
  // canvas. Exercise the WeChat touch callbacks, including its safe areas.
  const ctx=document.querySelector('#screen').getContext('2d'),text=ctx.fillText;
  ctx.fillText=function(label,x,y,...rest){
   if(/^(A|B|C|D|立即造浪)$/.test(label)){
    const pt=ctx.getTransform().transformPoint({x,y});
    probe.labels[label]=[pt.x*W/this.canvas.width,pt.y*H/this.canvas.height]
   }
   return text.call(this,label,x,y,...rest)
  };
  window.wx={
   createCanvas:()=>document.getElementById('screen'),
   createOffscreenCanvas:({width,height,type})=>{
    const glCanvas=document.createElement('canvas');glCanvas.width=width;glCanvas.height=height;
    probe.world=glCanvas;probe.kind=type;return glCanvas
   },
   createImage:()=>{const img=new Image();img.addEventListener('load',()=>window.probe.loaded++);return img},
   createInnerAudioContext:()=>({play(){sounds.push(this.src)},pause(){},stop(){},onError(){}}),
   getWindowInfo:()=>({windowWidth:W,windowHeight:H,pixelRatio:2,safeArea:safe}),
   getLaunchOptionsSync:()=>({query:{}}),getStorageSync:k=>cache[k]?structuredClone(cache[k]):'',
   setStorageSync:(k,v)=>cache[k]=structuredClone(v),removeStorageSync:k=>delete cache[k],
   showShareMenu(){},onShareAppMessage(f){on.share=f},
   onTouchStart(f){on.start=f},onTouchEnd(f){on.end=f},onTouchMove(f){on.move=f},onTouchCancel(f){on.cancel=f},
   onHide(f){on.hide=f},onShow(f){on.show=f},onWindowResize(f){on.size=f},onNetworkStatusChange(f){on.change=f}
  };
  probe.tap=(x,y)=>{const e={changedTouches:[{clientX:x,clientY:y}]};on.start(e);on.end(e)}
 },{W,H,safe});
 await p.addScriptTag({path:path.join(root,'game/game.js')});
 await p.waitForFunction(()=>probe.loaded===6&&!!probe.on.start,null,{timeout:4800});
 const snap=async n=>{await p.waitForTimeout(120);await sharp(await p.screenshot()).resize({width:Math.min(W,1010)}).jpeg({quality:92}).toFile(path.join(root,'qa','wx-'+tag+n+'.jpg'))};
 const tap=(x,y)=>p.evaluate(({x,y})=>probe.tap(x,y),{x,y});
 const read=()=>p.evaluate(()=>probe.cache['np.skirmish.v2']);
 await snap('-home');
 await tap(W*.265,H*.526);
 await snap('-battle');assert((await read())?.sim.quick);
  assert(await p.evaluate(()=>probe.kind==='webgl'&&probe.world.width>512&&probe.world.getContext('webgl').getError()===0));
 await tap(W*.5,H*.249);
 await p.evaluate(()=>{probe.on.hide();probe.on.show({query:{}})});
 const saved=await read();assert.equal(saved.sim.players[0].moves,1);
 await tap(W*.81,H*.885);
 await snap('-question');
 const byLabel=async label=>{
  const pt=await p.evaluate(k=>probe.labels[k],label);
  assert(pt,'Missing touch target '+label);await tap(...pt)
 };
 const pick=B.get(saved.ids[0]).correct;
 await byLabel('ABCD'[pick]);await snap('-answer');
 const solved=await read();assert.equal(solved.answers[0]?.pick,pick);
 assert.equal(solved.sim.players[0].waveCharge,1);
 await byLabel('立即造浪');await snap('-wave');
 const fired=await read();assert.equal(fired.sim.players[0].waveCharge,0);
 assert.equal(fired.sim.players[1].waveId,1);
 await p.evaluate(()=>{probe.on.size();probe.on.change({isConnected:true})});
 assert.equal((await p.evaluate(()=>probe.on.share().query)),'');
 assert((await p.evaluate(()=>probe.sounds)).some(x=>x.endsWith('sail.mp3')));
 assert.deepEqual(errors,[]);await p.close();console.log('WeChat canvas mock passed',W,H,'touch, autosave, resume, answer, cast and share');
}
(async()=>{const b=await browser();try{
 await verify(b,844,390,{left:44,right:800,top:0,bottom:369},'phone');
 await verify(b,1024,768,{left:0,right:1024,top:24,bottom:748},'tablet');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
