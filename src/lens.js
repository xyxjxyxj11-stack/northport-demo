'use strict';
const {clamp}=require('./space');
const {Renderer}=require('./renderer');
const {harborView}=require('./archipelago');
const defaults=()=>({yaw:0,tilt:0,zoom:1,x:0,z:0,height:0,follow:null,heading:null,level:null});
function lens(){return {...defaults(),fleet:[],stamp:null}}
function active(a){return a.view==='battle'&&!a.aim&&!a.overlay&&!a.pending&&!a.offline&&!a.status?.paused&&a.cam}
function reset(a){Object.assign(a.lens,defaults());a.dirty=true}
function bounds(v){
 const q=clamp((v.zoom-1)*1.65,0,1);
 v.x=clamp(v.x,-5.25*q,5.25*q);v.z=clamp(v.z,-3.32*q,3.32*q)
}
function zoom(a,value,x,y,focus=null){
 if(!active(a))return;
 const v=a.lens,c=a.cam,before=v.zoom;
 v.zoom=clamp(value,1,v.follow!=null?1.74:3.33);
 if(v.follow!=null){a.dirty=true;return}const k=1-before/v.zoom;
 if(v.zoom===1){v.x=0;v.z=0;v.height=0}
 else if(focus){v.x=focus.x;v.z=focus.z;v.height=focus.height||0}
 else if(Number.isFinite(x)&&Number.isFinite(y)){
  const p=c.sea(x,y);v.x+=(p[0]-v.x)*k;v.z+=(p[2]-v.z)*k
 }
 bounds(v);a.dirty=true
}
function gesture(a,kind,x,y,zone){
 const u=a.ui;
 if(u.stage){
  const q=u.stage;
  if(kind==='down'&&Math.hypot(x-q.x,y-q.y)<q.size*.48&&(!zone||zone.id==='fold'))a.inspect={x,y,yaw:u.studioYaw};
  if(kind==='cancel')a.inspect=null;
  if(a.inspect){
   const b=a.inspect;
   if(kind==='move'&&Math.hypot(x-b.x,y-b.y)>7)b.turn=true;
   if(kind==='up')a.inspect=null;
   if(b.turn){u.studioYaw=b.yaw-(x-b.x)*.012;a.down=null;a.hover=null;a.dirty=true;return true}
  }
 }else a.inspect=null;
 if(a.view==='home'&&!a.overlay&&a.renderer&&!a.disable3d&&!a.renderer.lost){
  const v=a.lens;
  if(kind==='down'&&!zone)a.dragHome={x,y,orbit:v.orbit||0,h:v.elevation||0};
  if(kind==='cancel'||kind==='up')a.dragHome=null;
  if(kind==='move'&&a.dragHome){
   const b=a.dragHome;
   v.orbit=clamp(b.orbit+(b.x-x)*.0054,-1.73,1.73);
   v.elevation=clamp(b.h+(y-b.y)*.0021,-.13,.39);a.dirty=true;return true
  }
 }else a.dragHome=null;
 if(kind==='cancel'||!active(a)){a.dragSea=null;return false}
 const v=a.lens;
 if(kind==='down'){
  a.dragSea=!zone||/^(port|fleet)\d+$/.test(zone.id)?{x,y,pan:v.zoom>1.04&&v.follow==null,camera:a.cam,px:v.x,pz:v.z,yaw:v.yaw,tilt:v.tilt,drag:false}:null;
  return false
 }
 const start=a.dragSea;
 if(!start)return false;
 const dx=x-start.x,dy=y-start.y;
 if(kind==='move'&&Math.hypot(dx,dy)>8)start.drag=true;
 if(start.drag){
  if(start.pan){
   const c=start.camera,p0=c.sea(start.x,start.y),p1=c.sea(x,y);
   v.x=start.px+p0[0]-p1[0];v.z=start.pz+p0[2]-p1[2];bounds(v)
  }else{
   v.yaw=start.yaw-dx*.0063;v.tilt=clamp(start.tilt+dy*.0037,-.306,.559)
  }
  a.down=null;a.hover=null;a.dirty=true
 }
 if(kind==='up')a.dragSea=null;
 return start.drag
}
function pinch(a,phase,x,y,d){
 if(phase==='end'){a.pinch=null;return}
 if(!active(a))return;
 const v=a.lens;
 if(!a.pinch){a.pinch={d,zoom:v.zoom};a.down=null;a.dragSea=null}
 const at=a.coords(x,y);
 zoom(a,a.pinch.zoom*d/Math.max(1,a.pinch.d),at[0],at[1])
}
function display(a,scene){
 if(a.disable3d||!a.kit.surface)return false;
 try{
  if(!a.renderer){
   const off=a.kit.surface();
   if(!off||off===a.kit.canvas)throw Error('No secondary canvas');
   a.renderer=new Renderer(off)
  }
  const r=a.renderer,u=a.ui;
  const scale=Math.min(a.ratio,1712/u.w,1060/u.h);
  r.resize(Math.round(u.w*scale),Math.round(u.h*scale));
  if(!r.render(scene))return false;
  u.c.drawImage(r.canvas,0,0,u.w,u.h);
  u.live=!a.disableStudio;
  return true
 }catch(e){
  a.disable3d=true;
  if(typeof console!=='undefined')console.warn('3D unavailable, loading classic chart',e.message);
  return false
 }
}
function harbor(a){
 if(a.disable3d||!a.kit.surface)return false;
 return display(a,harborView(a))
}
module.exports={active,reset,lens,zoom,gesture,pinch,display,harbor};
