'use strict';
const {start}=require('./client');
const {wechat,invitation,consume}=require('./room-link.cjs');
const {audioKit}=require('./sea-audio');
const lens=require('./lens');
const canvas=document.querySelector('canvas');
const images=globalThis.__NORTHPORT||{};
const preview=globalThis.__NORTHPORT_PREVIEW__||null;
if(preview){preview.image=new Image();preview.image.src=preview.qr}
let offsetY=0;
const params=new URLSearchParams(location.search);
const guest=params.get('guest')==='1';
const http=/^https?:$/.test(location.protocol),peer=!!preview&&http;
const sharedRoom=peer?invitation():'';
if(peer)consume();
const players=Number(params.get('players'));
const localBase=http?new URL('./',location.href).href:'';
let wire,roomCard;
let reset=null,game=null,latest=null,wasShaking=false;
const src=n=>images[n]||'assets/'+n;
const audio=audioKit(()=>{
 const Context=window.AudioContext||window.webkitAudioContext;
 return Context&&new Context()
},name=>{
 const a=new Audio(src(name+'.mp3'));
 a.preload='auto';a.loop=name==='tide';a.volume=a.loop?.35:name==='tap'?.32:.57;
 return a
},()=>document.hidden);
function unlock(){audio.unlock(game?.view==='battle')}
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
 ...audio,
 classroom:http&&!peer,peer,mini:peer&&wechat(),players:players===2||players===3?players:0,
 endpoint:peer?'direct':http?localBase.replace(/^http/,'ws')+'match':'',
 join:http?sharedRoom||params.get('join')||'':'',
 retryPair(){wire?.retry?.()},
 socket(url,events,options){
  if(peer)return wire=require('./peer-room').connectRoom(events,options);
  const ws=new WebSocket(url),decode=require('./lan-frame').decoder();
  ws.onopen=events.open;ws.onclose=events.close;ws.onerror=()=>{};
  ws.onmessage=e=>{try{let m=JSON.parse(e.data);if(m.type==='heartbeat'&&ws.readyState===1)ws.send('{"type":"ping"}');else events.message(decode(m))}catch(e){console.warn('重新同步海图',e);ws.close()}};
  return {send:x=>{if(ws.readyState!==1)throw Error('已离线');ws.send(JSON.stringify(x.type==='hello'?{...x,delta:1}:x))},close:()=>ws.close()}
 },
 link(code){return location.origin+location.pathname+'?join='+code},
 copy(s,done){
  const fallback=()=>{let el=document.createElement('textarea');el.style.cssText='position:fixed;left:0;top:0;opacity:0;';el.value=s;document.body.appendChild(el);el.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}el.remove();done(ok)};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(s).then(()=>done(true),fallback);else fallback()
 },
 enlarge(code,info){
  if(roomCard||!info.lan)return;
  const src=info.img.src||info.img.toDataURL?.();if(!src)return;
  const card=roomCard=document.createElement('dialog');
  card.id='north-invite';card.setAttribute('aria-label','北港纪元邀请');
  card.style.cssText='box-sizing:border-box;touch-action:auto;text-align:center;margin:auto;padding:clamp(12px,3vh,24px);border-radius:21px;border:2px solid #d9b16b;max-width:94vw;max-height:96vh;max-height:96dvh;background:#0b2c48;color:#fff1bf;font:600 17px/1.5 system-ui';
  const image=new Image(),back=document.createElement('button');
  image.src=src;
  image.alt='加入房间二维码';
  image.style.cssText='display:block;position:static;margin:8px auto;width:min(78vw,54vh,380px);background:white;border-radius:10px;border:8px solid white';
  back.textContent='返回房间';
  back.style.cssText='display:block;position:static;background:#ffcc77;color:#14334a;border:0;width:100%;min-height:44px;touch-action:auto;font:inherit;border-radius:11px;cursor:pointer';
  const backdrop=document.createElement('style');
  backdrop.textContent='#north-invite::backdrop{background:#06182c}';
  card.append(backdrop,'北港纪元 · '+code,image,back);
  document.body.append(card);
  back.onclick=()=>card.close();card.onkeydown=e=>e.stopPropagation();
  card.onclose=()=>{card.remove();if(roomCard===card)roomCard=null};
  card.showModal()
 },
 async getShare(code,cb){
  if(location.protocol==='file:')return;
  if(peer){
   const img=document.createElement('canvas'),link=kit.link(code);
   const connection=wire;
   const info={link,img,peer:true,get local(){return !connection?.online},get lan(){return !!img.width&&!this.local}};
   try{
    await require('qrcode').toCanvas(img,link,{margin:4,width:504,errorCorrectionLevel:'M',color:{dark:'#08263b',light:'#FFFFFF'}})
   }catch{img.width=0}
   if(connection===wire)cb(info);
   return
  }
  try{let r=await fetch('./invite/'+code);if(!r.ok)return;let {link,qr,lan}=await r.json();let a=new Image();a.onload=()=>cb({img:a,link,lan});a.src=qr}catch(_){}
 },
 newtab(code){window.open(kit.link(code)+'&guest=1','_blank','noopener')},
 showLayout(zones,view){
  if(roomCard?.open&&(game.view!=='room'||game.offline||game.wait?.seats?.every(Boolean)))roomCard.close();
  const box=document.getElementById('nav');let key=view+'|'+game.layout.w+'x'+game.layout.h+'+'+offsetY+'|'+zones.map(z=>z.id+z.label).join('|');
  const update=key===latest;
  const shaking=!!game.waveTransform;
  if(update&&!shaking&&!wasShaking&&!(game.cam&&view==='battle/'))return;
  wasShaking=shaking;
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
   if(e.isPrimary&&e.type==='pointerup')unlock();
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
  window.addEventListener('paste',e=>{
   if(a.view!=='join'||a.overlay||a.pending||a.offline)return;
   const raw=(e.clipboardData?.getData('text/plain')||'').trim().normalize('NFKC');
   const value=raw.startsWith(kit.link(''))?raw.slice(kit.link('').length).split('&')[0]:raw.replace(/[\s-]/g,'');
   if(/^\d{6}$/.test(value)){a.pin=value;a.dirty=true;e.preventDefault()}
   else a.toast('请粘贴六位数字或本游戏邀请链接')
  });
  if(!peer){
   window.addEventListener('offline',()=>{if(a.learn.session&&!a.net.closed)a.net.hide()});
   window.addEventListener('online',()=>a.net.show())
  }
  window.addEventListener('keydown',e=>{if(e.ctrlKey||e.altKey||e.metaKey)return;unlock();if(a.key(e.key))e.preventDefault()});
  // requestAnimationFrame stops in background tabs. A short trip to a chat
  // app to share the invite should not consume the guest's protection time.
  let keepAlive;
  document.addEventListener('visibilitychange',()=>{
   a.visible(!document.hidden);
   clearInterval(keepAlive);
   if(document.hidden&&!a.net.closed)keepAlive=setInterval(()=>{
    if(a.net.closed||!document.hidden){clearInterval(keepAlive);return}
    if(a.net.connected)a.net.send({type:'ping'})
   },2500)
  });
  window.addEventListener('pagehide',()=>a.visible(false));
  window.addEventListener('pageshow',()=>a.visible(!document.hidden));
  window.addEventListener('beforeunload',event=>{
   a.backup();
   if(peer&&a.room&&a.side===0&&!a.net.closed&&(!a.sim||!a.sim.end)&&a.wait.seats.some((active,i)=>i>0&&active)){
    event.preventDefault();event.returnValue=''
   }
  });
  document.querySelector('#loading').remove();
 }
};
start(kit);
