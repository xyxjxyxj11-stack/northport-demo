'use strict';
const {VERSION}=require('./sim'),B=require('./bank');
// Saves are compatible across versions. Match controls and frame visibility
// must agree between all players and the host.
const MATCH_VERSION=VERSION+'.fleet1';
// A socket maps to one seat. On reconnect only non-sensitive server-issued
// resume credentials are sent, never a client-supplied game state.
class Link{
 constructor(app){this.a=app;this.serial=0;this.next=0;this.seq=0;this.received=0;this.closed=true;this.pending=null}
 start(action,code){
  const a=this.a;this.stop(false);a.pending=a.kit.peer?'正在配对…':'正在连接港务局…';a.down=null;
  this.closed=false;this.lag=null;this.downAt=0;this.action=action;this.code=code;this.seq=0;this.tries=0;
  this.connect()
 }
 connect(){
  if(this.closed||this.a.hidden)return;
  const a=this.a,ticket=++this.serial;
  this.next=0;this.received=Date.now();this.ping=0;this.connected=false;
  const lost=()=>{
   if(this.closed||this.serial!==ticket)return;
   this.serial++;this.connected=false;
   if(this.socket){try{this.socket.close()}catch(_){}this.socket=null}
   if(a.learn.session){this.downAt=this.downAt||Date.now();a.down=null;this.action='resume';this.code=a.learn.session.room;a.offline=true;this.next=Date.now()+Math.min(3200,500+this.tries*250);this.tries++}
   else{this.stop(false);a.pending='';a.toast('连接失败，请确认房间服务在线')}
  };
  this.lost=lost;
  try{
   this.socket=a.kit.socket(a.kit.endpoint,{
    open:()=>{
     if(this.serial!==ticket)return;
     this.connected=true;this.ping=0;
     const saved=a.learn.session;
     this.send({type:'hello',v:MATCH_VERSION,bank:B.REV,quick:a.pref.quick,size:a.roomSize===3?3:2,action:this.action,room:this.code,key:this.action==='resume'&&saved?saved.key:'',units:a.pref.units});
    },
    progress:msg=>{if(this.serial===ticket&&a.pending&&!this.connected){a.pending=msg;this.received=Date.now()}},
    close:lost,
    message:m=>{
     if(this.serial!==ticket)return;
     this.received=Date.now();
     if(m.type==='pong'&&!a.kit.peer&&this.ping){
      const sample=Math.max(0,Date.now()-this.ping);
      this.lag=Math.round(this.lag===null?sample:this.lag*.6+sample*.4)
     }
     if(m.type==='seat'){
      // A resumed seat has no game state yet. Lock input and seed effects
      // from its first frame, even when no render ran during the outage.
      a.pending='';a.offline=!!m.started;a.waitSeaFrame=!!m.started;
      a.side=m.p;a.room=m.room;a.shareData=null;a.roomSize=m.wait?.seats?.length||2;
      // Unlike a classroom server, a browser host ceases to exist on reload.
      a.learn.remote(a.kit.peer&&m.p===0?null:{room:m.room,key:m.key,at:Date.now()});
      this.tries=0;this.downAt=0;this.lag=null;this.seq=m.seq||0;this.pending=null;a.pendingAnswer=false;a.pendingWave=0;a.pendingCannon=0;
      if(!m.started){
       a.view='room';a.overlay='';a.wait=m.wait;
       if(a.kit.getShare)a.kit.getShare(m.room,d=>{if(a.room===m.room)a.shareData=d});
      }
     }else if(m.type==='wait'){a.wait=m.wait}
     else if(m.type==='frame'){
      a.offline=false;
      this.seq=Math.max(this.seq,m.ack);if(this.pending&&this.pending<=m.ack){this.pending=null;a.pendingAnswer=false}
      a.remoteFrame(m);
     }
     else if(m.type==='denied'){
      if(m.fatal){
       // An interrupted signaling attempt says nothing about seat ownership.
       // Keep the credential for a manual retry if automatic recovery fails.
       if(m.retryable&&this.action==='resume'&&a.learn.session&&this.tries<2){lost();return}
       this.stop(false);
       if(!(m.retryable&&this.action==='resume'))a.learn.remote(null);
       a.room='';a.pending='';a.offline=false;
       a.overlay='';a.view='home';a.netPlay=false;a.sim=null;
      }
      // A delayed denial for one action must not release a later request.
      if(m.seq==null||m.seq===this.pending){this.pending=null;a.pendingAnswer=false}
      for(const [k,order] of Object.entries(a.orders||{}))if(order.seq===m.seq)delete a.orders[k];
      if(m.seq==null||m.seq===a.pendingWave)a.pendingWave=0;
      if(m.seq==null||m.seq===a.pendingCannon)a.pendingCannon=0;
      a.toast(m.msg||'未能执行指令')
     }
    }
   },{action:this.action,room:this.code})
  }catch(_){lost()}
 }
 send(m){if(this.connected&&this.socket){try{this.socket.send(m);return true}catch(e){this.lost()}}return false}
 cmd(cmd){
  if(cmd.kind==='wave')cmd=this.a.sim?.players?.length===3?{kind:'wave',to:cmd.to}:{kind:'wave'};
  if(cmd.kind==='cannon')cmd={kind:'cannon',x:cmd.x,y:cmd.y};
  const seq=++this.seq,ok=this.send({type:'cmd',seq,cmd});
  if(ok&&cmd.kind==='answer')this.pending=seq;
  return ok
 }
 tick(now){
  if(this.closed||this.a.hidden)return;
  if(this.next){if(now>=this.next)this.connect();return}
  if(this.a.kit.peer&&!this.connected){if(now-this.received>30000)this.lost();return}
  if(now-this.received>(this.a.kit.peer?17500:6500)){this.lost();return}
  if(this.connected&&now-this.ping>1400){this.send({type:'ping'});this.ping=now}
 }
 hide(){if(!this.closed&&this.lost)this.lost()}
 show(){if(!this.closed&&!this.connected){this.next=1;this.tick(Date.now())}}
 stop(sendLeave=true){
  if(sendLeave)this.send({type:'leave'});
  this.serial++;this.connected=false;this.closed=true;this.next=0;this.pending=null;
  if(this.socket){try{this.socket.close()}catch(_){}this.socket=null}
  this.a.pendingAnswer=false;this.a.pendingWave=0;this.a.pendingCannon=0;this.a.offline=false;this.a.pending='';
  if(sendLeave){this.a.learn.remote(null);this.a.room=''}
 }
}
module.exports={Link,MATCH_VERSION};
