'use strict';
const M=require('./sim'),B=require('./bank'),Cannon=require('./cannon');
const {MATCH_VERSION}=require('./net');
const legacyCannon=M.VERSION+'.cannon1';
const versions=new Set([M.VERSION,M.VERSION+'.wave1',legacyCannon,MATCH_VERSION]);
const hasCannon=v=>v===legacyCannon||v===MATCH_VERSION;
const PROTECT=30000;
const allowed=new Set(['move','build','research','boost','route','surrender','wave','cannon']);
function seat(units,key){
 return {key,c:null,units:B.clean(units),ready:false,seq:0,ids:[],answers:[],spent:false,protect:0,missing:0};
}
function waitInfo(r){return {quick:r.quick,seats:r.seats.map(s=>!!s?.c),ready:r.seats.map(s=>!!s?.ready),reserved:r.seats.map(s=>!!s&&!s.c)}}
function until(r){return Math.max(0,...r.seats.map(s=>s?.protect||0))}
function netInfo(r,now){
 const remain=r.game&&!r.game.end?Math.max(0,until(r)-now):0;
 return {paused:remain>0,remaining:Math.ceil(remain/1000),online:r.seats.map(s=>!!s?.c),spent:r.seats.map(s=>!!s?.spent)}
}
// All frame paths, including resume and protection, use the same seat view.
// Allow-list launch data, keeping each side's own aim and past impacts intact.
function stateFor(g,p){
 if(g.cannonEnabled===false)return g;
 const players=g.players.map((a,i)=>{
  if(i===p||!a.shot)return a;
  const {id,by,fired,until}=a.shot;
  return {...a,shot:{id,by,fired,until}}
 });
 const log=g.log.map(e=>e.kind==='cannon'&&e.p!==p?
  {id:e.id,t:e.t,kind:e.kind,p:e.p,msg:Cannon.launchText(M.NAMES[e.p]),node:-1}:e);
 return {...g,players,log}
}
function notify(c,m){if(c&&!c.gone)c.send(m)}
function reject(c,msg,fatal=false,seq){
 const reply={type:'denied',msg,fatal};
 if(Number.isSafeInteger(seq))reply.seq=seq;
 notify(c,reply)
}
class Arena{
 constructor({now=Date.now,maxRooms=80,entropy}){
  this.rooms=new Map();this.now=now;this.maxRooms=maxRooms;this.entropy=entropy
 }
 add(send,close){return {send,close,r:null,p:-1,gone:false,since:this.now(),count:0}}
 detach(c){if(!c)return;c.gone=true;c.r=null;c.close()}
 has(code){return this.rooms.has(code)}
 lobby(r){
  const m={type:'wait',wait:waitInfo(r)};
  for(const seat of r.seats)if(seat?.c)notify(seat.c,m)
 }
 frame(r,now){
  if(!r.game)return;
  if(r.game.end&&!r.ended)r.ended=now;
  const net=netInfo(r,now);
  for(let p=0;p<r.seats.length;p++){
   const s=r.seats[p];
   if(!s.c)continue;
   notify(s.c,{type:'frame',id:r.id,state:stateFor(r.game,p),net,ids:s.ids,units:s.units,answers:s.answers,ack:s.seq});
  }
  r.sent=now;r.lastTick=r.game.tick;r.wasPaused=net.paused
 }
 connect(c,m,now){
  if(!versions.has(m.v)||m.bank!==B.REV)return reject(c,'版本不一致，请刷新后重新加入',true);
  if(c.r)return reject(c,'已进入房间');
  let r,p;
  if(m.action==='host'){
   if(!B.validUnits(m.units))return reject(c,'无效的学科范围',true);
   if(this.rooms.size>=this.maxRooms)return reject(c,'房间暂满，请稍后再试',true);
   const size=m.size===undefined?2:m.size;
   if(size!==2&&(size!==3||m.v!==MATCH_VERSION))return reject(c,'仅支持双人或三人对战，请刷新游戏',true);
   let room;
   do{room=this.entropy.room()}while(this.rooms.has(room));
   const seats=Array(size).fill(null);seats[0]=seat(m.units,this.entropy.key(24));
   r={room,v:m.v,quick:m.quick===true,id:'r'+this.entropy.key(12),seats,game:null,
    created:now,last:now,sent:0,carry:0,lastTick:-1,ended:0,wasPaused:false};
   this.rooms.set(room,r);p=0
  }else{
   if(typeof m.room!=='string'||!/^\d{6}$/.test(m.room)||(r=this.rooms.get(m.room))==null)return reject(c,'房间不存在或已结束',true);
   if(m.v!==r.v)return reject(c,'房间版本不一致，请刷新后重新建房',true);
   this.advance(r,now);
   if(m.action==='resume'){
    p=r.seats.findIndex(s=>s&&this.entropy.matches(s.key,m.key));
    if(p===-1)return reject(c,'连接凭证已失效，请重新加入',true);
    const old=r.seats[p].c;
    if(old){
     reject(old,'此席位已在另一窗口恢复',true);this.detach(old)
    }
   }else if(m.action==='join'){
    p=r.seats.findIndex((s,i)=>i>0&&s===null);
    if(r.game||p<0)return reject(c,'这个房间已满或已开局',true);
    if(!B.validUnits(m.units))return reject(c,'无效的学科范围',true);
    r.seats[p]=seat(m.units,this.entropy.key(24));
   }else return reject(c,'不支持的入房方式',true)
  }
  const s=r.seats[p];c.r=r;c.p=p;s.c=c;s.protect=0;s.missing=0;
  notify(c,{type:'seat',room:r.room,key:s.key,p,started:!!r.game,seq:s.seq,wait:waitInfo(r)});
  if(!r.game)this.lobby(r);else this.frame(r,now)
 }
 message(c,m){
  if(c.gone||!m||typeof m!=='object'||Array.isArray(m))return;
  const now=this.now();
  if(now-c.since>=1000){c.count=0;c.since=now}
  if(++c.count>60)return reject(c,'发送过快，请稍后重试',false,m.seq);
  if(m.type==='ping'){notify(c,{type:'pong'});return}
  if(m.type==='hello'){this.connect(c,m,now);return}
  const r=c.r,p=c.p;
  if(!r||!r.seats[p]||r.seats[p].c!==c)return;
  if(m.type==='leave'){this.leave(c,true);return}
  const s=r.seats[p];
  if(m.type==='ready'&&!r.game){
   if(typeof m.ready!=='boolean'||!B.validUnits(m.units))return reject(c,'请选择有效的学科和单元');
   s.units=m.units.slice();s.ready=m.ready;
   if(r.seats.every(x=>x?.c&&x.ready)){
    r.game=M.create(this.entropy.seed(),-1,r.quick,r.seats.length);
    if(r.v===M.VERSION)r.game.waveEnabled=false;
    if(!hasCannon(r.v))r.game.cannonEnabled=false;
    for(let v of r.seats)v.ids=B.queue(v.units,this.entropy.seed());
    r.last=now;this.frame(r,now)
   }else this.lobby(r);
   return
  }
  if(m.type!=='cmd'||!r.game)return;
  this.advance(r,now);
  if(!Number.isSafeInteger(m.seq)||m.seq<=s.seq)return;
  const deny=msg=>reject(c,msg,false,m.seq);
  if(m.seq>s.seq+200)return deny('指令序号无效');
  s.seq=m.seq;const cmd=m.cmd;
  if(r.game.end){this.frame(r,now);return}
  if(r.game.players[p].out)return deny('你已撤离，本局仅可观战');
  if(until(r)>now)return deny('掉线保护中，恢复后请再操作');
  if(!cmd||typeof cmd!=='object'||Array.isArray(cmd))return deny('无效的操作');
  // The sender supplies only a normalized point for a cannon, nothing for
  // waves in duels, or one rival seat in a three-way game.
  if(cmd.kind==='wave'){
   const trio=M.trio(r.game);
   if(r.v===M.VERSION||Object.keys(m).length!==3||Object.keys(cmd).length!==(trio?2:1)||
    trio&&(!Number.isInteger(cmd.to)||cmd.to<0||cmd.to>=3||cmd.to===p))return deny('无效的造浪指令')
  }
  if(cmd.kind==='cannon'&&(!hasCannon(r.v)||Object.keys(m).length!==3||Object.keys(cmd).length!==3||
    !Cannon.validAim(cmd.x,cmd.y)))return deny('无效的开炮指令');
  let err='';
  if(cmd.kind==='answer'){
   const {slot,pick}=cmd;
   if(!Number.isInteger(slot)||slot<0||slot>=s.ids.length||slot!==s.answers.length||!Number.isInteger(pick)||pick< -1||pick>3)return deny('这次答题无效或已经结算');
   const id=s.ids[slot],ok=B.validAnswer(id,pick);
   const result=M.challenge(r.game,p,slot,ok,pick===-1);
   if(!result)return deny('答题冷却中或本题已提交');
   if(slot+1>=s.ids.length)B.extend(s.ids,s.units,r.game.seed);
   s.answers.push({...result,id,pick,ok})
  }else if(allowed.has(cmd.kind))err=M.issue(r.game,p,cmd);
  else err='未知指令';
  if(err)deny(err);else this.frame(r,now)
 }
 advance(r,now){
  if(!r.game||r.game.end)return;
  // Subtract exactly the overlap with protection. The first permissible
  // tick occurs 200 ms of effective time after an aligned pause.
  if(now<=r.last)return;
  const after=Math.max(until(r),r.last);
  r.carry+=Math.max(0,now-after);r.last=now;
  while(r.carry>=200&&!r.game.end){M.step(r.game);r.carry-=200}
 }
 leave(c,explicit=false){
  if(c.gone)return;
  const now=this.now(),r=c.r,p=c.p;
  c.r=null;c.gone=true;
  if(!r||r.seats[p]?.c!==c)return;
  this.advance(r,now);
  const s=r.seats[p];s.c=null;s.missing=now;s.ready=false;
  if(!r.game){
   if(explicit){
    if(p===0){this.drop(r,'房主已离开');return}
    r.seats[p]=null
   }
   this.lobby(r);
  }else if(!r.game.end){
   if(explicit)M.issue(r.game,p,{kind:'surrender'});
   else if(!r.game.players[p].out&&!s.spent){s.spent=true;s.protect=now+PROTECT}
   this.frame(r,now)
  }else if(!r.ended)this.frame(r,now)
 }
 drop(r,why){
  this.rooms.delete(r.room);
  for(let s of r.seats)if(s?.c){
   reject(s.c,why,true);this.detach(s.c);s.c=null
  }
 }
 pulse(){
  const now=this.now();
  for(const r of this.rooms.values()){
   if(!r.game){
    if(!r.seats[0]?.c&&now-r.seats[0].missing>90000){this.drop(r,'房主长时间离开');continue}
    for(let i=1;i<r.seats.length;i++){
     const s=r.seats[i];
     if(s&&!s.c&&now-s.missing>90000){r.seats[i]=null;this.lobby(r)}
    }
    if(now-r.created>1800000)this.drop(r,'等待时间过长，请重新创建房间');
    continue
   }
   if(r.ended){
    if(now-r.ended>180000)this.drop(r,'对局已结束');continue
   }
   this.advance(r,now);
   if(r.lastTick!==r.game.tick||now-r.sent>=400||r.wasPaused!==(until(r)>now)||r.game.end)this.frame(r,now)
  }
 }
}
module.exports={Arena,netInfo,PROTECT,stateFor};
