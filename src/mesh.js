'use strict';
const {TAU,model,mul,sub,cross,norm,transform,id,random}=require('./space');
const swatches=new Map();
function rgb(col,k=1){
 if(typeof col==='string'){
  if(!swatches.has(col)){
   const n=parseInt(col.replace('#',''),16);
   swatches.set(col,[(n>>16)/255,(n>>8&255)/255,(n&255)/255])
  }
  col=swatches.get(col)
 }
 return k===1?col:col.map(v=>v*k)
}
const circle=(n,x,y,z,r,rz=r,off=0)=>Array.from({length:n},(_,i)=>{
 const a=i*TAU/n+off;return [x+Math.sin(a)*r,y,z+Math.cos(a)*rz]
});
function rect(x,y,z,w,d,b=0){
 const a=w/2,c=d/2;b=Math.min(a*.9,c*.9,b);
 const p=b>0?[[-a+b,c],[a-b,c],[a,c-b],[a,-c+b],[a-b,-c],[-a+b,-c],[-a,-c+b],[-a,c-b]]:[[-a,c],[a,c],[a,-c],[-a,-c]];
 return p.map(([l,k])=>[x+l,y,z+k])
}
// Build a complete island or vessel into a single draw call. Meshes use
// flat normals so overlapping stone, wood, sails and foliage stay legible.
class Mesh{
 constructor(seed=17){this.data=[];this.matrix=id();this.rand=random(seed);this.glow=0}
 point(v){return transform(this.matrix,...v)}
 group(x,y,z,scale,yaw,draw,rx=0,rz=0){
  const prev=this.matrix;this.matrix=mul(prev,model(x,y,z,scale,yaw,rx,rz));draw(this);this.matrix=prev;
 }
 face(points,color,flutter=null){
  const pts=points.map(v=>this.point(v)),p=pts[0];
  const n=norm(cross(sub(pts[1],p),sub(pts[2],p))),c=rgb(color);
  const put=i=>{const v=pts[i];this.data.push(v[0],v[1],v[2],n[0],n[1],n[2],c[0],c[1],c[2],flutter?flutter[i]:0,this.glow)};
  for(let j=1;j<pts.length-1;j++){put(0);put(j);put(j+1)}
 }
 strip(a,b,col,variation=0){
  for(let i=0;i<a.length;i++){
   const j=(i+1)%a.length;
   const color=typeof col==='function'?col(i):col;
   this.face([a[i],a[j],b[j],b[i]],variation?rgb(color,1+(this.rand()-.5)*variation):color)
  }
 }
 box(x,y,z,w,h,d,col,bevel=0,cap=col){
  const a=rect(x,y-h/2,z,w,d,bevel),b=rect(x,y+h/2,z,w,d,bevel);
  this.strip(a,b,col);this.face(b,cap);this.face(a.reverse(),col)
 }
 // y is the base, r0 and r1 are the two radii of the frustum.
 tube(x,y,z,r0,r1,h,col,n=10,cap=col,angle=0){
  const a=circle(n,x,y,z,r0,r0,angle);
  if(r1<.00001){
   for(let i=0;i<n;i++)this.face([a[i],a[(i+1)%n], [x,y+h,z]],col);
   return
  }
  const b=circle(n,x,y+h,z,r1,r1,angle);this.strip(a,b,col);
  if(cap)this.face(b,cap)
 }
 // A regular faceted sphere with adjustable ellipsoid radii.
 ball(x,y,z,rx,ry,rz,col,n=8,m=5){
  let l=null;
  for(let j=0;j<=m;j++){
   const a=(j/m-.5)*Math.PI,r=Math.max(.002,Math.cos(a));
   const q=circle(n,x,y+Math.sin(a)*ry,z,rx*r,rz*r);
   if(l)this.strip(l,q,col);l=q
  }
 }
 beam(a,b,r,col,n=5,rt=r){
  const dir=norm(sub(b,a)),i=norm(cross(dir,Math.abs(dir[1])<.9?[0,1,0]:[0,0,1])),k=cross(dir,i);
  const edge=(pt,d)=>Array.from({length:n},(_,j)=>pt.map((v,m)=>v+d*(Math.cos(TAU*j/n)*i[m]+Math.sin(TAU*j/n)*k[m])));
  const p=edge(a,r),q=edge(b,rt);this.strip(p,q,col);this.face(q,col)
 }
 ring(x,y,z,r,thick,col,n=24,rz=r){
  const a=circle(n,x,y,z,r,rz),b=circle(n,x,y,z,r-thick,rz-thick);
  for(let i=0;i<n;i++){let j=(i+1)%n;this.face([a[i],a[j],b[j],b[i]],col)}
 }
 light(strength,fn){const prior=this.glow;this.glow=strength;fn();this.glow=prior}
 bake(){return new Float32Array(this.data)}
}
module.exports={Mesh,circle,rgb,rect};
