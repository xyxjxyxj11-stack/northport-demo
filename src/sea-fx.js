'use strict';
// Per-match visual state lives with the camera. Network snapshots replace
// the simulation, but never replay a departure or a clash already in progress.
const {clamp,model,mul,TAU}=require('./space');
const {Mesh}=require('./mesh');
const {FACTOR}=require('./wave');
const swell=require('./wave-ships');
const {sin,cos,PI}=Math;
const reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
const slot=s=>s.p*4+s.k;
const disputed=n=>{
 let seen=false;
 for(const power of n.force)if(power>0){if(seen)return true;seen=true}
 return false
};
function drive(a,s){
 const g=a.sim,p=g.players[s.p];
 // Mirror navigate()'s speed bonuses. Compress the 1–8x clock separately
 // so a change of wind is still legible during fast-forward.
 const speed=(g.quick?1:s.k%2?23/29:1)*(p.tech>=1?1.15:1)*
  (!g.quick&&g.ports[g.players.length].owner===s.p?1.18:1)*(p.boostUntil>g.t?1.7:1);
 return clamp(.04+.77*(speed-.78)+(g.quick?.066:0)+.093*Math.log2(a.speed||1),.04,1)
}
function sample(a){
 const g=a.sim,now=a.ui.t,v=a.lens;
 if(!v.sea||v.sea.tick>g.tick)v.sea={ships:[],shores:[],at:now,time:0};
 const state=v.sea,paused=a.paused?.()||a.hidden||a.offline||a.status?.paused;
 const still=!!(reduced?.matches||a.pref?.reducedMotion);
 const dt=paused?0:Math.max(0,now-state.at);
 state.hullTime=(state.hullTime??now)+dt;
 state.at=now;state.tick=g.tick;state.time+=dt;state.still=still;
 for(const s of g.ships){
  const id=slot(s),b=state.ships[id]||(state.ships[id]={flow:id*.274,kick:1});
  const moving=s.at===-1&&!s.back&&!g.end;
  b.wave=swell.motion(g,s,b.wave,dt,a.speed||1,still);
  if(!moving||still)b.kick=1;
  else if(b.at>=0&&!paused){b.kick=0;b.origin=null}
  else b.kick=Math.min(1,b.kick+dt/.86);
  b.at=s.at;b.moving=moving;b.still=still;
  if(!moving)continue;
  // The strip starts at the bow. Scale only the trail beyond the stern.
  const drivePower=drive(a,s),rate=b.wave?FACTOR:1;
  b.power=drivePower*rate;
  // Faster hulls carry a longer breaking wake. Keep the same multiplier
  // for the outboard foam and the stern, including under a slowing wave.
  const churn=drivePower*drivePower;
  if(!still)b.flow+=dt*(.86+.73*drivePower+.46*churn)*rate;
  b.length=1.69+(1.27+2.02*drivePower+1.21*churn)*Math.min(1,b.kick*1.74)*rate
 }
 for(let i=0;i<g.ports.length;i++){
  const coast=state.shores[i]||(state.shores[i]={age:1});
  const active=disputed(g.ports[i])&&!g.end;
  if(!active||still)coast.age=1;
  else if(coast.active===false&&!paused)coast.age=0;
  else coast.age=Math.min(1,coast.age+dt/.46);
  coast.active=active;
  const t=coast.age,fade=(1-t)**2;
  coast.dx=fade*cos(t*TAU*3.25);
  coast.dy=fade*.54*sin(t*TAU*2.36);
  coast.pulse=still?0:.5+.5*sin(state.time*3.7+i)
 }
 return state
}
// A hull clears the launch ring. Leave the water it displaced in place.
function launch(){
 const m=new Mesh(91);
 m.light(.97,()=>{
  for(let j=0;j<58;j++){
   if(j%13===0)continue;
   const pt=(t,r)=>[cos(t*TAU/58)*r,0,sin(t*TAU/58)*r*.82];
   const r=.921-.048*m.rand();
   m.face([pt(j,r),pt(j+1,r),pt(j+1,1),pt(j,1)],j%4?'#f2fffd':'#82f7ff');
   if(j%7<5)m.face([pt(j,r-.082),pt(j+1,r-.066),pt(j+1,r),pt(j,r)],'#35cee1');
   if(j%3)m.face([pt(j,1.033),pt(j+.69,1.067),pt(j+.78,1.026)],'#d8fffb')
  }
 });
 return m.bake()
}
function spray(){
 const m=new Mesh(78);
 // A broken lip of overlapping tongues and drops. Bake it once for
 // both the hull and incoming waves, within the original mesh budget.
 m.light(.94,()=>{
  for(let j=0;j<8;j++){
   const x=.17-.044*j,z=(m.rand()-.5)*.099,h=.014+.067*m.rand();
   const w=.02+m.rand()*.035,len=.045+.056*m.rand();
   const root=[x,0,z-w],tip=[x-.38*len,h,z+w*.33];
   const edge=[x-.45*len,.006,z+w],tail=[x-len,.015,z];
   m.face([root,edge,tip],'#caffff');
   m.face([root,tip,tail],j%3?'#f3ffff':'#91eef5');
   m.face([tail,tip,edge],'#68dce9');
   m.face([tip,[x-.78*len,h*1.23,z+w*.79],edge],'#ffffff')
  }
  for(let j=0;j<11;j++){
   const x=(m.rand()-.5)*.369,y=.034+m.rand()**2*.146,z=(m.rand()-.5)*.242;
   const r=.01+m.rand()*.018;
   const p=[x-r,y,z],q=[x+r,y,z+r],b=[x+r,y,z-r],tip=[x-.015,y+1.9*r,z];
   m.face([tip,p,q],'#ffffff');m.face([tip,q,b],'#d9faff');
   m.face([tip,b,p],'#f3ffff');m.face([p,q,b],'#85f9ff')
  }
 });
 return m.bake()
}
function wake(scene,ship,b,close){
 if(!b.moving&&!b.wave)return;
 const {pos,scale,yaw}=ship,base=model(pos.x,0,pos.z,scale,yaw);
 if(b.wave)swell.breaker(scene,base,b.wave,spray);
 if(!b.moving)return;
 const {power,length,flow,kick}=b;
 (scene.wakes||(scene.wakes=[])).push({matrix:base,power,length,flow});
 if(b.still)return;
 if(kick<1){
  if(b.origin?.z==null)b.origin={x:pos.x,z:pos.z,yaw};
  const p=b.origin;
  for(let j=0;j<2;j++){
   const t=(kick-.19*j)/(1-.19*j);
   if(t<0)continue;
   const r=.93+(1-(1-t)**2)*((close?1.41:1.92)-.38*j);
   scene.glass('wake/ripple',launch,model(p.x,.018,p.z,scale*r,p.yaw),.94*(1-t*t))
  }
 }
 const impulse=Math.max(0,1-kick*1.63);
 // The first sheet stays attached to the bow. Successive sheets peel
 // outward and aft at the current speed, then flatten into the wake.
 const count=(close?4:2)+(power>.52?2:0);
 const slope=.068+.031*power,reach=Math.min(length-.32,1.14+power*1.85);
 const span=(close?1:1.16)*(.82+.67*power+.46*impulse);
 for(const side of [-1,1])for(let j=0;j<count;j++){
  const phase=flow*.53+side*.071+1;
  const t=j?(phase+(j-1)/(count-1))%1:0;
  const h=j?4*t*(1-t):.81+.19*cos(TAU*phase);
  // Match the wake shader's crest and its slope to keep foam on the lip.
  const d=.107+reach*t,r=Math.sqrt(d);
  const z=.105+.27*r+slope*d+.03*sin(4.3*flow-8*d+side-1);
  const drop=model(.83-d,.012,side*z);
  drop[0]=span*(j?.69+.57*t:1.18);
  drop[2]=-side*drop[0]*(slope+.135/r);
  drop[5]=(.46+1.25*power+impulse)*h*(j?1.04-.85*t:1);
  drop[10]=side*span*(.72+.44*h);
  scene.glass('wake/spray',spray,mul(base,drop),j?h*(.66+.2*power):.86+.12*h)
 }
}
const surf=['#27baff','#ff683f'];
function clash(){
 const m=new Mesh(382);
 m.light(.96,()=>{
  for(let p=0;p<2;p++)for(let j=0;j<32;j++){
   const at=(k,r,h=0)=>[cos(k*PI/32)*r*(p?1:-1),h,sin(k*PI/32)*r*(p?1:-1)];
   const a=j-16,b=a+.98;
   m.face([at(a,.91),at(b,.91),at(b,1,.013),at(a,1,.013)],surf[p]);
   if(j%9<6)m.face([at(a,.987,.014),at(b,.987,.014),at(b,1.018),at(a,1.018)],'#ffffdc')
  }
 });
 return m.bake()
}
function island(scene,v,coast){
 if(!coast.active)return v;
 const {x,z,r}=v,{age,pulse}=coast;
 scene.glass('wave/clash',clash,model(x,.032,z,r*(1.214+.036*pulse)),.84+.13*pulse);
 if(age===1)return v;
 scene.glass('wake/ripple',launch,model(x,.043,z,r*(1.12+.61*age)),.98*(1-age));
 // Resolve the impulse along the camera axes, capped even when following a
 // boat. Only the model moves. Navigation, camera, shore and hitboxes stay put.
 const cam=scene.cam,px=cam.project(x,0,z).scale,k=Math.min(.082*r,5.8/px);
 const dx=k*coast.dx,dz=k*coast.dy/Math.max(.44,sin(cam.pitch));
 scene.refresh=true;
 return {...v,x:x+dx*cos(cam.yaw)+dz*sin(cam.yaw),z:z-dx*sin(cam.yaw)+dz*cos(cam.yaw)}
}
function flatIsland(u,coast,x,y,r){
 const c=u.c;
 c.save();c.translate(x,y);c.scale(1,.48);
 for(let p=0;p<2;p++){
  const start=PI*(p-.5)+.057;
  u.arc(0,0,r*(.584+.016*coast.pulse),.479,surf[1-p],r*.042,start);
  u.arc(0,0,r*(.607+.016*coast.pulse),.479,'#fff8dc',1.6,start)
 }
 if(coast.age<1){
  c.globalAlpha=1-coast.age;u.arc(0,0,r*(.56+.28*coast.age),1,'#edffff',3)
 }
 c.restore()
}
function flatWake(u,b,x,y,z,vx,vy){
 if(!b.moving)return;
 const {power,flow,kick,length}=b,c=u.c;
 const heading=Math.atan2(vy,vx);
 if(kick<1){
  if(b.origin?.y==null)b.origin={x,y};
  const r=z*(.51+.94*(1-(1-kick)**2));
  c.save();c.globalAlpha=.94*(1-kick*kick);
  u.oval(b.origin.x,b.origin.y,r,r*.57,null,'#edffff',3.5);
  u.oval(b.origin.x,b.origin.y,r*.74,r*.42,null,'#adffff',2.5);
  c.restore()
 }
 c.save();c.translate(x,y);c.rotate(heading);
 const span=z*length*.379,width=z*(.29+.307*power);
 c.lineCap='round';
 for(const side of [-1,1]){
  const phase=flow*5+side;
  const edge=t=>side*width*(Math.sqrt(t)+.046*sin(19*t-phase)+.023*sin(37*t-phase*.76));
  // A translucent shoulder under the broken white edge, with a narrow
  // bubble trail between the two arms. Keep the flat chart texture-free.
  let x=.36*z,y=edge(0);
  for(let i=0;i<12;i++){
   const t=i/12,f=(i+1)/12,fade=1-t*t;
   const xx=.36*z-span*f,yy=edge(f),foam=.5+.5*sin(24*t-phase);
   const r=z*(.039+.067*power)*(.63+.53*foam)*(1-.47*t);
   c.globalAlpha=.34*fade;
   u.line(x,y-side*r*.48,xx,yy-side*r*.57,'#77e8f8',r*1.75);
   c.globalAlpha=(.43+.54*foam)*fade;
   u.line(x,y,xx,yy,'#eaffff',.72+r*.53);
   const k=(flow*.42+t+.028*sin(i*3.6+side)+.054*side+1)%1;
   const px=.27*z-k*span,py=edge(k)*(.49+.41*sin(k*11+i+side));
   const bubble=z*(.009+.017*power)*(.53+.68*foam);
   c.globalAlpha=.78*(1-k*k);
   u.dot(px,py,bubble,'#d4ffff');
   if(i%3===0)u.dot(px-2.2*bubble,py+side*bubble,bubble*.58,'#beefff');
   x=xx;y=yy
  }
  if(!b.still)for(let j=0;j<6;j++){
   const t=(flow*.92+j/6+side*.07+1)%1,h=sin(PI*t);
   const splash=.19+.29*power+.22*Math.max(0,1-1.8*kick);
   c.globalAlpha=h;
   u.dot(z*(.4-t*(.46+.42*power)),side*z*(.084+splash*Math.sqrt(t)*(j%2?.68:1)),z*(.012+.017*power)*(.58+.42*h),'#f6ffff')
  }
 }
 c.restore()
}
module.exports={slot,disputed,sample,wake,island,flatIsland,flatWake};
