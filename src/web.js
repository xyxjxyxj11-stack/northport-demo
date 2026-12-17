'use strict';
const {start}=require('./client');
const lens=require('./lens');
const canvas=document.querySelector('canvas');
const images=globalThis.__NORTHPORT||{};
const preview=globalThis.__NORTHPORT_PREVIEW__||null;
if(preview){preview.image=new Image();preview.image.src=preview.qr}
let offsetY=0;
const params=new URLSearchParams(location.search);
const guest=params.get('guest')==='1';
let reset=null,game=null,audioOn=false,music=null,unlocked=false,latest=null;
const src=n=>images[n]||'assets/'+n;
const make=n=>{const a=new Audio(src(n+'.mp3'));a.preload='auto';return a};
const sounds={};
function play(a){try{let p=a.play();if(p)p.catch(()=>{})}catch(_){}}
function musicUpdate(){
 if(!audioOn||document.hidden){if(music)music.pause();return}
 if(!unlocked)return;
 if(!music){music=make('tide');music.loop=true;music.volume=.35}
 if(music.paused)play(music);
}
const kit={canvas,wx:false,preview,
 surface(){return document.createElement('canvas')},
 size(){
  const desktop=!navigator.maxTouchPoints&&!window.matchMedia('(pointer: coarse)').matches;
  const fit=desktop&&innerHeight>innerWidth*.94;
  const height=fit?Math.round(innerWidth*.72):innerHeight;
  offsetY=fit?Math.floor((innerHeight-height)/2):0;
  canvas.style.top=offsetY+'px';canvas.style.height=height+'px';
  document.body.classList.toggle('narrow',fit);
  return {w:innerWidth,h:height,pixel:Math.min(2.7,devicePixelRatio||1),gap:0}
 },
 image(filename,cb){const a=new Image();a.onload=()=>cb(a);a.onerror=()=>cb(null);a.src=src(filename)},
 load(key){const storage=guest||key==='np.room.v2'?sessionStorage:localStorage;const v=storage.getItem(key);return v&&JSON.parse(v)},
 save(key,obj){const storage=guest||key==='np.room.v2'?sessionStorage:localStorage;if(obj==null)storage.removeItem(key);else storage.setItem(key,JSON.stringify(obj))},
 raf:fn=>requestAnimationFrame(fn),
 sound(yes){audioOn=yes;musicUpdate()},
 sfx(name){if(audioOn&&unlocked){const a=sounds[name]||(sounds[name]=make(name));a.volume=name==='tap'?.32:.57;try{a.currentTime=0}catch(_){}play(a)}},
 endpoint:!preview&&/^https?:$/.test(location.protocol)?location.origin.replace(/^http/,'ws')+'/match':'',
 join:preview?'':params.get('join')||'',
 socket(url,events){
  let ws=new WebSocket(url);
  ws.onopen=events.open;ws.onclose=events.close;ws.onerror=()=>{};
  ws.onmessage=e=>{try{let m=JSON.parse(e.data);if(m.type==='heartbeat'&&ws.readyState===1)ws.send('{"type":"ping"}');else events.message(m)}catch(e){console.warn('同步消息无效',e)}};
  return {send:x=>{if(ws.readyState===1)ws.send(JSON.stringify(x))},close:()=>ws.close()}
 },
 link(code){return location.origin+location.pathname+'?join='+code},
 copy(s,done){
  const fallback=()=>{let el=document.createElement('textarea');el.style.cssText='position:fixed;left:0;top:0;opacity:0;';el.value=s;document.body.appendChild(el);el.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}el.remove();done(ok)};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(s).then(()=>done(true),fallback);else fallback()
 },
 async getShare(code,cb){
  if(location.protocol==='file:')return;
  try{let r=await fetch('/invite/'+code);if(!r.ok)return;let {link,qr,lan}=await r.json();let a=new Image();a.onload=()=>cb({img:a,link,lan});a.src=qr}catch(_){}
 },
 newtab(code){window.open(kit.link(code)+'&guest=1','_blank','noopener')},
 showLayout(zones,view){
  const box=document.getElementById('nav');let key=view+'|'+game.layout.w+'x'+game.layout.h+'+'+offsetY+'|'+zones.map(z=>z.id+z.label).join('|');
  const update=key===latest;
  if(update&&!(game.cam&&view==='battle/'))return;
  latest=key;if(!update)box.replaceChildren();
  let j=0;
  for(const z of zones){
   const el=update?box.children[j++]:document.createElement('button');
   const ux=(z.x+z.w*.5)*game.scalex,uy=(z.y+z.h*.5)*game.scalex;
   const px=''+Math.round(game.rot?innerWidth-uy:ux),py=''+Math.round((game.rot?ux:uy)+offsetY);
   if(el.dataset.x!==px)el.dataset.x=px;
   if(el.dataset.y!==py)el.dataset.y=py;
   if(update)continue;
   el.type='button';el.dataset.action=z.id;el.textContent=z.label;
   el.addEventListener('click',()=>{unlock();game.byId(z.id)});
   el.addEventListener('focus',()=>game.focus(z.id));
   el.addEventListener('blur',()=>game.focus(null));
   box.appendChild(el);
  }
 },
 bind(a){
  game=a;const coords=(e)=>[e.clientX,e.clientY-offsetY];
  document.body.style.setProperty('--harbor','url("'+src('hero.jpg')+'")');
  const full=document.createElement('button');full.id='wide';full.textContent='全屏游戏';
  full.onclick=()=>{if(document.fullscreenElement){document.exitFullscreen().catch(()=>{})}else document.documentElement.requestFullscreen?.().catch(()=>{})};
  if(document.documentElement.requestFullscreen)document.body.appendChild(full);
  document.addEventListener('fullscreenchange',()=>{full.textContent=document.fullscreenElement?'退出全屏':'全屏游戏'});
  const contacts=new Map();let pinching=false;
  const pinch=()=>{
   const [[x,y],[r,s]]=Array.from(contacts.values());
   lens.pinch(a,'move',(x+r)/2,(y+s)/2,Math.hypot(x-r,y-s))
  };
  canvas.addEventListener('pointerdown',e=>{
   e.preventDefault();unlock();canvas.setPointerCapture(e.pointerId);contacts.set(e.pointerId,coords(e));
   if(contacts.size>1){pinching=true;a.pointer('cancel',0,0);pinch()}
   else if(e.isPrimary)a.pointer('down',...coords(e))
  });
  canvas.addEventListener('pointermove',e=>{
   if(contacts.has(e.pointerId))contacts.set(e.pointerId,coords(e));
   if(pinching){if(contacts.size>1)pinch();return}
   if(!e.isPrimary)return;a.pointer('move',...coords(e));
   canvas.style.cursor=a.dragSea?.drag?'grabbing':a.hover?'pointer':lens.active(a)?'grab':'default'
  });
  function end(e){
   contacts.delete(e.pointerId);
   if(pinching){if(!contacts.size){pinching=false;lens.pinch(a,'end')}return}
   if(e.isPrimary)a.pointer(e.type==='pointerup'?'up':'cancel',...coords(e))
  }
  canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
  canvas.addEventListener('wheel',e=>{
   if(!lens.active(a))return;
   e.preventDefault();const [x,y]=a.coords(...coords(e));
   lens.zoom(a,a.lens.zoom*Math.exp(-e.deltaY*(e.deltaMode===0?.0022:.047)),x,y)
  },{passive:false});
  canvas.addEventListener('pointerleave',()=>{a.hover=null});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('resize',()=>{clearTimeout(reset);reset=setTimeout(()=>{a.resize();a.paint()},0)});
  window.addEventListener('keydown',e=>{if(e.ctrlKey||e.altKey||e.metaKey)return;unlock();if(a.key(e.key))e.preventDefault()});
  document.addEventListener('visibilitychange',()=>{musicUpdate();a.visible(!document.hidden)});
  window.addEventListener('pagehide',()=>a.visible(false));
  window.addEventListener('pageshow',()=>a.visible(!document.hidden));
  window.addEventListener('beforeunload',()=>a.backup());
  document.querySelector('#loading').remove();
 }
};
function unlock(){if(!unlocked){unlocked=true;musicUpdate()}}
start(kit);
