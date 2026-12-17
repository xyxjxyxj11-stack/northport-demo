'use strict';
// A browser canvas compatibility harness. Only the platform bindings are
// substituted. It executes the exact, self-contained game/game.js bundle.
const {browser,root}=require('./browser.cjs'),sharp=require('sharp');
const path=require('node:path'),assert=require('node:assert/strict');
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
  window.probe={on,cache,sounds,loaded:0};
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
 await tap(W*.737,H*.917);
 await snap('-question');
 await p.evaluate(()=>{probe.on.size();probe.on.change({isConnected:true})});
 assert.equal((await p.evaluate(()=>probe.on.share().query)),'');
 assert((await p.evaluate(()=>probe.sounds)).some(x=>x.endsWith('sail.mp3')));
 assert.deepEqual(errors,[]);await p.close();console.log('WeChat canvas mock passed',W,H,'touch, autosave, resume and share');
}
(async()=>{const b=await browser();try{
 await verify(b,844,390,{left:44,right:800,top:0,bottom:369},'phone');
 await verify(b,1024,768,{left:0,right:1024,top:24,bottom:748},'tablet');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
