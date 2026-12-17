'use strict';
// World coordinates use +Y up, +Z towards the starting camera. The exact
// same projection drives the GPU, labels, touch picking and pinch gestures.
const {clamp}=require('./sim');
const TAU=Math.PI*2, sin=Math.sin, cos=Math.cos;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const norm=a=>{let l=Math.hypot(...a)||1;return a.map(v=>v/l)};
const id=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function model(x=0,y=0,z=0,scale=1,yaw=0,rx=0,rz=0){
 const ca=cos(yaw),sa=sin(yaw),ct=cos(rx),st=sin(rx),cb=cos(rz),sb=sin(rz),s=scale;
 return new Float32Array([
 s*(ca*cb+sa*st*sb),s*ct*sb,s*(ca*st*sb-sa*cb),0,
 s*(sa*st*cb-ca*sb),s*ct*cb,s*(ca*st*cb+sa*sb),0,
 s*sa*ct,-s*st,s*ca*ct,0,x,y,z,1]);
}
function mul(a,b){
 let m=new Float32Array(16);
 for(let j=0;j<16;j+=4)for(let i=0;i<4;i++)m[i+j]=a[i]*b[j]+a[i+4]*b[j+1]+a[i+8]*b[j+2]+a[i+12]*b[j+3];
 return m
}
const transform=(m,x,y,z)=>[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
function camera(w,h,cx,cy,look,dist,yaw,pitch,f){
 const right=[cos(yaw),0,-sin(yaw)],back=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)],up=cross(back,right);
 const eye=look.map((v,i)=>v+dist*back[i]),a=2*f/w,b=2*f/h,ox=cx*2/w-1,oy=1-2*cy/h;
 const near=.14,far=140,Z=(far+near)/(far-near),W=-2*near*far/(far-near);
 const matrix=new Float32Array(16);
 for(let i=0;i<4;i++){
  const r=i===3?-dot(right,eye):right[i],u=i===3?-dot(up,eye):up[i],d=i===3?dot(back,eye):-back[i];
  matrix.set([r*a+ox*d,u*b+oy*d,d*Z+(i===3?W:0),d],i*4)
 }
 function project(x,y,z){
  const p=x-eye[0],q=y-eye[1],r=z-eye[2];
  const depth=-back[0]*p-back[1]*q-back[2]*r,scale=f/Math.max(.01,depth);
  return {x:cx+scale*(right[0]*p+right[2]*r),y:cy-scale*(up[0]*p+up[1]*q+up[2]*r),scale,depth}
 }
 const rays=[right.map(v=>v/a),up.map(v=>v/b),back.map((v,i)=>-v-right[i]*ox/a-up[i]*oy/b)];
 function sea(x,y){
  const sx=2*x/w-1,sy=1-2*y/h;
  const d=rays[2].map((v,i)=>v+sx*rays[0][i]+sy*rays[1][i]);
  const n=eye[1]/Math.max(.01,-d[1]);
  return [eye[0]+d[0]*n,0,eye[2]+d[2]*n]
 }
 return {w,h,cx,cy,eye,rays,project,sea,matrix,yaw,pitch,look,dist,f}
}
const light=norm([-.68,1.1,.44]);
function lightSpace(size,offset=[0,0,0]){
 const side=norm(cross([0,1,0],light)),top=cross(light,side);
 const m=id();
 for(let j=0;j<4;j++){
  const value=(v)=>j===3?-dot(v,offset):v[j];
  m[j*4]=value(side)/size;m[j*4+1]=value(top)/size;m[j*4+2]=-value(light)/(size*1.6)
 }
 return m
}
function random(seed){
 let z=seed>>>0;return ()=>{z=(Math.imul(1664525,z)+1013904223)>>>0;return z/4294967296}
}
module.exports={TAU,clamp,sub,dot,cross,norm,model,id,mul,transform,light,lightSpace,camera,random};
