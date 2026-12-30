'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {connectRoom}=require('../src/peer-room');
const {MATCH_VERSION:v,Link}=require('../src/net'),B=require('../src/bank');
const {roomCode,description}=require('../src/peer-wire');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(test){
 for(let i=0;i<200;i++){if(test())return;await wait(10)}
 assert.fail('room state was not delivered')
}
function table(t,size){
 const clients=[];
 t.after(()=>{for(const c of clients.reverse())c.transport.close()});
 return function add(action,seat,unit=1){
  const c={unit,seq:0};
  const hello={type:'hello',action,v,bank:B.REV,quick:true,room:seat?.room,key:action==='resume'?seat.key:'',units:[unit],size};
  c.send=m=>c.transport.send(m);
  c.ready=()=>c.send({type:'ready',ready:true,units:[unit]});
  c.cmd=cmd=>c.send({type:'cmd',seq:++c.seq,cmd});
  c.transport=connectRoom({
   open:()=>c.send(hello),
   close:()=>{c.lost=true},
   message:m=>{c[m.type]=m;if(m.type==='seat')c.seq=m.seq}
  },hello);
  clients.push(c);return c
 }
}
// No external services. The test uses the platform's actual BroadcastChannel.
for(const size of [2,3])test('browser room · '+size+' seats, private answer deltas, reload and closure',async t=>{
 const add=table(t,size),a=add('host');await until(()=>a.seat);
 assert.equal(a.transport.online,false);
 const group=[a];
 for(let p=1;p<size;p++){
  const guest=add('join',a.seat,p+1);await until(()=>guest.seat);
  assert.equal(guest.seat.p,p);assert.equal(guest.seat.wait.seats.length,size);
  assert(!JSON.stringify(guest.seat).includes(a.seat.key));
  await until(()=>guest.transport.online===false);group.push(guest)
 }
 const full=add('join',a.seat);
 await until(()=>full.denied);assert(full.denied.fatal);full.transport.close();
 for(const c of group)c.ready();
 const last=group.at(-1);await until(()=>group.every(c=>c.frame));
 for(let slot=0;slot<10;slot++){
  const id=last.frame.ids[slot];
  assert.equal(B.unitOf(id),last.unit);
  last.cmd({kind:'answer',slot,pick:B.get(id).correct});
  await until(()=>last.frame.ack===slot+1);
  assert.equal(last.frame.answers.length,slot+1)
 }
 assert.equal(a.frame.answers.length,0);
 assert.equal(last.frame.state.players[size-1].shells,1);
 last.cmd({kind:'cannon',x:.15,y:.42});await until(()=>a.frame.state.players[size-1].shot);
 assert.equal(a.frame.state.players[size-1].shot.x,undefined);
 last.transport.close();await until(()=>a.frame.net.paused);
 const wrong=add('resume',{room:last.seat.room,key:'invalid'});
 await until(()=>wrong.denied);assert(wrong.denied.fatal);wrong.transport.close();
 const restored=add('resume',last.seat);
 await until(()=>restored.frame);
 assert.equal(restored.seat.p,size-1);assert.equal(restored.frame.net.paused,false);
 assert.equal(restored.frame.answers.length,10);assert.equal(restored.frame.state.players[size-1].shot.x,.15);
 assert.equal(restored.seq,11);assert.deepEqual(restored.frame.units,[last.unit]);
 a.transport.close();await until(()=>restored.denied);
 assert.match(restored.denied.msg,/房主已离开/)
});
test('public matching checks application-only channel descriptions and six-digit room numbers',()=>{
 for(let i=0;i<128;i++)assert.match(roomCode(),/^[1-9]\d{5}$/);
 const sdp='v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\na=fingerprint:sha-256 AA\r\na=ice-ufrag:example\r\n';
 assert(description({type:'offer',sdp},'offer'));
 assert(!description({type:'answer',sdp},'offer'));
 assert(!description({type:'offer',sdp:sdp+'m=audio 9 RTP/AVP 0\r\n'},'offer'))
});
test('a failed match lookup cannot erase the credential on a transient reconnect',()=>{
 const session={room:'123456',key:'saved'};
 let handlers;
 const a={kit:{peer:true,socket(_,events){handlers=events;return {close(){}}}},learn:{session,remote(v){this.session=v}},toast(){}};
 const net=new Link(a);
 net.start('resume',session.room);
 handlers.message({type:'denied',fatal:true,retryable:true});
 assert.equal(net.tries,1);assert.equal(a.learn.session,session);
 net.tick(net.next+1);handlers.message({type:'denied',fatal:true,retryable:true});
 assert.equal(a.learn.session,session);
 net.start('resume',session.room);
 handlers.message({type:'denied',fatal:true});
 assert.equal(a.learn.session,null);assert(net.closed)
});
