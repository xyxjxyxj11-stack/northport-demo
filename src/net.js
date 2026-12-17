'use strict';
const {VERSION}=require('./sim'),B=require('./bank');
// A socket maps to one seat. On reconnect only non-sensitive server-issued
// resume credentials are sent, never a client-supplied game state.
class Link{
 constructor(app){this.a=app;this.serial=0;this.next=0;this.seq=0;this.received=0;this.closed=true;this.pending=null}
 start(action,code){
  const a=this.a;this.stop(false);a.pending='正在连接港务局…';a.down=null;
  this.closed=false;this.action=action;this.code=code;this.seq=0;this.tries=0;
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
   if(a.learn.session){this.action='resume';this.code=a.learn.session.room;a.offline=true;this.next=Date.now()+Math.min(3200,500+this.tries*250);this.tries++}
   else{this.stop(false);a.pending='';a.toast('连接失败，请确认房间服务在线')}
  };
  this.lost=lost;
  try{
   this.socket=a.kit.socket(a.kit.endpoint,{
    open:()=>{
     if(this.serial!==ticket)return;
     this.connected=true;
     const saved=a.learn.session;
     this.send({type:'hello',v:VERSION,bank:B.REV,quick:a.pref.quick,action:this.action,room:this.code,key:this.action==='resume'&&saved?saved.key:'',units:a.pref.units});
    },
    close:lost,
    message:m=>{
     if(this.serial!==ticket)return;
     this.received=Date.now();
     if(m.type==='seat'){
      a.pending='';a.offline=false;a.side=m.p;a.room=m.room;a.shareData=null;
      a.learn.remote({room:m.room,key:m.key,at:Date.now()});
      this.tries=0;this.seq=m.seq||0;this.pending=null;a.pendingAnswer=false;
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
       this.stop(false);a.learn.remote(null);a.room='';a.pending='';a.offline=false;
       a.overlay='';a.view='home';a.netPlay=false;a.sim=null;
      }
      a.pendingAnswer=false;a.toast(m.msg||'未能执行指令')
     }
    }
   })
  }catch(_){lost()}
 }
 send(m){if(this.connected&&this.socket){try{this.socket.send(m);return true}catch(e){this.lost()}}return false}
 cmd(cmd){const seq=++this.seq;const ok=this.send({type:'cmd',seq,cmd});if(ok&&cmd.kind==='answer')this.pending=seq;return ok}
 tick(now){
  if(this.closed||this.a.hidden)return;
  if(this.next){if(now>=this.next)this.connect();return}
  if(now-this.received>6500){this.lost();return}
  if(now-this.ping>1400){this.send({type:'ping'});this.ping=now}
 }
 hide(){if(!this.closed&&this.lost)this.lost()}
 show(){if(!this.closed&&!this.connected){this.next=1;this.tick(Date.now())}}
 stop(sendLeave=true){
  if(sendLeave)this.send({type:'leave'});
  this.serial++;this.connected=false;this.closed=true;this.next=0;this.pending=null;
  if(this.socket){try{this.socket.close()}catch(_){}this.socket=null}
  this.a.pendingAnswer=false;this.a.offline=false;this.a.pending='';
  if(sendLeave){this.a.learn.remote(null);this.a.room=''}
 }
}
module.exports={Link};
