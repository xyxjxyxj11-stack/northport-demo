'use strict';
const {signal,roomCode,key,seed,description,NO_SERVICE,NO_ROOM}=require('./room-link.cjs');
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
