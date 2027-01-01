'use strict';
const {Paint}=require('./paint');
const B=require('./bank'),M=require('./sim');
const {Learner}=require('./learner'),{Link}=require('./net');
const {render}=require('./screens');
const lens=require('./lens');
const W=require('./wave'),waveView=require('./wave-view');
const cannon=require('./cannon'),cannonFx=require('./cannon-fx');
const {syncAudio}=require('./sea-audio');
function seed(){return (Math.random()*0xffffffff)>>>0}
class Client{
 constructor(kit,images){
  this.kit=kit;this.ui=new Paint(kit.canvas.getContext('2d'),images);this.learn=new Learner(kit);this.pref=this.learn.pref;
  this.view='home';this.overlay='';this.side=0;this.sim=null;this.note=null;this.down=null;this.hover=null;
  this.hidden=false;this.last=Date.now();this.time=0;this.phase=0;this.acc=0;this.speed=1;this.tempo=[1,2,4,8];this.prevSave=0;
  this.net=new Link(this);this.netPlay=false;this.room='';this.pending='';this.offline=false;this.status=null;
  this.selected=-1;this.mode='ai';this.roomSize=Number(kit.players)===3?3:2;this.wait={ready:[false,false],seats:[false,false]};this.pin='';this.answers=[];this.routeHints=[];
  this.question=null;this.help=0;this.page=0;this.roundId='';this.latest=0;
  if(this.learn.saved&&this.learn.saved.sim?.v!==M.VERSION)this.learn.local(null);
  if(this.learn.session&&Date.now()-this.learn.session.at>3600*1000)this.learn.remote(null);
  this.lens=lens.lens();this.resize();kit.bind(this);kit.sound(this.pref.sound);this.invite(kit.join);
  if(!kit.join&&kit.classroom&&this.learn.session){
   this.requested='friends';this.pop('ongoing')
  }else if(!kit.join&&kit.players&&kit.endpoint)this.prepare('friends');
  this.frame=()=>{this.run(Date.now());this.kit.raf(this.frame)};
  this.frame();
 }
 resize(){
  const s=this.kit.size();this.layout=s;this.rot=s.h>s.w;this.w0=this.rot?s.h:s.w;this.h0=this.rot?s.w:s.h;
  const ratio=this.w0/this.h0;this.W=M.clamp(ratio*640,944,Math.max(1380,ratio*590));this.H=this.W/ratio;
  this.scalex=this.w0/this.W;
  const p=Math.min(s.pixel,2400/this.w0,1500/this.h0);
  const c=this.kit.canvas;c.width=Math.round(s.w*p);c.height=Math.round(s.h*p);
  this.ratio=p*this.scalex;this.safe=Math.max(0,(s.gap||0)/this.scalex);
  this.extra=this.kit.wx?Math.min(162,104/this.scalex):0;
  this.top=(s.top||0)/this.scalex;this.bottom=(s.bottom||0)/this.scalex;
  this.dirty=true;
 }
 paint(){
  const u=this.ui,c=u.c,r=this.ratio;
  if(this.rot)c.setTransform(0,r,-r,0,this.kit.canvas.width,0);else c.setTransform(r,0,0,r,0,0);
  const zones=u.zones,dx=this.waveTransform?.tx||0,dy=this.waveTransform?.ty||0;
  u.start(this.W,this.H,this.time,this.hover,this.down?.id);
  waveView.begin(this);
  if(this.waveTransform||dx||dy)waveView.track(this,zones,dx,dy);
  render(this);
  if(this.view==='battle')cannonFx.alert(this);
  waveView.finish(this);
  if(this.focused){const z=u.zones.find(i=>i.id===this.focused);if(z)u.round(z.x,z.y,z.w,z.h,7,null,'#fff3bc',3)}
  if(this.kit.showLayout)this.kit.showLayout(u.zones,this.view+'/'+this.overlay)
 }
 coords(x,y){return this.rot?[y/this.scalex,(this.layout.w-x)/this.scalex]:[x/this.scalex,y/this.scalex]}
 pointer(kind,cx,cy){
  const [x,y]=this.coords(cx,cy);const z=this.ui.pick(x,y);this.dirty=true;
  this.cursorX=x;this.cursorY=y;
  if(lens.gesture(this,kind,x,y,z))return;
  if(kind==='down'){this.down=z;this.pointerStart={x,y,overlay:this.overlay,wave:!!this.waveTransform};this.focused=null;return}
  if(kind==='move'){this.hover=z?.id||null;return}
  const prior=this.down;this.down=null;this.hover=null;
  if(kind!=='up'||!prior||!z)return;
  const start=this.pointerStart;
  // During a swell, a stationary finger can release over a different target.
  // Keep normal drag cancellation and never carry touches into another panel.
  const swept=start&&(this.waveTransform||start.wave)&&this.view==='battle'&&start.overlay===this.overlay&&
   Math.hypot(x-start.x,y-start.y)<12&&(!this.overlay||this.overlay==='quiz');
  if(prior.id===z.id||(swept&&z.id!=='cannonFire'))this.activate(z);
 }
 activate(z){if(!z)return;this.note=null;this.kit.sfx('tap');z.fn();this.paint()}
 byId(id){this.activate(this.ui.zones.find(z=>z.id===id))}
 focus(id){this.focused=id;this.dirty=true}
 key(k){
  if(this.pending||this.offline||this.status?.paused&&this.view==='battle')return false;
  if(this.view==='battle'&&this.sim?.players[this.side]?.out)return false;
  if(k==='Escape'){
   if(this.overlay){if(this.overlay==='offline')return false;this.close()}
   else if(this.aim)this.cancelAim();
   else if(this.view==='battle')this.pop('pause');
   else if(this.view==='prepare')this.leaveSettings();
   else if(this.view==='journal'||this.view==='join')this.home();
   this.dirty=true;return true
  }
  if(this.view==='join'&&!this.overlay){
   if(/^[0-9]$/.test(k)){this.byId('digit'+k);return true}
   if(k==='Backspace'){this.byId('erase');return true}
   if(k==='Enter'){this.byId('joinRoom');return true}
  }
  if(this.overlay==='quiz'&&k.toLowerCase()==='w'&&this.question?.result?.ok){this.byId('wave');return true}
  if(this.overlay==='quiz'&&/^[a-dA-D]$/.test(k)){this.byId('option'+(k.toUpperCase().charCodeAt(0)-65));return true}
  if(this.view==='battle'&&!this.overlay){
   if(this.aim){
    if(k==='Enter'&&cannon.validAim(this.aim.x,this.aim.y))this.byId('cannonFire');
    else if(k===' ')this.cancelAim();
    return true
   }
   if(this.cam&&(k==='0'||k==='Home')){lens.reset(this);return true}
   if(this.cam&&['+','=','-'].includes(k)){lens.zoom(this,this.lens.zoom*(k==='-'?.759:1.32));return true}
   if(this.cam&&['ArrowLeft','ArrowRight'].includes(k)){this.lens.yaw+=k==='ArrowLeft'?.195:-.195;this.dirty=true;return true}
   if(/^[1-4]$/.test(k)){this.byId('ship'+(Number(k)-1));return true}
   const action=({' ':'pause',q:'challenge',b:'build',r:'tech',f:'boost',w:'wave',c:'cannon',s:'speed'})[k.toLowerCase()];
   if(action){this.byId(action);return true}
  }return false
 }
 visible(state){
  this.hidden=!state;syncAudio(this);
  if(!state){if(this.sim){waveView.seed(this);cannonFx.seed(this)}this.backup();if(this.kit.wx)this.net.hide();return}
  this.last=Date.now();this.net.received=this.last;this.net.show();this.learn.sync();this.resize()
 }
 backup(){
  if(this.sim&&!this.netPlay&&!this.sim.end&&this.view==='battle'){
   return this.learn.local({sim:this.sim,ids:this.ids,units:this.units,answers:this.answers,roundId:this.roundId,speed:this.speed})
  }
 }
 paused(){return this.view==='battle'&&(this.netPlay?this.offline||this.status?.paused:['pause','help','quit','reset'].includes(this.overlay))}
 run(now){
  if(this.hidden)return;
  const elapsed=Math.min(.45,Math.max(0,(now-this.last)/1000));this.last=now;this.time+=elapsed;
  this.net.tick(now);
  if(this.sim&&!this.netPlay&&this.view==='battle'&&!this.paused()){
   this.acc+=elapsed*this.speed;
   while(this.acc+1e-8>=M.STEP&&!this.sim.end){M.step(this.sim,this.speed);this.acc-=M.STEP}
   this.checkEvents();
   if(this.sim.end)this.finish();
   else if(now-this.prevSave>2600){this.backup();this.prevSave=now}
  }
  syncAudio(this);
  if(this.dirty||!this.paintAt||now-this.paintAt>=((this.view==='battle'&&!this.paused())?30:48)){
   this.paintAt=now;this.paint();this.dirty=false
  }
 }
 toggleMotion(){
  if(waveView.systemReduced()){this.toast('系统已开启减弱动态效果');return}
  this.pref.reducedMotion=!this.pref.reducedMotion;this.learn.profile();this.dirty=true
 }
 toggleSound(){this.pref.sound=!this.pref.sound;this.kit.sound(this.pref.sound);syncAudio(this);this.learn.profile()}
 invite(code){
  if(this.view!=='home'||!/^\d{6}$/.test(code||''))return;
  if(this.learn.session?.room===code){
   this.requested='friends';this.pop('ongoing');return
  }
  this.pin=code;this.mode='join';this.view='prepare';this.overlay='';
 }
 toast(msg,type='normal',seconds=2.7){this.note={msg,type,until:this.time+seconds};this.dirty=true}
 home(){
  this.net.stop(true);this.netPlay=false;this.status=null;this.sim=null;this.aim=this.aimView=this.cannonScene=null;this.view='home';this.overlay='';this.question=null;this.pending='';this.note=null;this.speed=1;syncAudio(this);
 }
 pop(name){if(name==='pause')this.backup();if(name==='help')this.helpBack=this.overlay==='pause';this.overlay=name;this.note=null;this.down=null;this.dirty=true;if(name==='help')this.help=0;syncAudio(this)}
 close(){
  if(this.overlay==='waveTarget'){this.pop(this.waveBack||'');return}
  if(this.overlay==='quit'||this.overlay==='help'&&this.view==='battle'&&this.helpBack){this.pop('pause');return}
  if(this.overlay==='quiz'&&this.question?.practice&&this.question?.back){this.pop(this.question.back);return}
  this.pop('')
 }
 prepare(mode){
  if(this.learn.session&&mode!=='restore'){this.requested=mode;this.pop('ongoing');return}
  if(mode==='play'){this.pop('');this.play();return}
  if(mode==='friends'&&!this.kit.endpoint){this.pop('noServer');return}
  if(mode==='friends'){this.mode=mode;this.pop('friends');return}
  if(mode==='ai'&&this.learn.saved){this.mode='ai';this.pop('resume');return}
  this.mode=mode;this.view='prepare';this.overlay='';this.pin='';
 }
 play(){
  if(this.learn.session){this.requested='play';this.pop('ongoing');return}
  if(this.learn.saved){this.startAI(true);return}
  this.mode='ai';this.startAI()
 }
 leaveSettings(){
  if(this.mode==='room'&&this.room){this.mode='friends';this.view='room';return}
  this.home()
 }
 config(){this.overlay='';this.mode='ai';this.view='prepare';this.pin=''}
 toggleUnit(id){
  const set=this.pref.units;
  if(id==='all'){this.pref.units=B.ALL.slice()}
  else if(typeof id==='string'){
   this.pref.units=B.subjects[this.subject??B.UNITS[set[0]].subject].filter(u=>id==='scope'||u.stage===id).map(u=>u.id)
  }
  else if(set.length===B.ALL.length)this.pref.units=[id];
  else if(set.includes(id)){
   if(set.length===1){this.toast('至少保留一个单元');return}
   this.pref.units=set.filter(u=>u!==id)
  }else set.push(id);
  this.learn.profile()
 }
 begin(){
  if(this.mode==='ai'){if(this.learn.saved){this.pop('resume');return}this.startAI();return}
  if(!this.kit.endpoint){this.pop('noServer');return}
  if(this.mode==='join')this.net.start('join',this.pin);else this.net.start('host','')
 }
 setup(){
  this.lens=lens.lens();this.map=null;this.cam=null;this.dragSea=null;this.pinch=null;
  this.selected=-1;this.overlay='';this.view='battle';this.note=null;
  this.acc=0;this.last=Date.now();this.question=null;this.page=0;this.latest=this.sim.serial;this.finished=false;this.pendingAnswer=false;
  this.replay=[];this.indicators=[];this.dirty=true;this.snapOld=null;this.snapAt=Date.now();
  this.aim=this.aimView=null;this.pendingCannon=0;this.pendingWave=0;this.waitSeaFrame=false;this.orders={};
  waveView.seed(this);cannonFx.seed(this);
  syncAudio(this,true);
  if(!this.sim.tick&&!this.sim.players[this.side].moves&&!this.sim.players.some(p=>p.waveId))this.kit.sfx('sail')
 }
 startAI(resume){
  const old=resume&&this.learn.saved;
  this.netPlay=false;this.side=0;this.status=null;
  this.sim=old?old.sim:M.create(seed(),this.pref.difficulty,this.pref.quick);
  this.units=old?B.clean(old.units):this.pref.units.slice();
  const recent=this.learn.log.slice(-24).map(e=>e.id);
  this.ids=old?old.ids:B.queue(this.units,this.sim.seed,recent);
  const slot=this.sim.players[0].challenges;
  // Old 4/4 saves and retired imported questions need a fresh playable slot.
  if(old){
   this.ids.splice(slot,this.ids.length,...this.ids.slice(slot).filter(B.has));
   if(this.ids.length===slot)B.extend(this.ids,this.units,this.sim.seed,recent);
  }
  this.roundId=old?old.roundId:'ai'+Date.now().toString(36)+this.sim.seed;
  this.answers=old?old.answers.filter(r=>B.has(r.id)):[];this.speed=this.sim.quick?1:old?old.speed:this.pref.tempo||1;
  this.setup();this.backup();
 }
 remoteFrame(m){
  if(!this.room||this.view==='result')return;
  const fresh=this.view!=='battle'||this.roundId!==m.id;
  const prev=this.sim,oldAnswers=this.answers.length;
  this.sim=m.state;this.netPlay=true;this.status=m.net;this.ids=m.ids;this.units=m.units;this.roundId=m.id;this.speed=1;
  const resume=this.waitSeaFrame;
  this.waitSeaFrame=false;
  if(this.pendingWave&&m.ack>=this.pendingWave)this.pendingWave=0;
  for(const [k,order] of Object.entries(this.orders||{}))if(resume||order.seq<=m.ack)delete this.orders[k];
  if(this.pendingCannon&&m.ack>=this.pendingCannon)this.pendingCannon=0;
  if(fresh)this.setup();
  else{
   if(resume){waveView.seed(this);cannonFx.seed(this);this.cancelAim()}
   this.snapOld=prev;this.snapAt=Date.now();syncAudio(this,!!resume);this.checkEvents()
  }
  this.answers=m.answers;
  for(let j=fresh?0:oldAnswers;j<this.answers.length;j++){
   let answer=this.answers[j];this.addRecord(answer);
   if(this.question&&!this.question.practice&&this.question.slot===answer.slot&&this.question.q.id===answer.id)this.reveal(answer);
  }
  if(this.sim.end)this.finish();
  else if(this.sim.players[this.side].out){this.selected=-1;this.aim=null;this.overlay='';this.question=null;this.lens.follow=null}
 }
 checkEvents(){
  for(const e of this.sim.log){
   if(e.id<=this.latest)continue;this.latest=e.id;
   if(e.p!==this.side&&e.p>=0&&!['capture','phase','cash','supply'].includes(e.kind))continue;
   if(['phase','learn','built','supply','cash','capture'].includes(e.kind)){
    this.indicators.push({...e,at:this.time});
    if(e.p===this.side)this.kit.sfx(e.kind==='cash'||e.kind==='supply'?'coin':'bell')
   }
  }
  this.indicators=this.indicators.filter(e=>this.time-e.at<3.1);
 }
 finish(){
  if(this.finished)return;
  this.aim=this.aimView=null;this.finished=true;this.view='result';this.overlay='';this.note=null;this.page=0;this.question=null;
  const victory=this.sim.end.w===this.side;
  this.pref.played++;if(victory)this.pref.wins++;this.learn.profile();
  if(this.netPlay)this.net.stop(true);else this.learn.local(null);
  syncAudio(this);this.kit.sfx(victory?'win':'bell')
 }
 cmd(m,keep=false){
  if(!this.sim||this.sim.end||this.sim.players[this.side]?.out||this.offline||this.status?.paused)return;
  if(this.netPlay){if(!this.net.cmd(m)){this.toast('正在恢复通信');return}}
  else {const msg=M.issue(this.sim,this.side,m);if(msg){this.toast(msg);return}}
  if(!keep)this.overlay='';
  if(m.kind==='move')this.selected=-1;
  if(m.kind==='build'||m.kind==='research')this.kit.sfx('bell');
  if(!this.netPlay)syncAudio(this);
  if(m.kind==='surrender'&&!this.netPlay)this.finish();
  this.dirty=true;return true
 }
 canUseCannon(){
  return this.view==='battle'&&this.sim&&!this.sim.end&&this.sim.cannonEnabled!==false&&
   !this.hidden&&!this.offline&&!this.pendingCannon&&!this.status?.paused&&!this.waitSeaFrame&&
   !this.pendingAnswer&&!this.pending&&!this.overlay
 }
 startAim(){
  if(this.aim||!this.canUseCannon())return;
  const g=this.sim,p=this.side;
  if(g.players[p].shot){this.toast('炮弹飞行中 · '+cannon.left(g,p)+' 秒后落弹');return}
  if(!cannon.stock(g,p)){this.toast('连对 10 题获得炮弹 · 预判 3 秒后的船位');return}
  // The firing solution belongs to this device until confirmed. Install a
  // wide chart for aiming, keeping the old camera for a possible cancel.
  this.aimView={};
  for(const key of ['yaw','tilt','zoom','x','z','height','follow','heading','level'])this.aimView[key]=this.lens[key];
  lens.reset(this);this.aim={};this.note=null;this.down=null;this.dragSea=this.pinch=null
 }
 cancelAim(){
  if(!this.aim)return;
  if(this.aimView)Object.assign(this.lens,this.aimView);
  this.aim=this.aimView=null;this.dirty=true;this.down=null
 }
 fireCannon(x,y){
  if(!this.aim||!this.canUseCannon()||!cannon.validAim(x,y)||x!==this.aim.x||y!==this.aim.y)return;
  const g=this.sim,p=this.side;
  if(!cannon.stock(g,p)||g.players[p].shot||!this.cmd({kind:'cannon',x,y}))return;
  this.aim=this.aimView=null;this.down=null;this.note=null;
  if(this.netPlay)this.pendingCannon=this.net.seq;
  else this.backup();
  return true
 }
 castWave(target){
  const g=this.sim,p=this.side,t=this.question;
  if(!g||this.view!=='battle'||g.end||this.aim||this.hidden||this.offline||this.pendingWave||this.status?.paused||this.pendingAnswer||this.pending)return;
  if(this.overlay&&this.overlay!=='waveTarget'&&(this.overlay!=='quiz'||!t?.result?.ok||t.result.pick<0||t.practice||t.q.advanced))return;
  if(g.waveEnabled===false){this.toast('本局未开启造浪');return}
  if(!W.charged(g,p)){this.toast('答对蓄浪 · 摇晃对方屏幕，敌舰减速 40% 持续 4 秒');return}
  if(W.wait(g,p)){this.toast('已存 1 次 · '+Math.ceil(W.wait(g,p))+' 秒后可用');return}
  if(M.trio(g)){
   const rivals=M.rivals(g,p);
   if(target==null&&rivals.length===2){this.waveBack=this.overlay;this.pop('waveTarget');return}
   if(target==null)target=rivals[0];
   if(!rivals.includes(target)){this.close();return}
   if(W.left(g,target)){this.toast('这支舰队仍在浪中');return}
  }
  if(!this.cmd(M.trio(g)?{kind:'wave',to:target}:{kind:'wave'}))return;
  this.note=null;this.down=null;
  if(this.netPlay)this.pendingWave=this.net.seq;
  else this.backup();
  return true
 }
 move(i){
  if(this.sim.players[i]?.out){this.toast('这座港口已经撤离');return}
  if(this.sim.quick&&i<this.sim.players.length&&i!==this.side){this.toast('争夺中间三座小岛就能赢');return}
  if(this.selected===-1&&i===this.side){if(this.sim.quick)this.toast('先选一艘船，再点主港让它返航');else this.pop('build');return}
  // A second tap may arrive before the remote host acknowledges the first.
  // Keep pending orders separate from the authoritative simulation.
  const pending=this.netPlay&&this.kit.peer&&this.side>0;
  const fleet=pending?{...this.sim,ships:this.sim.ships.filter(s=>s.p!==this.side||!this.orders[s.k])}:this.sim;
  const k=this.selected===-1?M.closest(fleet,this.side,i):this.selected;
  if(k<0){this.toast('暂无空闲舰队，先点下方队伍可手动改道');return}
  if(!this.cmd({kind:'move',k:pending?k:this.selected,to:i}))return;
  if(pending)this.orders[k]={to:i,seq:this.net.seq};
  if(!this.note){this.lens.lastPort=i;this.lens.lastShip=k;this.toast(M.FLEET[k]+'  →  '+M.nodes(this.sim)[i].name,'good',1.45)}
 }
 select(k){
  const s=this.sim.ships.find(t=>t.k===k&&t.p===this.side);
  if(!s||s.back>0){this.toast('舰队正在整备');return}
  if(this.lens.follow!=null&&this.lens.follow!==k){this.lens.follow=k;this.lens.heading=null}
  this.selected=this.selected===k?-1:k;
 }
 cycle(){this.speed=this.tempo[(this.tempo.indexOf(this.speed)+1)%this.tempo.length];this.pref.tempo=this.speed;this.learn.profile();this.toast('人机速度 ×'+this.speed,'normal',1.25)}
 ask(){
  const p=this.sim.players[this.side];
  if(p.quizWait>0){this.toast('答题冷却 '+Math.ceil(p.quizWait)+' 秒 · 仍可指挥舰队');return}
  if(p.challenges>=this.ids.length)return;
  const id=this.ids[p.challenges];
  if(this.question?.slot!==p.challenges||this.question?.q.id!==id||this.question?.result||this.question?.practice)this.question={q:B.get(id),translation:false,slot:p.challenges,practice:false,result:null};
  this.pop('quiz')
 }
 drill(advanced=false,id=null,back='',scope=null){
  const units=scope||(this.view==='result'?this.units:this.pref.units);
  if(id==null){
   const last=this.learn.log.slice(-24).map(e=>e.id);
   if(advanced&&this.view==='result'&&this.answers.length){
    const recent=this.answers.filter(q=>q.pick!==-1&&!q.ok)[0]||this.answers[0];
    id=B.draw([B.unitOf(recent.id)],seed(),true,last);
   }else id=B.draw(units,seed(),advanced,last);
  }
  this.question={q:B.get(id),translation:false,practice:true,result:null,back,scope};this.pop('quiz')
 }
 addRecord(r){if(r.pick>=0)this.learn.record(this.roundId+'-'+this.side+'-'+r.slot,r.id,r.pick,'match')}
 reveal(answer){
  this.pendingAnswer=false;
  if(this.question){this.question.result=answer;
   if(answer.pick===-1){this.pop('');this.toast('已跳过 · 正常进度不变');return}
   this.kit.sfx(answer.ok?'coin':'no');
   if(!this.question.practice&&this.overlay!=='quiz')this.toast(answer.ok?answer.reward:'答题结果已保存');
  }
 }
 answer(pick){
  const t=this.question;if(!t||t.result||this.pendingAnswer)return;
  const id=t.q.id,ok=B.validAnswer(id,pick);
  if(t.practice){
   if(pick>=0)this.learn.record(this.learn.localKey+Date.now().toString(36)+seed().toString(36),id,pick,t.q.advanced?'advanced':'drill');
   this.reveal({id,pick,ok});this.page=Math.min(this.page,Math.max(0,Math.ceil(this.learn.summary.missed.length/4)-1));return
  }
  if(this.netPlay){this.pendingAnswer=this.net.cmd({kind:'answer',pick,slot:t.slot});return}
  const r=M.challenge(this.sim,this.side,t.slot,ok,pick===-1);if(!r)return;
  if(t.slot+1>=this.ids.length)B.extend(this.ids,this.units,this.sim.seed,this.learn.log.slice(-24).map(e=>e.id));
  const answer={...r,id,pick,ok};this.answers.push(answer);this.addRecord(answer);this.reveal(answer);syncAudio(this);this.backup()
 }
}
function start(kit){
 const files={hero:'hero.jpg',sea:'sea.jpg',title:'title.png',isles:'isles.png',ships:'ships.png',icons:'icons.png'};
 const keys=Object.keys(files);const assets={};let need=keys.length;
 keys.forEach(k=>kit.image(files[k],a=>{assets[k]=a;if(!--need)new Client(kit,assets)}))
}
module.exports={start,Client};
