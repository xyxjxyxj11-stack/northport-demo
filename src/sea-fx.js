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
const disputed=n=>n.force[0]>0&&n.force[1]>0;
function drive(a,s){
 const g=a.sim,p=g.players[s.p];
 // Mirror navigate()'s speed bonuses. Compress the 1–8x clock separately
 // so a change of wind is still legible during fast-forward.
 const speed=(g.quick?1:s.k%2?23/29:1)*(p.tech>=1?1.15:1)*
  (!g.quick&&g.ports[2].owner===s.p?1.18:1)*(p.boostUntil>g.t?1.7:1);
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
  if(!still)b.flow+=dt*(.85+.89*drivePower)*rate;
  b.length=1.69+(1.36+2.37*drivePower)*Math.min(1,b.kick*1.74)*rate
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
 // Faceted drops grouped into plumes. One cached geometry, no particle pool.
 m.light(.94,()=>{
  for(let j=0;j<13;j++){
   const x=(m.rand()-.5)*.34,y=m.rand()**2*.186,z=(m.rand()-.5)*.223;
   const r=.011+m.rand()*.026;
   const tip=[x-.011,y+1.97*r,z],base=[x,y-r,z];
   const a=[x-r,y,z],b=[x+r,y,z+r],c=[x+r,y,z-r];
   for(const [p,q] of [[a,b],[b,c],[c,a]]){
    m.face([tip,p,q],'#f2fffc');m.face([base,p,q],'#a0faff')
   }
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
 const count=(close?4:2)+(power>.52?2:0);
 for(const side of [-1,1])for(let j=0;j<count;j++){
  const t=(flow*1.53+j/count+side*.071+1)%1,h=4*t*(1-t);
  const height=(.06+.428*power+.32*impulse)*(j%2?.65:1);
  const spread=.302+.69*power+.45*impulse;
  const size=(close?.88:1.18)*(.53+.67*power+impulse)*(.6+.43*h);
  const x=j%2?.67-t*(1.02+power):.89-t*.57;
  const drop=model(x,.008+h*height,side*(.216+spread*t),size,side*t,0,(1-2*t)*.57);
  scene.glass('wake/spray',spray,mul(base,drop),Math.min(1,h*1.7))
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
 const span=z*length*.418,width=z*(.32+.28*power);
 for(const side of [-1,1]){
  for(let i=0;i<11;i++){
   const t=i/11,f=(i+1)/11,edge=k=>side*width*Math.sqrt(k);
   const ink=i%3?'#d9ffff':'#98f8ff';
   c.globalAlpha=.92*(1-t*t);
   const r=span*(.006+.011*power)*(1.12-t);
   u.line(.31*z-t*span,edge(t),.31*z-f*span,edge(f),ink,1.56+r);
   const k=(flow*.86+t)%1;
   c.globalAlpha=.75*(1-k);
   u.oval(.23*z-k*span,edge(k)*(.55+.5*sin(k*13+i)),z*(.055+.069*power),z*(.021+.04*power),'#b9f8ff')
  }
  if(!b.still)for(let j=0;j<6;j++){
   const t=(flow*1.45+j/6)%1;
   const splash=.17+.19*power+.24*Math.max(0,1-1.8*kick);
   c.globalAlpha=sin(PI*t);u.dot(z*(.37-t*.55),side*z*(.124+splash*t*(j%2?.65:1)),z*(.018+.024*power),'#efffff')
  }
 }
 c.restore()
}
module.exports={slot,disputed,sample,wake,island,flatIsland,flatWake};
