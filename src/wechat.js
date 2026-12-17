'use strict';
// Shared HUD and game simulation, with an offscreen world canvas.
const {start}=require('./client');
const lens=require('./lens');
const ENV=require('./wx-env');
const canvas=wx.createCanvas();
let bg,enabled=false,active=true,launch=wx.getLaunchOptionsSync?wx.getLaunchOptionsSync():{};
const sounds={};
function sound(name,loop=false){
 if(!sounds[name]){
  const a=wx.createInnerAudioContext();a.src='assets/'+name+'.mp3';a.loop=loop;a.volume=loop?.32:.58;
  if(a.onError)a.onError(()=>{});sounds[name]=a;
 }return sounds[name]
}
function music(){if(active&&enabled){bg=sound('tide',true);bg.play()}else if(bg)bg.pause()}
const base=ENV.SERVER.replace(/\/$/,'');
let space='';
const kit={canvas,wx:true,
 surface(){return wx.createOffscreenCanvas?wx.createOffscreenCanvas({type:'webgl',width:512,height:288}):wx.createCanvas()},
 size(){const s=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync();const safe=s.safeArea||{};
  let margin=Math.max(safe.left||0,s.windowWidth-(safe.right||s.windowWidth));
  return {w:s.windowWidth,h:s.windowHeight,pixel:Math.min(s.pixelRatio||2,2.5),gap:margin,
   top:Math.min(28,safe.top||0),bottom:Math.min(22,s.windowHeight-(safe.bottom||s.windowHeight))}},
 image(filename,cb){let a=wx.createImage();a.onload=()=>cb(a);a.onerror=()=>cb(null);a.src='assets/'+filename},
 load(key){let v=wx.getStorageSync(space+key);return v===''?null:v},
 save(key,v){if(v==null)wx.removeStorageSync(space+key);else wx.setStorageSync(space+key,v)},
 raf(fn){requestAnimationFrame(fn)},
 sound(yes){enabled=yes;try{music()}catch(_){}},
 sfx(n){if(enabled){try{let a=sound(n);a.stop();a.play()}catch(_){}}},
 endpoint:base?base.replace(/^http/,'ws')+'/match':'',
 join:launch.query&&launch.query.join||'',
 socket(url,events){
  let s=wx.connectSocket({url,complete(){}});
  s.onOpen(events.open);s.onClose(events.close);s.onError(events.close);
  s.onMessage(evt=>{try{events.message(JSON.parse(evt.data))}catch(_){}});
  return {send:x=>s.send({data:JSON.stringify(x),fail:events.close}),close:()=>s.close({})}
 },
 share(code){wx.shareAppMessage({title:'来北港和我较量一局 · 房间 '+code,query:'join='+code})},
 copy(s,done){wx.setClipboardData({data:s,success:()=>done(true),fail:()=>done(false)})},
 bind(a){
  let pinch=false;
  const coords=t=>[t.clientX==null?t.pageX:t.clientX,t.clientY==null?t.pageY:t.clientY];
  const touch=(kind,e)=>{
   if(e.touches?.length>=2){
    const [x,y]=coords(e.touches[0]),[r,s]=coords(e.touches[1]);
    if(!pinch)a.pointer('cancel',0,0);pinch=true;
    lens.pinch(a,'move',(x+r)/2,(y+s)/2,Math.hypot(r-x,s-y));return
   }
   if(pinch){if(!e.touches?.length){pinch=false;lens.pinch(a,'end')}return}
   const t=e.changedTouches?.[0]||e.touches?.[0];if(t)a.pointer(kind,...coords(t))
  };
  wx.onTouchStart(e=>touch('down',e));wx.onTouchEnd(e=>touch('up',e));wx.onTouchMove(e=>touch('move',e));
  if(wx.onTouchCancel)wx.onTouchCancel(()=>{pinch=false;lens.pinch(a,'end');a.pointer('cancel',0,0)});
  wx.onHide(()=>{active=false;music();a.visible(false)});
  wx.onShow(o=>{active=true;music();a.visible(true);if(o.query&&o.query.join)a.invite(o.query.join)});
  if(wx.onWindowResize)wx.onWindowResize(()=>a.resize());
  if(wx.onNetworkStatusChange)wx.onNetworkStatusChange(s=>{if(s.isConnected)a.visible(true)});
  if(wx.showShareMenu)wx.showShareMenu({withShareTicket:false});
  if(wx.onShareAppMessage)wx.onShareAppMessage(()=>({title:'北港纪元 · 来一局海港策略对战',query:a.room?'join='+a.room:''}));
 }
};
function post(payload,done){
 let called=false;
 const accept=(err,out)=>{if(called)return;called=true;done(err,out)};
 try{
  wx.login({timeout:6500,fail:()=>accept(true),success:r=>{
   if(!r.code){accept(true);return}
   wx.request({url:base+'/study',method:'POST',timeout:8500,data:{...payload,code:r.code},
    success:s=>accept(s.statusCode!==200,s.data),fail:()=>accept(true)})
  }})
 }catch(_){accept(true)}
}
function boot(){
 if(!base||!ENV.CLOUD){start(kit);return}
 // Resolve the current login before accessing local data. A guest cache is
 // kept separate and never silently combined with a verified identity.
 if(wx.showLoading)wx.showLoading({title:'正在连接北港',mask:true});
 post({open:true,epoch:0,log:[],clear:false},(err,data)=>{
  if(wx.hideLoading)wx.hideLoading();
  if(!err&&data&&/^[0-9a-f]{32}$/.test(data.scope)){
   const scope=data.scope;space='player.'+scope+'.';
   const initial=data;let first=true;
   kit.sync=(payload,done)=>{
    if(first&&!payload.clear&&!payload.log.length){first=false;done(false,initial);return}
    first=false;
    post({...payload,scope},(err,s)=>done(err||s?.scope!==scope,s))
   }
  }else{
   space='visitor.';kit.guest=true
  }
  start(kit)
 })
}
boot();
