'use strict';
const {Mesh}=require('./mesh');
const {lightSpace,camera,model,clamp,TAU}=require('./space');
const {claim,blades,orrery,islandModel,tree,boulder,house,palm}=require('./coasts');
const {vessel,wake,bird}=require('./vessels');
const {illuminate,balloons,spray,marineLife}=require('./voyage');
const {beacon}=require('./signals');
const M=require('./sim');
const sin=Math.sin,cos=Math.cos;
function scene(cam,t,key,hero=false){
 const draw=[],motes=[];
 return {cam,key,time:t,hero,sun:lightSpace(hero?9.2:7.8),draw,motes,reefs:[],
  glass(key,build,matrix,opacity){if(opacity>.002)motes.push({key,build,matrix,opacity})},
  put(key,build,matrix,noShade=false,noMirror=false){draw.push({key,build,matrix,noShade,noMirror})}}
}
function port(scene,i,x,z,s,owner=-1,hero=false,body=null){
 const t=scene.time;
 scene.reefs.push([x,z,s]);
 if(body){x=body.x;z=body.z}
 scene.put('isle'+i+(hero?'hero':''),()=>islandModel(i,hero),model(x,0,z,s));
 if(i===2&&scene.key!=='studio')beacon(scene,x,z,s);
 if(i===4)scene.put('sails',blades,model(x-.082*s,.905*s,z+.244*s,s,0,0,t*.82));
 if(i===3)scene.put('orrery',orrery,model(x,1.384*s,z,s,t*.64));
 if(i>=2&&i!==8&&owner>=0)scene.put('claim'+owner,()=>claim(owner),model(x+.505*s,.195*s,z+.268*s,s,-.28));
}
function craft(scene,p,k,x,z,s,rotation,moving,hero=false,seed=0,wave=null){
 const t=(scene.hullTime??scene.time)+seed,k2=k===2||k===3?k-2:k;
 const angle=Math.sin(t*1.3)*.039;
 // The harbor fly-by has no simulation. Match wakes use the ship's live speed.
 if(moving&&scene.hero){const base=model(x,0,z,s,rotation);scene.put('wake',wake,base,true,true);spray(scene,base,hero)}
 scene.put('ship'+p+'/'+k2+(hero?'hero':''),()=>vessel(p,k2,hero),
  model(x,(.017+.028*Math.sin(t*2.05)+(wave?.lift||0))*s,z,s,rotation,
   angle*1.5+(wave?.roll||0),Math.sin(t*1.83)*.034+(wave?.pitch||0)))
}
function gulls(scene,hero=false){
 const t=scene.time;
 for(let j=0;j<(hero?9:6);j++){
  const a=t*(hero?.183:.18)+j*.793+j%3*.9,b=j%3;
  let x=sin(a)*7.8+b*.4,z=cos(a)*3.4-j%2-1,y=.97+.39*b+.23*cos(a*3);
  if(hero){x=sin(a)*9;z=-3-cos(a*.9)*4;y=2.39+b*.51+.54*sin(a*2)}
  const phase=Math.round(sin(t*4.9+j)*2);
  scene.put('gull'+phase,()=>bird(phase*.5),model(x,y,z,hero?.48:.28,a-1.37,0,.17*cos(a)),true,!hero)
 }
}
function clouds(){
 const m=new Mesh(286);
 m.light(.14,()=>{
  for(let i=0;i<13;i++){
   const x=i*4.7-27,y=m.rand()*3+4.5,z=-18-20*m.rand();
   for(let j=0;j<5;j++){
    const r=m.rand()*1.45+.43;
    m.ball(x+j*.96,y+r*.34,z+m.rand()*.7,1.1*r,r*.53,r*.93,j%3?'#fffbea':'#e9f7ff',9,5)
   }
  }
 });return m.bake()
}
function distanceCoast(){
 const m=new Mesh(6081);
 for(let i=0;i<37;i++){
  const a=TAU*i/37,x=sin(a),z=cos(a),d=31+13*m.rand();
  if(z>0)continue;
  const h=m.rand()**1.3*(Math.abs(x)<.22?1.32:5)+1;
  boulder(m,x*d,-.12,z*d,3.2+m.rand()*3.1,h,i%2?'#53859b':'#658abe',7);
  boulder(m,x*(d-1),-.1,z*(d-1),4.5,1.18,'#497f8b')
 }
 return m.bake()
}
function oldTown(){
 const m=new Mesh(114);
 for(let j=0;j<19;j++){
  const ang=j*.129-1.033,d=2.13+.24*sin(ang*4.71),x=d*sin(ang),z=d*cos(ang),h=.34+.26*m.rand();
  boulder(m,x,-.132,z,.511,h,'#c39765',7);
  if(j%4===0)tree(m,x,h*.71,z,1.12+m.rand(),1);
  else house(m,x,h*.52,z,.711+m.rand()*.428,ang,j%3?'#2969a5':'#c75136')
 }
 return m.bake()
}
function fringe(){
 const m=new Mesh(899);
 for(let j=0;j<20;j++){
  const a=j*2.128,w=7.39+.62*m.rand(),x=w*sin(a),z=cos(a)*(5.1+m.rand());
  if(Math.abs(z)>3.73&&Math.abs(x)<2.9)continue;
  const index=j%5;
  boulder(m,x,.017,z,.195+m.rand()*.28,.185+m.rand()*.39,'#6d7783');
  for(let i=0;i<4;i++)boulder(m,x+.55*(m.rand()-.5),.015,z+.74*(m.rand()-.5),.096+.116*m.rand(),.135,'#8a9790');
  if(index===1)palm(m,x,.269,z,1.14)
 }
 return m.bake()
}
function harborView(a){
 const {w,h,t}=a.ui,aspect=clamp(w/h/1.78,.69,1.25);
 const home=a.view==='home',yaw=home?a.lens.orbit||0:0,opening=Math.exp(-t*.98);
 const fly=home?.105*sin(t*.334)-.14*opening:0;
 const f=h*1.207*clamp(Math.sqrt(aspect),.88,1.11),radius=home?7.57+opening*.93+.234*cos(t*.45):8.65;
 const center=home?.659:.54;
 const angle=fly+yaw;
 const cam=camera(w,h,w*center,h*.567,[.53,1.34,2.263],radius,angle,
  .165+.052*cos(t*.295)+(home?a.lens.elevation||0:0)+.031*opening,f);
 const out=scene(cam,t,'harbor',true);illuminate(a,out);
 out.put('haze',distanceCoast,model(0,0,0,1,angle),true);
 out.put('clouds',clouds,model(-.63+sin(t*.079)*4.56,0,0,1,angle),true);
 const cycle=((t*.351)%34),loc=x=>x-cycle<-18?x-cycle+34:x-cycle;
 const near=4.77*aspect**.63;
 for(const [i,at,z,size] of [[0,near,-4.64,2.06],[2,-2.732,-3.49,1.306],[4,near+5.815,-4.1,1.683],[3,16.671,-5.08,1.966],[1,-11.268,-4.864,1.926]]){
  const x=loc(at);if(Math.abs(x)>16.4)continue;
  port(out,i,x,z,size,-1,i===0||i===1);
  if(i===0||i===1)out.put('oldTown',oldTown,model(x,0,z,1,0))
 }
 // The open channel stays clear for a convoy, irrespective of the coast.
 const mainYaw=-.47+.242*sin(t*.371);
 craft(out,0,1,.53+.16*sin(t*.45),2.263+.28*sin(t*.34),1.502,mainYaw,true,true);
 craft(out,0,0,-2.5+.844*cos(t*.346),.076+.114*sin(t*.65),.517,.298,true,false,2);
 craft(out,0,0,8-((t*.79+4.187)%18),-.568+.125*cos(t*.55),.526,3.299,true,false,4);
 if(home){marineLife(out);balloons(out)}
 gulls(out,true);return out
}
const mapKey=(a)=>(a.sim.quick?'quick':'classic')+(M.trio(a.sim)?'-trio':'');
function board(a){
 const g=a.sim,w=a.ui.w,h=a.ui.h,quick=g.quick;
 const aspect=(w-2*a.safe)/(h-a.top-a.bottom),wide=clamp(aspect/1.78,.72,1.5);
 const extent=12.34*(wide>1?wide**.76:1);
 const depth=(quick?6.94:6.76)*(wide<1?1+(1-wide)*1.81:1);
 return M.nodes(g).map((n,i)=>{
  if(M.trio(g)){
   const base=n.type==='base',market=n.type==='market',landmark=i===2?8:i>2?i-1:i;
   const r=base?(quick?.878:.726):market?.474:quick?.711:.552;
   return {x:(n.x-.5)*extent,z:(n.y-.5)*depth+(quick?.42:.16),
    r,height:r*(base?1.837:market?.93:1.71),landmark}
  }
  const x=(n.x-.5)*extent+(quick?0:i===2?-.39:i===4?.39:0);
  const z=(n.y-.5)*depth+(quick?.46:0);
  const r=(quick?[1.054,1.054,.816,.835,.844]:[.922,.922,.623,.616,.646,.644,.644])[i];
  return {x,z,r,height:r*[1.837,1.837,1.709,1.638,1.478,.93,.93][i]}
 })
}
// Tilt up over anything between the lens and the tracked deck. Two
// cylinders approximate each island's shore and towers, even after yaw.
function clearPitch(boat,nodes,yaw,dist,wanted){
 let angle=wanted;
 for(const n of nodes){
  const dx=n.x-boat.pos.x,dz=n.z-boat.pos.z;
  const along=dx*sin(yaw)+dz*cos(yaw),lateral=Math.abs(dx*cos(yaw)-dz*sin(yaw));
  if(along<0||along>dist+n.r||lateral>n.r+.58)continue;
  for(const [r,h] of [[n.r*.53,n.height],[n.r,.41*n.r]]){
   const extra=Math.max(0,lateral-r-.156);
   const strength=clamp(1-extra/.382,0,1);
   if(!strength)continue;
   const inside=Math.sqrt(Math.max(0,r*r-Math.max(0,lateral-.156)**2));
   const distance=Math.max(.11,along-inside);
   if(distance>dist)continue;
   const above=Math.atan2(h+.108,distance);
   angle=Math.max(angle,wanted+(above-wanted)*strength)
  }
 }
 return Math.min(1.302,angle)
}
function chase(a,ships,nodes){
 const {w,h,t}=a.ui,v=a.lens;
 const boat=ships.find(b=>b.s.p===a.side&&b.s.k===v.follow);
 if(!boat){v.follow=null;v.heading=null;return null}
 const dt=clamp(t-(v.followAt??t),0,.36);
 v.followAt=t;
 if(v.heading==null)v.heading=boat.yaw;
 const d=boat.yaw-v.heading;
 v.heading+=Math.atan2(sin(d),cos(d))*(1-Math.exp(-dt*2.94));
 const yaw=v.heading+v.yaw-.367;
 const dist=boat.scale*8.962/v.zoom;
 const minimum=clearPitch(boat,nodes,yaw,dist,clamp(.423+v.tilt,.184,.975));
 const pitch=Math.max(minimum,(v.level||minimum)-dt*1.354);
 v.level=pitch;
 const look=[boat.pos.x,boat.scale*.884,boat.pos.z];
 return camera(w,h,w*.49,h*.461,look,dist,yaw,pitch,h*1.294)
}
function mapCamera(a,nodes){
 const {w,h}=a.ui,g=a.sim,v=a.lens;
 const yaw=v.yaw,pitch=clamp((g.quick?.638:.788)+v.tilt+.18*Math.abs(sin(yaw)),.34,1.366);
 const top=a.top+82,bottom=h-a.bottom-(g.quick?177:156);
 const f=clamp(w*1.443,h*1.615,h*2.92),l=a.safe+17;
 let dist=17,cy=0;
 // Fit the actual tower tops, waterlines and hit labels, including after
 // rotation. Pan and close inspection are applied only after this fit.
 for(let i=0;i<6;i++){
  const cam=camera(w,h,0,0,[0,0,0],dist,yaw,pitch,f);
  let wmax=1,lo=10000,hi=-10000;
  for(let p of nodes){
   const base=cam.project(p.x,0,p.z),peak=cam.project(p.x,p.height,p.z);
   const r=base.scale*p.r;
   wmax=Math.max(wmax,Math.abs(base.x)+r*1.08,Math.abs(peak.x)+.16*r);
   lo=Math.min(lo,peak.y-.01*r,base.y-r*sin(pitch)*1.02-.39*r*cos(pitch));
   hi=Math.max(hi,base.y+r*sin(pitch)*1.12)
  }
  const ratio=Math.max(wmax/(w*.5-l),(hi-lo)/(bottom-top));
  cy=(top+bottom-lo-hi)/2;
  if(Math.abs(ratio-1)<.003||i===5)break;
  dist=clamp(dist*(1+.84*(ratio-1)),10.3,115)
 }
 const zoom=v.zoom,look=[v.x,v.height||0,v.z];
 cy=cy/zoom+(1-1/zoom)*(top+bottom+16)*.5;
 return camera(w,h,w/2,cy,look,dist/zoom,yaw,pitch,f)
}
module.exports={scene,port,craft,gulls,fringe,harborView,board,mapCamera,mapKey,chase,clearPitch};
