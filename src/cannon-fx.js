'use strict';
const {clamp,TAU,C}=require('./paint');
const {STEP,NAMES}=require('./sim');
const {FLIGHT,left,validAim}=require('./cannon');
const {project}=require('./cannon-aim');
const {still}=require('./wave-view');
const {sin,cos,PI}=Math;
const unit=t=>clamp(t,0,1);
const active=a=>a.view==='battle'&&a.sim&&!a.sim.end&&a.sim.cannonEnabled!==false;
const waiting=a=>a.hidden||a.offline||a.pending||a.waitSeaFrame||a.status?.paused;
const point=q=>Number.isFinite(q?.x)&&Number.isFinite(q.y)&&(q.depth==null||q.depth>.2);
const flame=['#f05b18','#ffab22','#ffef89'];

// Keep presentation state outside the saved match. Restoring a snapshot can
// continue a shell in flight, but cannot replay its muzzle flash or old hits.
function seed(a){
 const g=a.sim,old=a.cannonScene;
 const same=old&&old.round===a.roundId&&old.side===a.side;
 a.cannonScene={round:a.roundId,side:a.side,clock:g?.t||0,last:a.time,boats:[],
  players:g?.players.map((p,i)=>({
   seen:Math.max(same?old.players[i]?.seen||0:0,p.impact?.id||0),
   restored:p.shot?.id||0,age:Infinity
  }))||[]}
}
function sample(a){
 const g=a.sim;
 if(a.cannonScene?.round!==a.roundId||a.cannonScene?.side!==a.side)seed(a);
 const f=a.cannonScene,paused=waiting(a)||a.paused?.(),rate=a.speed||1;
 const dt=paused||f.paused?0:Math.max(0,a.time-f.last);
 f.last=a.time;f.paused=paused;
 if(waiting(a))return;
 // Interpolate no farther than one server tick. Only an authoritative
 // impact can end the flight, even on a delayed connection.
 const now=clamp(f.clock+dt*rate,g.t,g.t+STEP);
 for(let p=0;p<g.players.length;p++){
  const state=f.players[p],hit=g.players[p].impact;
  if(hit&&hit.id>state.seen&&hit.by===p&&hit.at<=g.t){
   state.seen=hit.id;state.hit=hit;state.age=(now-hit.at)/rate;
   const boat=hit.k>=0&&f.boats[(hit.victim??1-p)*4+hit.k];
   state.boat=boat?{...boat}:null
  }else if(state.hit){
   state.age+=Math.max(0,now-f.clock)/rate;
   if(state.age>=2.15)state.hit=state.boat=null
  }
 }
 f.clock=now;
 return f
}

// A ship can berth well away from the simulation's island centre. Remember
// its last *world* position, so a rotating camera still follows the wreck.
function remember(a,b,f){
 const fleet=a.map?.ships||a.lens?.flat?.fleet;
 if(!fleet)return;
 const scale=a.cam?0:b.unit*.45;
 for(const row of fleet)if(row){
  const {s,pos,yaw}=row,id=s.p*4+s.k;
  const v=f.boats[id]||(f.boats[id]={});
  v.x=pos.x;v.z=pos.z;v.yaw=yaw;v.scale=row.scale;v.flat=scale;
  v.face=s.face;v.time=a.sim.t
 }
}
function location(a,b,state){
 const {hit:h,boat:v}=state;
 if(v&&h.at-v.time<1){
  if(a.cam&&!v.flat){
   const q=a.cam.project(v.x,0,v.z);
   return {...q,size:clamp(q.scale*v.scale*2.25,38,155),flip:cos(v.yaw-a.cam.yaw)<0}
  }
  if(!a.cam&&v.flat===b.unit*.45){
   const size=b.unit*(h.k%2?.54:.45);
   return {x:v.x*v.flat,y:v.z*v.flat*.85+size*.24,size,flip:v.face<0}
  }
 }
 return project(a,b,h.hitX,h.hitY)
}

// A small radial burst of hot gas followed by embers on ballistic paths.
// Their velocities depend only on the index, never on the simulation RNG.
function burst(u,t,size){
 const c=u.c,r=unit(t*2.64),fire=unit(t*1.92);
 c.save();
 // Dark powder drifts above the blast as the lower rim lights up.
 for(let i=0;i<8;i++){
  const k=unit((t-i*.012)*1.18),x=size*(.41*sin(i*2.42)+.34*k);
  const y=-size*(.08+.26*cos(i*1.73)+1.24*k),d=size*(.14+.22*k+.04*(i%3));
  c.globalAlpha=.58*sin(PI*k);
  u.dot(x,y,d,i%2?'#39333a':'#3a4650');
  u.dot(x-d*.14,y-d*.28,d*.82,'#687482')
 }
 if(fire<1){
  c.globalAlpha=1-fire*fire;
  u.glow(0,0,size*(1.56+fire),'#ffad4a');
  for(let j=0;j<3;j++){
   for(let i=0;i<7;i++){
    const a=i*TAU/7+.18*j,spread=size*(.18+.32*fire)*(1-j*.17);
    const x=cos(a)*spread,y=sin(a)*spread-t*size*.65;
    u.dot(x,y,size*(.32+.08*sin(i*3.72)-.045*j)*(1-.56*fire),flame[j])
   }
  }
 }
 if(r<1){
  c.globalAlpha=1-r*r;
  for(let i=0;i<9;i++){
   const a=i*TAU/9,d=size*(.79+.53*r)*(i%2?.73:1);
   u.path([0,0,d*cos(a-.18)*.39,d*sin(a-.18)*.39,d*cos(a),d*sin(a),d*cos(a+.18)*.39,d*sin(a+.18)*.39],i%2?'#ffe06a':'#fffcd3')
  }
  u.dot(0,-size*.13*r,size*(.31-.18*r),'#fffde1')
 }
 for(let i=0;i<16;i++){
  const k=unit(t*(1.07+i%4*.2)),dx=sin(i*13.67)*size,dy=(.38+.19*(i%5))*size;
  if(k<.1||k>=1)continue;
  const x=dx*1.27*k,y=-4*dy*k*(1-k)+size*k*.18;
  c.globalAlpha=(1-k*k)*.94;
  u.line(x-dx*.09,y+dy*(.31-.62*k),x,y,'#ff812a',3.2*(1-k)+1);
  u.dot(x,y,2.25*(1-k)+.65,i%3?'#fff8bd':'#ffce37')
 }
 c.restore()
}
// The tail is the last part of the same parabola, drawn as a tapered
// quadratic ribbon. Its length is capped in screen space on close cameras.
function tracer(u,t,x,y,dx,dy,lift){
 const c=u.c,vy=dy+4*lift*(2*t-1),dt=Math.min(t,.16,86/(Math.hypot(dx,vy)||1));
 const sx=-dx*dt,sy=-vy*dt+4*lift*dt*dt,d=Math.hypot(sx,sy);
 if(d<1)return;
 const nx=-sy/d,ny=sx/d,px=x+sx*.5,py=y-vy*dt*.5;
 for(let i=0;i<3;i++){
  const width=(i===0?11:i===1?6:3)*Math.min(1,d/18),wx=nx*width,wy=ny*width;
  c.globalAlpha=i===0?.32:1;
  c.beginPath();c.moveTo(x+sx,y+sy);
  c.quadraticCurveTo(px+wx*.23,py+wy*.23,x+wx,y+wy);
  c.lineTo(x-wx,y-wy);c.quadraticCurveTo(px-wx*.23,py-wy*.23,x+sx,y+sy);
  u.fill(i===0?'#ff6316':i===1?'#ff9e14':'#fffbd1',i===1?'#ff7121':null,1.4)
 }
 // Embers separate from the fuse, cool and fall. No per-frame particle list.
 for(let i=0;i<6;i++){
  const k=(i*.618+t*6)%1,q=k*dt*1.1;
  if(q>t)continue;
  const drift=(i%2?1:-1)*(6+i*2)*k;
  const ex=x-dx*q+nx*drift,ey=y-vy*q+4*lift*q*q+ny*drift+10*k*k;
  c.globalAlpha=1-k*k;
  u.line(ex+sx*.055,ey+sy*.055,ex,ey,i%2?'#ffc042':'#fff8bd',2.7-1.6*k)
 }
}
function flight(a,b,f){
 const p=a.side,g=a.sim,s=g.players[p].shot;
 // Never inspect the opponent's coordinates. This boundary also applies to
 // local matches, where the AI's complete order exists in the same process.
 if(!s||s.by!==p||!left(g,p)||!validAim(s.x,s.y))return;
 const target=project(a,b,s.x,s.y);
 if(!point(target))return;
 const u=a.ui,c=u.c,t=unit((f.clock-s.fired)/FLIGHT),quiet=still(a);
 c.save();
 const r=quiet?16:22-10*t;
 u.oval(target.x,target.y,r,r*.58,null,'#70401e',4);
 u.oval(target.x,target.y,r,r*.58,null,'#ffe690',2);
 u.diamond(target.x,target.y,3,'#fff5c6');
 if(!quiet){
  const n=a.map?.nodes[p],port=b.points[p];
  const start=n?a.cam.project(n.x,n.r*.86,n.z):{x:port.x,y:port.y-port.size*.19};
  if(point(start)){
   const dx=target.x-start.x,dy=target.y-start.y;
   const lift=Math.min(u.h*.29,Math.max(64,Math.hypot(dx,dy)*.33),Math.max(36,start.y+dy*.5-a.top-145));
   const x=start.x+dx*t,y=start.y+dy*t-4*lift*t*(1-t);
   if(t<.19&&s.id!==f.players[p].restored){
    c.save();c.translate(start.x,start.y);burst(u,t/.19,44);c.restore()
   }
   tracer(u,t,x,y,dx,dy,lift);
   c.globalAlpha=1;c.translate(x,y);
   u.glow(0,0,32,'#ffba36');
   u.dot(0,0,10.8,'#f27716');
   u.dot(0,0,8,'#172a3a','#fff0aa',2);
   u.dot(-2,-2.5,3,'#7a96a7');u.dot(-3,-3,1.45,'#f5ffff')
  }
 }
 c.restore()
}

// A low pressure front travels out across the surface. The hot reflection
// fades sooner than the broken white crests on the front edge.
function pressure(u,t,size,hot){
 const k=t/.62;if(k>=1)return;
 const c=u.c,r=size*(.12+1.17*k*(2-k));
 c.save();c.scale(1,.36);
 c.globalAlpha=.62*(1-k)*(1-k);
 u.dot(0,0,r,hot?'#ff8729':'#004d72',hot?'#ffeb96':'#6afaff',7);
 c.globalAlpha=.92*(1-k*k);
 for(let i=0;i<7;i++){
  const start=i*TAU/7+.1*sin(i*24);
  u.arc(0,0,r*(1.03+.056*sin(i*15)),.084+.029*cos(i*3),i%2?'#ebffff':'#a2ffff',5-3*k,start)
 }
 c.restore()
}
// Only after a confirmed hit, connect the chart point to the visible hull
// with a very short spray. Distant berths get a local ripple, never a beam
// across the map. Neither end changes the simulated impact or the camera.
function contact(u,x,y,size,t){
 const d=Math.hypot(x,y);
 if(d<size*.3||t>=.46)return;
 const c=u.c,k=unit(t/.31),r=5+34*t*(2-t);
 c.save();c.globalAlpha=1-(t/.46)**2;
 u.oval(x,y,r,.46*r,'rgba(8,100,158,.55)','#fff9c1',2.6);
 if(k<1&&d<Math.min(132,size*2.55)){
  const nx=-y/d,ny=x/d;
  c.globalAlpha=1-k*k;
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(.46*x,.46*y-3,0,0);
  u.fill(null,'#28c9e9',10-6*k);u.fill(null,'#fffce2',4.5-3*k);
  for(let i=0;i<9;i++){
   const f=(i+.5)/9,v=sin(i*4.1)*(3+14*k);
   const px=x*f+nx*v,py=y*f+ny*v-(4+i%3*4)*4*k*(1-k);
   u.line(px+x*.075,py+y*.075+2,px,py,i%3?'#e1ffff':'#ffdf69',3-1.5*k)
  }
 }
 c.restore()
}
function splinters(u,t,size){
 const k=(t-.024)/.62;if(k<=0||k>=1)return;
 const c=u.c;c.save();
 c.globalAlpha=1-k*k;
 for(let i=0;i<6;i++){
  const dx=size*(i%2?-1:1)*(1.04+.41*sin(7.6*i)),h=size*(.34+i%3*.26);
  const x=dx*(.35+k),y=-h*4*k*(1-k)+size*(.13*k-.08);
  const tx=dx*.09,ty=h*.36*(2*k-1);
  u.line(x-tx,y-ty,x,y,'#f8851b',3.6*(1-k)+.65);
  u.line(x-tx*.45,y-ty*.45,x,y,'#fff7ae',2.5*(1-k)+.55)
 }
 c.restore()
}
function splash(u,t,size){
 const c=u.c;c.save();
 for(let i=0;i<3;i++){
  const k=(t-i*.13)/1.12;if(k<0||k>=1)continue;
  const r=size*(.22+1.28*(1-(1-k)**2));
  c.globalAlpha=1-k*k;
  u.oval(0,0,r,r*.36,null,i===1?'#65e4fa':'#ecffff',3.8-2*k)
 }
 // Curved jets split into foam as they fall away from the column.
 for(let i=0;i<7;i++){
  const band=Math.floor((i+1)/2),k=unit((t-.017*band)/(.67-.025*band)),h=4*k*(1-k);
  if(!h)continue;
  const x=size*(.05+.22*band)*(.36+1.2*k),y=-size*h*(1.56-.28*band+.087*sin(i*15));
  const w=size*(.08+.1*h);
  c.save();c.scale(i%2?-1:1,1);c.globalAlpha=1-k*k;
  c.beginPath();c.moveTo(x*.18-w,2);
  c.quadraticCurveTo(x*.39-w,y*.62,x-.67*w,y+w*.53);
  c.quadraticCurveTo(x+.3*w,y-.6*w,x+w*.69,y+w*.44);
  c.quadraticCurveTo(x*.68+w*.41,y*.52,x*.45+1.3*w,2);
  u.fill(i%2?'#0aa8d6':'#44cfe8','#a0f7ff',1.75);
  for(let j=0;j<3;j++){
   const r=w*(.42+.09*j);
   u.dot(x+(j-1)*.56*w,y+w*.28*(1-j%2),r,j===1?'#ffffff':'#c4ffff')
  }
  u.path([x*.36,0,x-w*.32,y*.84,x+w*.23,y*.97,x+.25*w,y*.64],'#d6ffff');
  c.restore()
 }
 if(t<.92){
  c.globalAlpha=1-t/.92;
  for(let i=0;i<15;i++){
   const x=size*(i/7-1)*(.32+.41*t),r=size*(.046+.048*cos(i*7.32)**2);
   u.oval(x,r*.83*sin(i*4),r*1.64,r,i%3?'#e1ffff':'#93eefa')
  }
 }
 for(let i=0;i<16;i++){
  const k=t/(.56+.095*(i%5)),dx=sin(i*6.819)*size*1.53;
  if(k>1.26)continue;
  if(k>=1){
   c.globalAlpha=1-(k-1)/.26;
   u.oval(dx,0,2+21*(k-1),1+8*(k-1),null,'#cefaff',1.6);
   continue
  }
  const h=size*(.56+i%4*.33),x=dx*k,y=-h*4*k*(1-k);
  c.globalAlpha=1-.32*k*k;
  u.line(x-dx*.027,y+.108*h*(1-2*k),x,y,'#95f4ff',3.1);
  u.dot(x,y,1.8,'#fff')
 }
 c.restore()
}
function sink(u,h,q,age){
 const c=u.c,t=unit(age/1.05),d=q.size||56,img=u.img?.ships;
 if(t>=1||!img)return;
 // Clip the existing ship art to a foaming waterline. Drawing it directly
 // keeps the 3D HUD's sprite queue and the fleet hitboxes untouched.
 const frame=(img.naturalWidth||img.width)/3;
 c.save();c.beginPath();c.rect(-d,-d*1.42,2*d,1.46*d);c.clip();
 c.scale((q.flip??!h.by)?-1:1,1);c.translate(d*t*.1,d*(.98*t*t-.026*sin(PI*t)));
 c.rotate(t*.86);c.globalAlpha=unit((1-t)*4);
 if(h.victim===2&&'filter' in c)c.filter='hue-rotate(70deg)';
 c.drawImage(img,h.k%2*frame+1,((h.victim??1-h.by)%2)*frame+1,frame-2,frame-2,-d*.5,-d*.87,d,d);
 c.restore()
}
function impact(a,b,state){
 const {hit:h,age:t}=state;
 if(!h||t>1.58)return;
 const u=a.ui,c=u.c,hit=h.k>=0;
 const end=project(a,b,h.x,h.y),q=hit?location(a,b,state):end;
 if(!point(q))return;
 const size=clamp((q.size||62)*.82,42,82);
 c.save();c.translate(q.x,q.y);
 if(still(a)){
  const ink=hit?'#ffb674':'#c5ffff';
  u.oval(0,0,24,10,null,ink,3);u.sym(hit?'x':'drop',0,-11,23,ink)
 }else if(hit){
  pressure(u,t,size,true);
  sink(u,h,q,t);
  if(t<.95){c.save();c.translate(0,-size*.24);burst(u,t/.95,size);c.restore()}
  if(t<.46&&point(end))contact(u,end.x-q.x,end.y-q.y,size,t);
  splinters(u,t,size);
  if(t>.17)splash(u,t-.17,size*.56)
 }else{
  pressure(u,t,size,false);splash(u,t,size)
 }
 c.restore()
}
function world(a,b){
 if(!active(a))return;
 const f=sample(a);if(!f)return;
 if(a.sim.players.some(p=>p.shot))remember(a,b,f);
 flight(a,b,f);
 for(const state of f.players)impact(a,b,state)
}

// The alert is deliberately screen-aligned and never registers touch zones.
// In a quiz the fold region is the strip to the left of the question panel.
function lane(a){
 const u=a.ui,pad=(a.safe||0)+12,top=a.top||0;
 if(a.overlay==='quiz'){
  const fold=u.zones.find(z=>z.id==='fold');
  const w=(fold?.w||u.w*.23)-pad-12;
  // Leave room for foam above the card during a simultaneous wave.
  return {x:pad+w/2,y:Math.max(top+37,a.waveTransform?82:0),w,stack:true}
 }
 if(a.overlay){
  const close=u.zones.find(z=>z.id==='close');
  if(close){
   const space=u.stage?u.stage.x*2:u.w-close.x-59;
   if(space-pad>140)return {x:(space+pad)/2,y:top+39,w:space-pad-15,stack:true};
   const y=close.y+23,l=space+242,r=Math.min(close.x-8,u.w-pad-(y<top+92?a.extra||0:0));
   return {x:(l+r)/2,y,w:r-l}
  }
 }
 const note=!a.sim.quick&&!a.overlay&&a.note?.until>a.time;
 // Classic mode reserves the centre for the Northport supply countdown.
 // This fixed position depends only on HUD geometry, never the shot.
 if(!a.sim.quick)return {x:pad+190,y:top+(note?152:98),w:228,stack:true};
 return {x:u.w/2,y:top+98,w:u.w-2*pad-132}
}
function badge(u,x,y,w,msg,alarm,timer){
 const edge=alarm?'#ffb990':C.aqua,red=alarm?'#9f3426':'#086471';
 const icon=w>=193,h=36;
 if(!icon&&timer)msg=msg.replace('后落弹','');
 u.shape(x-w/2,y-h/2+2,w,h,9,'rgba(3,19,31,.67)');
 u.shape(x-w/2,y-h/2,w,h,9,u.color(y-18,h,red,alarm?'#52212b':'#082c43'),edge,1.5);
 if(icon){
  const cx=x-w/2+21;
  if(alarm){
   u.path([cx,y-11,cx+11,y+9,cx-11,y+9],'#ffe2a4');
   u.text('!',cx,y+1,16,'#721f1f')
  }else u.sym(timer?'anchor':'flag',cx,y,19,edge)
 }
 u.text(msg,x+(icon?12:0),y-1,18,'#fff9e8','center',true,w-(icon?48:16))
}
function alert(a){
 if(!active(a))return;
 const f=sample(a);if(!f)return;
 if(!a.sim.players.some((p,i)=>p.shot||f.players[i].hit))return;
 const trio=a.sim.players.length===3;
 const data=[];
 for(const p of [...a.sim.players.keys()].filter(p=>p!==a.side).concat(a.side)){
  const enemy=p!==a.side,time=Math.ceil(left(a.sim,p)),h=f.players[p].hit;
  const who=enemy?(trio?NAMES[p]:'敌方'):'我方';
  if(time)data.push([who+'开炮 · '+time+' 秒后落弹',enemy,true]);
  else if(trio&&h){
   const victim=h.victim===a.side?'我方':NAMES[h.victim];
   data.push([h.k<0?who+'炮击落空':who+'击沉'+victim+'第'+(h.k+1)+'队',h.victim===a.side,false])
  }else if(h)data.push([h.k<0?who+'炮击落空':enemy?'我方第 '+(h.k+1)+' 队被击沉':'击沉敌方第 '+(h.k+1)+' 队',enemy&&h.k>=0,false])
 }
 if(!data.length)return;
 const {x,y,w,stack}=lane(a),n=data.length,width=Math.min(244,stack?w:(w-8*(n-1))/n);
 const c=a.ui.c;c.save();
 for(let i=0;i<data.length;i++){
  const dx=stack?0:(i-(n-1)/2)*(width+8);
  badge(a.ui,x+dx,y+(stack?i*41:0),width,...data[i])
 }
 c.restore()
}
module.exports={seed,world,alert};
