'use strict';
// The public matcher handles discovery and WebRTC signaling only. Never put
// answers, room credentials or match frames on its WebSocket.
const ENDPOINT='wss://0.peerjs.com/peerjs',LABEL='northport-fleet-v1';
const HOST='np35h-',GUEST='np35g-';
const UNREACHABLE='设备未能直连，请连同一 Wi-Fi，或使用教室版';
const NO_ROOM='未找到这个房间，请核对房间码或让房主重新邀请';
const NO_SERVICE='匹配服务未连接，请稍后再试或使用教室版';
function key(n=16){
 return Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('')
}
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
function roomCode(){
 let x;do{x=seed()}while(x>=Math.floor(4294967296/900000)*900000);
 return String(100000+x%900000)
}
function description(d,type){
 if(d?.type!==type||typeof d.sdp!=='string'||d.sdp.length>16384)return false;
 const s=d.sdp;
 return s.startsWith('v=0')&&s.match(/^m=/gm)?.length===1&&
  /^m=application \d+ (?:UDP\/)?DTLS\/SCTP webrtc-datachannel\r?$/m.test(s)&&
  /^a=fingerprint:sha-256 /im.test(s)&&/^a=ice-ufrag:/m.test(s)
}
// A single host keeps a single discovery socket so a dropped guest can
// reclaim its seat. Temporary signal loss does not end any established link.
function signal({host,code,registered,channel,failed,progress}){
 const links=new Map();let closed=false,opened=false,ws,heartbeat,deadline;
 const live=l=>!closed&&links.get(l.remote)===l;
 function stopSignal(){
  clearInterval(heartbeat);clearTimeout(deadline);
  const old=ws;ws=null;
  try{old?.close()}catch{}
 }
 function discard(l){
  if(!links.delete(l.remote))return;
  clearTimeout(l.timer);clearTimeout(l.grace);
  try{l.dc?.close()}catch{}
  try{l.pc.close()}catch{}
  if(l.close)l.close()
 }
 function stop(){
  if(closed)return;closed=true;stopSignal();
  for(const l of links.values())discard(l)
 }
 function fail(msg){
  if(closed)return;
  stopSignal();
  if(!host){stop();failed(msg);return}
  // Preserve existing data channels while the host re-registers.
  failed(msg)
 }
 function drop(l){
  if(!live(l))return;
  const had=l.open;discard(l);
  if(!host&&!had)fail(UNREACHABLE)
 }
 function relay(l,type,data){
  if(!live(l)||l.open||ws?.readyState!==1)return;
  ws.send(JSON.stringify({type,dst:l.remote,payload:{type:'data',connectionId:l.id,...data}}))
 }
 function attach(l,dc){
  if(!live(l)||l.dc||dc.label!==LABEL||!dc.ordered){dc.close();return}
  l.dc=dc;
  dc.onclose=dc.onerror=()=>drop(l);
  dc.onopen=()=>{
   if(!live(l)||l.open)return;
   clearTimeout(l.timer);l.open=true;
   const wire={
    send(text){
     if(dc.readyState!=='open'||dc.bufferedAmount>512*1024){drop(l);return}
     // Limit each ordered SCTP record, even in long classic games.
     for(let pos=0;pos<text.length;){
      let end=Math.min(text.length,pos+12000);
      if(end<text.length&&/[\ud800-\udbff]/.test(text.charAt(end-1)))end--;
      dc.send((end<text.length?'+':'=')+text.slice(pos,end));pos=end
     }
    },
    close:()=>discard(l),
    bind(receive,lost){
     l.close=lost;let chunks='';
     dc.onmessage=({data})=>{
      if(typeof data!=='string'||data.length>12001||!['+','='].includes(data[0]))return drop(l);
      chunks+=data.slice(1);
      if(chunks.length>(host?4096:512*1024))return drop(l);
      if(data[0]==='='){const packet=chunks;chunks='';receive(packet)}
     }
    }
   };
   if(!host)stopSignal();
   channel(wire)
  }
 }
 async function negotiate(remote,id,offer){
  if(closed||links.has(remote)||links.size>=5)return;
  const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
  const l={remote,id,pc,open:false,ice:0};links.set(remote,l);
  l.timer=setTimeout(()=>drop(l),18000);
  let sent=false;const early=[];
  pc.onicecandidate=({candidate})=>{
   if(!candidate||!live(l)||l.open)return;
   const c=candidate.toJSON();
   if(!sent)early.push(c);else relay(l,'CANDIDATE',{candidate:c})
  };
  pc.onconnectionstatechange=pc.oniceconnectionstatechange=()=>{
   if(!live(l))return;
   if(pc.connectionState==='failed'||pc.iceConnectionState==='failed')return drop(l);
   if(pc.connectionState==='disconnected'||pc.iceConnectionState==='disconnected'){
    l.grace??=setTimeout(()=>drop(l),6500)
   }else{clearTimeout(l.grace);l.grace=null}
  };
  try{
   if(offer){
    pc.ondatachannel=({channel})=>attach(l,channel);
    await pc.setRemoteDescription(offer)
   }else attach(l,pc.createDataChannel(LABEL,{ordered:true}));
   const desc=offer?await pc.createAnswer():await pc.createOffer();
   if(!live(l))return;await pc.setLocalDescription(desc);
   relay(l,offer?'ANSWER':'OFFER',{label:LABEL,reliable:true,serialization:'raw',sdp:{type:desc.type,sdp:desc.sdp}});
   sent=true;for(const candidate of early)relay(l,'CANDIDATE',{candidate})
  }catch{drop(l)}
 }
 async function receive(message){
  if(message.length>31000)return;
  const {type,src,payload:p}=JSON.parse(message)||{};
  if(type==='ID-TAKEN')return fail('occupied');
  if(type==='ERROR'||type==='INVALID-KEY')return fail(NO_SERVICE);
  if(type==='OPEN'&&!opened){
   clearTimeout(deadline);opened=true;
   heartbeat=setInterval(()=>{if(ws?.readyState===1)ws.send('{"type":"HEARTBEAT"}')},5000);
   if(host)registered();
   else await negotiate(HOST+code,'dc_'+key());
   return
  }
  if(!opened)return;
  const l=links.get(src);
  if(!host&&type==='EXPIRE'&&!links.get(HOST+code)?.pc.remoteDescription)return fail(NO_ROOM);
  if(type==='LEAVE'&&l&&!l.pc.remoteDescription)return drop(l);
  if(p?.type!=='data'||typeof src!=='string')return;
  if(host&&!l&&type==='OFFER'&&src.startsWith(GUEST)&&/^[a-f0-9]{32}$/.test(src.slice(GUEST.length))&&
     typeof p.connectionId==='string'&&/^dc_[a-f0-9]{32}$/.test(p.connectionId)&&p.label===LABEL&&description(p.sdp,'offer')){
   await negotiate(src,p.connectionId,p.sdp);return
  }
  if(!l||l.id!==p.connectionId||l.open)return;
  if(!host&&type==='ANSWER'&&!l.pc.remoteDescription&&description(p.sdp,'answer')){
   progress?.('已找到房间，正在连接房主…');await l.pc.setRemoteDescription(p.sdp)
  }else if(type==='CANDIDATE'&&l.pc.remoteDescription&&++l.ice<=96&&typeof p.candidate?.candidate==='string'&&p.candidate.candidate.length<2048){
   await l.pc.addIceCandidate(p.candidate).catch(()=>{})
  }
 }
 function register(){
  if(closed||ws)return;
  opened=false;
  const id=host?HOST+code:GUEST+key();
  const socket=ws=new WebSocket(ENDPOINT+'?key=peerjs&id='+id+'&token='+key());
  deadline=setTimeout(()=>fail(NO_SERVICE),8500);
  let fifo=Promise.resolve();
  socket.onmessage=({data})=>{
   if(typeof data!=='string')return;
   fifo=fifo.then(async()=>{if(socket===ws&&!closed)await receive(data)}).catch(()=>{
    if(socket===ws&&!host)fail(UNREACHABLE)
   })
  };
  socket.onerror=socket.onclose=()=>{
   if(closed||ws!==socket)return;
   if(!host&&links.get(HOST+code)?.pc.remoteDescription){stopSignal();return}
   fail(NO_SERVICE)
  }
 }
 function start(){
  if(!globalThis.RTCPeerConnection||!globalThis.WebSocket)return failed(NO_SERVICE);
  try{register()}catch{fail(NO_SERVICE)}
 }
 return {start,stop}
}

// A channel per joining tab, never a shared state stream. Only the invitation
// nonce is posted to discovery. No seat key appears in the public invite.
function mailbox(name){
 const bc=new BroadcastChannel(name);
 let lost,closed=false;
 function close(notify=true){
  if(closed)return;
  closed=true;if(notify)bc.postMessage(null);bc.close();lost?.()
 }
 return {
  send:s=>{if(!closed)bc.postMessage(s)},
  bind(receive,fn){
   lost=fn;
   bc.onmessage=e=>{if(e.data===null)close(false);else if(typeof e.data==='string')receive(e.data)}
  },
  close
 }
}
const prefix='northport.35.lobby.';
function localHost(code,accept){
 if(!globalThis.BroadcastChannel)return;
 const lobby=new BroadcastChannel(prefix+code);
 lobby.onmessage=({data})=>{
  if(typeof data!=='string'||!/^[a-f0-9]{32}$/.test(data))return;
  const link=mailbox(prefix+code+'.'+data);
  if(accept(link)!==false)link.send('ready')
 };
 return ()=>lobby.close()
}
function localGuest(code,connected,remote){
 if(!globalThis.BroadcastChannel){remote();return ()=>{}}
 const nonce=key(),lobby=new BroadcastChannel(prefix+code),link=mailbox(prefix+code+'.'+nonce);
 let active=true;
 const timer=setTimeout(()=>{if(!active)return;active=false;lobby.close();link.close();remote()},400);
 link.bind(msg=>{
  if(!active||msg!=='ready')return;
  clearTimeout(timer);active=false;lobby.close();connected(link)
 });
 lobby.postMessage(nonce);
 return ()=>{if(active){active=false;clearTimeout(timer);lobby.close();link.close()}}
}
module.exports={signal,localHost,localGuest,roomCode,key,seed,description,NO_SERVICE,NO_ROOM};
