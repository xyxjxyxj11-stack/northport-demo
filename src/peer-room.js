'use strict';
const {Arena}=require('./arena');
const {present}=require('./room-link.cjs');
const {encoder,decoder}=require('./lan-frame');
const {signal,localHost,localGuest,roomCode,key,seed,NO_SERVICE,NO_ROOM}=require('./peer-wire');

// A public game has one authoritative in-memory room in the host tab.
// Its own client gets exactly the same filtered frames as every remote view.
function hostRoom(events){
 let code=roomCode(),engine,owner,matcher,local,clock,retry,closed=false,online=false,attempts=0;
 const peers=new Map();
 const status=available=>{
  online=available;
  for(const [wire,rec] of peers)if(rec.c.r&&!rec.c.r.game)send(wire,{type:'discovery',online});
  events.progress?.(available?'已连接配对服务':'仅限本机窗口')
 };
 function send(wire,message){
  try{wire.send(JSON.stringify(message))}catch{wire.close()}
 }
 function accept(wire){
  if(closed||!engine||peers.size>=5){wire.close();return false}
  // Ordered channels need the full question history only once per join.
  // A new connection starts at zero, including on a seat restore.
  const compact=typeof wire.fast==='boolean'?encoder():null;
  const rec={seen:Date.now(),answers:0,ids:0,lastFrame:0,ack:-1};
  rec.c=engine.add(m=>{
   if(m.type==='frame'){
    if(compact){
     const now=Date.now();
     // Send commands, pause changes and the last scoreboard immediately.
     // Filter each seat before compressing its own independent state.
     if(!wire.fast&&!m.state.end&&rec.ack===m.ack&&rec.paused===m.net.paused&&now-rec.lastFrame<170)return;
     rec.ack=m.ack;rec.lastFrame=now;rec.paused=m.net.paused;
     send(wire,compact(m));return
    }
    const frame={...m,answers:m.answers.slice(rec.answers),ids:m.ids.slice(rec.ids)};
    rec.answers=m.answers.length;rec.ids=m.ids.length;send(wire,frame)
   }else{
    send(wire,m);
    if(m.type==='seat')send(wire,{type:'discovery',online})
   }
  },()=>wire.close());
  peers.set(wire,rec);
  wire.bind(text=>{
   if(closed||rec.c.gone||text.length>4096)return;
   let m;try{m=JSON.parse(text)}catch{return}
   if(!m||typeof m!=='object'||Array.isArray(m))return;
   if(m.type==='hello'&&(!['join','resume'].includes(m.action)||m.room!==code)){
    send(wire,{type:'denied',fatal:true,msg:NO_ROOM});return
   }
   rec.seen=Date.now();
   engine.message(rec.c,m);
   if(m.type==='leave')wire.close()
  },()=>{
   peers.delete(wire);
   if(!closed)engine.leave(rec.c)
  });
  return true
 }
 function start(){
  if(closed||engine)return;
  engine=new Arena({maxRooms:1,entropy:{key,seed,room:()=>code,matches:(a,b)=>a===b}});
  // Queue even the local send. A synchronous answer could otherwise reach
  // the quiz before the button records its pending sequence number.
  owner=engine.add(m=>{
   if(m.type==='seat'&&online)present(m.room);
   if(m.type==='frame'&&online)present('');
   const body=JSON.stringify(m);
   queueMicrotask(()=>{if(!closed)events.message(JSON.parse(body))})
  },()=>{});
  try{local=localHost(code,accept)}catch{}
  if(!online&&!local){events.message({type:'denied',fatal:true,msg:NO_SERVICE});return}
  clock=setInterval(()=>{
   if(closed)return;
   engine.pulse();
   const now=Date.now();
   for(const [wire,{c,seen}] of peers)if(now-seen>(c.r?wire.fast===false?21000:12000:9000))wire.close()
  },75);
  events.open()
 }
 function register(){
  if(closed)return;
  matcher=signal({
   host:true,code,channel:accept,
   registered:digits=>{if(!closed){
    if(!engine)code=digits;
    if(digits!==code){matcher.stop();status(false);return}
    clearTimeout(retry);status(true);start();if(!engine.rooms.get(code)?.game)present(code)
   }},
   failed:msg=>{
    if(closed)return;
    if(!engine&&msg==='occupied'&&++attempts<4){
     matcher.stop();code=roomCode();register();return
    }
    status(false);start();
    if(!closed&&engine&&globalThis.RTCPeerConnection){
     clearTimeout(retry);retry=setTimeout(()=>{if(!closed&&!online)matcher.start()},30000)
    }
   }
  });
  matcher.start()
 }
 function close(){
  if(closed)return;
  closed=true;present('');clearInterval(clock);clearTimeout(retry);local?.();
  const r=engine?.rooms.get(code);
  if(r&&!r.game?.end){
   for(const [wire] of peers)send(wire,{type:'denied',fatal:true,msg:'房主已离开，房间已结束'})
  }
  // Let the final scoreboard leave the ordered channel before closing it.
  const transport=matcher;
  const shutdown=()=>{
   for(const [link] of peers)link.close();
   peers.clear();transport?.stop()
  };
  // A polling guest must be given a chance to read the final frame before
  // the host deletes the room. Direct delivery needs only a short drain.
  const relayed=[...peers.keys()].some(w=>w.fast===false);
  if(peers.size)setTimeout(shutdown,relayed?5500:400);else shutdown()
 }
 function sendOwner(m){
  if(closed||!engine)throw Error('未建房');
  if(m.type==='leave'){close();return}
  engine.message(owner,m)
 }
 queueMicrotask(register);
 return {send:sendOwner,close,get online(){return online},retry(){if(!closed&&!online)matcher?.start()}}
}
function guestRoom(events,code){
 let closed=false,link,matcher,local,online=true,answers=[],ids=[];
 const decode=decoder();
 const fail=(msg,retryable=false)=>{if(!closed)events.message({type:'denied',fatal:true,retryable,msg:msg==='occupied'?NO_SERVICE:msg})};
 function accept(wire){
  if(closed||link){wire.close();return}
  link=wire;
  link.bind(body=>{
   if(closed)return;
   let m;try{m=JSON.parse(body);if(m?.type==='patch'||m?.number)m=decode(m)}catch{wire.close();return}
   if(m?.type==='discovery'){online=m.online===true;return}
   if(!m||!['seat','wait','frame','denied','pong'].includes(m.type))return;
   if(m.type==='seat'&&(m.room!==code||!Number.isInteger(m.p)||m.p<1||m.p>2||typeof m.key!=='string'||!/^[0-9a-f]{48}$/.test(m.key)))return fail('无效的房间信息');
   if(m.type==='frame'&&(!Array.isArray(m.state?.players)||![2,3].includes(m.state.players.length)||
      !Array.isArray(m.state.ships)||!Array.isArray(m.state.ports)||!Array.isArray(m.answers)||
      !Array.isArray(m.ids)||!Array.isArray(m.units)))return fail('对局状态不完整，请重新加入');
   if(m.type==='frame'&&!m.number){
    if(m.answers.length)answers=answers.concat(m.answers);
    if(m.ids.length)ids=ids.concat(m.ids);
    m.answers=answers;m.ids=ids
   }
   events.message(m)
  },()=>{if(!closed)events.close()});
  events.open()
 }
 function connect(){
  if(closed||link)return;
  matcher=signal({host:false,code,channel:accept,failed:m=>fail(m,true),progress:events.progress});matcher.start()
 }
 queueMicrotask(()=>{
  if(closed)return;
  if(!/^[0-9]{6}$/.test(code)){fail(NO_ROOM);return}
  try{local=localGuest(code,accept,connect)}catch{connect()}
 });
 return {
  get online(){return online},
  send(m){if(!link||closed)throw Error('房间连接中断');link.send(JSON.stringify(m))},
  close(){
   if(closed)return;
   closed=true;local?.();link?.close();matcher?.stop()
  }
 }
}
function connectRoom(events,{action,room}){
 return action==='host'?hostRoom(events):guestRoom(events,room)
}
module.exports={connectRoom};
