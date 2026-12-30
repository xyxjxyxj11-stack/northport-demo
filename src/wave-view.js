'use strict';
const {left,DURATION,sent,opponent}=require('./wave');
const reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
const still=a=>!!(reduced?.matches||a.pref?.reducedMotion);
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const sin=Math.sin;
const menus=new Set(['pause','quit','help','reset','offline','waveTarget']);

// Timestamp each authoritative hit once. Interpolate the 5 Hz simulation on
// the display clock. The renderer never writes to a match or a saved game.
function seed(a){
 const g=a.sim,p=a.side;
 a.waveTransform=null;
 a.waveScene={round:a.roundId,side:p,inId:g?.players[p]?.waveId||0,outId:sent(g,p),
  incoming:-100,outgoing:-100,tx:0,ty:0,foam:0,age:0,launch:0}
}
function begin(a){
 a.waveTransform=null;
 const g=a.sim,p=a.side;
 if(a.view!=='battle'||!g||g.end||g.waveEnabled===false)return;
 if(!a.waveScene||a.waveScene.round!==a.roundId||a.waveScene.side!==p)seed(a);
 const f=a.waveScene,own=g.players[p],casts=sent(g,p),now=a.time;
 const incoming=left(g,p),outgoing=left(g,opponent(g,p)),rate=a.speed||1;
 const locked=a.hidden||a.offline||a.pending||a.status?.paused||a.waitSeaFrame||menus.has(a.overlay);
 if(own.waveId>f.inId){
  f.inId=own.waveId||0;f.incoming=now-(DURATION-incoming)/rate
 }
 if(casts>f.outId){
  f.outId=casts;f.outgoing=now-(DURATION-outgoing)/rate
 }
 f.launch=0;f.foam=0;
 if(locked||still(a)){
  // Pause the local swell with the match. Closing a menu cannot replay
  // the launch, or skip the remainder of an active wave.
  f.resume=incoming>0&&f.incoming!==-100;
  f.outgoing=-100;return
 }
 if(f.resume){
  f.resume=false;
  f.incoming=incoming?now-(DURATION-incoming)/rate:-100
 }
 // A crest sweeps away from the caster. Only the target takes the jolt.
 const outAge=now-f.outgoing;
 if(outgoing&&outAge>=0&&outAge<.84)f.launch=outAge/.84;
 if(!incoming||f.incoming===-100)return;
 const age=now-f.incoming;
 if(age<0||age>=DURATION)return;
 const fade=ease(Math.min(incoming/rate,DURATION-age)/.51);
 const surge=Math.exp(-age*1.4)+.46*Math.exp(-((age-1.62)**2)/.21);
 const strength=fade*(.39+.61*surge);
 const w=a.ui.w,h=a.ui.h;
 const side=p===0?-1:1;
 // Fast first breaker, slower return swell and a second, smaller crest.
 // Translation is the same for the whole game, including live questions.
 const tx=side*Math.min(37,w*.029)*strength*(.84*sin(16.4*age+.33)+.30*sin(8.5*age+1));
 const ty=Math.min(31,h*.046)*strength*(.80*sin(13.2*age-.9)+.33*sin(6.2*age-.1));
 const c=a.ui.c;f.tx=tx;f.ty=ty;f.age=age;f.foam=strength;
 a.waveTransform=f;
 c.save();
 // Paint only the strips exposed by this frame, without a second framebuffer.
 c.fillStyle='#073955';
 c.fillRect(tx>=0?0:w+tx-1,0,Math.abs(tx)+1,h);
 c.fillRect(0,ty>=0?0:h+ty-1,w,Math.abs(ty)+1);
 c.translate(tx,ty)
}
// No new pointer event is sent when the game slides below a fixed finger.
// Project the finger into the last layout to update the pressed highlight.
// The actual release still uses only the latest rendered hitboxes.
function track(a,zones,dx,dy){
 const u=a.ui,f=a.waveTransform;
 if(!a.down&&!a.hover)return;
 const target=u.pick(a.cursorX+dx-(f?.tx||0),a.cursorY+dy-(f?.ty||0),zones);
 if(a.down){u.down=target?.id;u.hover=null}
 else u.hover=target?.id
}
// A handful of quadratic paths, curved whitecaps and flying drops. The
// outgoing crest runs over the water but under all buttons and question text.
function launch(a){
 const f=a.waveScene,t=f?.launch;
 if(!t)return;
 const u=a.ui,c=u.c,w=u.w,h=u.h;
 const front=(w+320)*t-130,span=Math.min(w*.22,240);
 c.save();
 if(a.side){c.translate(w,0);c.scale(-1,1)}
 c.translate(front,0);c.globalAlpha=.88*ease(t*7)*ease((1-t)*6);
 const wash=c.createLinearGradient(-span,0,45,0);
 wash.addColorStop(0,'rgba(0,124,176,0)');wash.addColorStop(.55,'rgba(0,170,185,.37)');
 wash.addColorStop(.89,'rgba(68,255,225,.62)');wash.addColorStop(1,'rgba(197,255,249,.21)');
 for(let i=0;i<3;i++){
  c.beginPath();c.moveTo(-span,-5);c.lineTo(-84,-5);
  for(let j=1;j<=14;j++){
   const q=j/14,x=107*sin(q*Math.PI)-84+8*sin(j*4+t*17);
   c.quadraticCurveTo(x+17,h*(q-.036),x,h*q+5)
  }
  if(!i){c.lineTo(-span,h+5);c.closePath();c.fillStyle=wash;c.fill()}
  else{c.lineWidth=i===1?4:1.8;c.strokeStyle=i===1?'#d8fffa':'#60f5f0';c.stroke()}
  c.translate(-6-i*16,0)
 }
 c.fillStyle='#dcfffe';c.beginPath();
 for(let j=0;j<38;j++){
  const q=(j*.618+t*.12)%1,x=107*sin(q*Math.PI)-57+44*sin(j*7+t*23);
  const y=q*h;c.moveTo(x+3,y);c.arc(x,y,1+j%4*.59,0,6.284)
 }
 c.fill();c.restore()
}
// Local +y points from a screen edge towards the middle of the game.
function rim(c,len,gap,strength,t,wide){
 const size=(wide?34:53)*strength+gap+6;
 const grad=c.createLinearGradient(0,0,0,size*1.26);
 grad.addColorStop(0,'rgba(5,72,111,.99)');
 grad.addColorStop(.48,'rgba(28,179,201,.65)');
 grad.addColorStop(1,'rgba(51,217,207,0)');
 c.fillStyle=grad;c.fillRect(0,0,len,size*1.26);
 const steps=wide?23:13,dx=len/steps;
 c.beginPath();c.moveTo(0,-1);
 for(let j=0;j<=steps;j++){
  const v=gap+strength*(10+6*sin(2.5*j+t*8)+3*sin(5.7*j-t*5));
  c.quadraticCurveTo(dx*(j-.4),v+strength*11,dx*j,v)
 }
 c.lineTo(len,-1);c.fillStyle='rgba(16,152,186,.58)';c.fill();
 c.lineWidth=1.2+strength*1.85;c.strokeStyle='rgba(188,255,255,.91)';c.stroke();
 c.beginPath();
 for(let j=0;j<steps*2;j++){
  const x=(j*.481+.022*sin(t*5+j))*dx;
  const k=(t*1.67+j*.623)%1;
  const y=gap+strength*(11+Math.sin(k*Math.PI)*(j%4+1)*(wide?6:11));
  c.moveTo(x+2,y);c.arc(x,y,(1+j%3)*strength+.4,0,6.284)
 }
 c.fillStyle='#ddfffc';c.fill()
}
function finish(a){
 const f=a.waveTransform;if(!f)return;
 const u=a.ui,c=u.c,{tx,ty,age,foam}=f;
 c.restore();
 // Use the actual translated hitboxes. A tap can now land on a neighbouring
 // option, button or ship as the screen moves. No random input substitution.
 for(const z of u.zones){z.x+=tx;z.y+=ty}
 if(u.stage){u.stage.x+=tx;u.stage.y+=ty}
 if(a.cam&&!a.overlay){
  const sea=a.cam.sea;
  a.cam.sea=(x,y)=>sea(x-tx,y-ty)
 }
 c.save();c.globalAlpha=Math.min(1,foam*2);
 for(let i=0;i<4;i++){
  const wide=i%2===0,len=wide?u.w:u.h;
  const gap=i===0?ty:i===1?-tx:i===2?-ty:tx;
  // Keep the order labels legible as the lower rail rides the swell.
  if(i===2)c.globalAlpha*=.70;
  rim(c,len,Math.max(0,gap),foam,age+i*7,wide);
  if(i===2)c.globalAlpha=Math.min(1,foam*2);
  c.translate(len,0);c.rotate(Math.PI/2)
 }
 c.restore()
}
module.exports={seed,begin,finish,launch,track,still,systemReduced:()=>!!reduced?.matches};
