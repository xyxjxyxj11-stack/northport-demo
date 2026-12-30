'use strict';
// Project each miniature with a separate off-axis camera. They use the
// same 3D pipeline as the map, independent of text and touch coordinates.
const {camera,model,mul,clamp,TAU}=require('./space');
const {scene,port}=require('./archipelago');
const {vessel}=require('./vessels');
const {yard}=require('./shipyard');
const {balloon}=require('./voyage');
const prop=require('./curios');
const sin=Math.sin,cos=Math.cos;
const small=['coin','wood','yard0','yard1','yard2','yard3','yard4','yard5','book','wind','compass','isle3'];
const exhibits={pause:'isle0',quit:'ship0',shareDemo:'airship',tech:'isle3',build:'yard0',trade:'ship2',progress:'cup',
 help:'compass',resume:'ship1',friends:'airship',ongoing:'airship',noServer:'airship',mistakes:'book',roundLog:'book',reset:'book'};
function pose(u,d){
 const {size,kind,x,y}=d,t=u.t,mini=size<90;
 const lift=.058*sin(2.33*t),entrance=(1-u.entry)**3;
 const tilt=kind==='compass'?.954:kind==='book'?.664:kind.startsWith('ship')?.216:kind.startsWith('isle')?.271:.307;
 const angle=mini?0:u.studioYaw||0;
 const cam=camera(u.w,u.h,x,y,[0,1.32,0],6.12,angle,tilt,2.729*size);
 const s=scene(cam,t,'studio');
 const root=model(0,1.32+lift-(mini?0:entrance*.121),0,mini?1:1-entrance*.236,mini?0:-entrance*1.23);
 const add=(name,fn,mat=model())=>s.put('art/'+name,()=>prop.bake(fn),mul(root,mat));
 const dot=(color,mat)=>add(color,m=>prop.orb(m,0,0,0,1,color),mat);
 const sway=.459*sin(.879*t);
 if(d.pedestal){
  // Cancel the display camera's pitch so a book and an upright vessel
  // share the same foreshortening of the metal plinth below them.
  const y0=1.32-.871*cos(tilt)-.202*sin(tilt),z0=.871*sin(tilt)-.202*cos(tilt);
  const base=model(z0*sin(angle),y0,z0*cos(angle),.957,angle,.196-tilt);
  s.put('art/stand',()=>prop.bake(prop.pedestal),mul(base,model(0,0,0,1,t*.459)))
 }
 if(kind==='wind'){
  add(kind,prop.wind,model(0,-.015,0,1.07,sway*.69,0,-.084+.123*sin(t*2)))
 }else if(kind.startsWith('ship')){
  const id=+kind.slice(4),team=Math.floor(id/3),ship=id%3;
  const heading=(team?Math.PI+.383:-.391)+(mini?.289:.671)*sin(t*1.31+id);
  s.put('ship'+team+'/'+ship+(mini?'':'hero'),()=>vessel(team,ship,!mini),mul(root,model(0,-.744,0,.907,heading,.062*sin(t*1.283),.071*cos(t*1.835))))
 }else if(kind.startsWith('isle')){
  const id=+kind.slice(4),first=s.draw.length;
  port(s,id,0,0,1,-1,!mini&&id===0);
  const transform=mul(root,model(0,id<2?-.678:id<5?-.594:-.402,0,id<2?.791:.927,.428+sin(t*.721)*.563));
  for(let i=first;i<s.draw.length;i++)s.draw[i].matrix=mul(transform,s.draw[i].matrix)
 }else if(kind.startsWith('yard')){
  const id=+kind.slice(4);
  yard(s,id,u.side,mul(root,model(0,-.496,0,1.053,.401+sway)));
 }else if(kind==='airship'){
  s.put('airship1',()=>balloon(1),mul(root,model(0,-.893,0,1.412,t*.62,0,.103*sin(t*1.367))))
 }else if(kind==='compass'){
  add(kind,prop.compass,model(0,0,0,1.061,.214+sin(t*1.077)*.694))
 }else if(kind==='subject0'){
  add(kind,prop.geometry,model(0,0,0,.954,t*.868,.316*sin(t*1.063),-.254));
 }else if(kind==='subject1'){
  add('nucleus',prop.nucleus,model(0,0,0,1,t));
  for(let j=0;j<3;j++){
   const path=model(0,0,0,1,.258*sin(t*.777),.733,j*TAU/6+.279);
   const a=t*1.979+j*2.094;
   add('orbit',prop.orbit,path);
   dot(['#51e7ff','#ff8e59','#fce473'][j],mul(path,model(cos(a),0,.4*sin(a),.115)))
  }
 }else if(kind==='subject2'){
  add(kind,prop.molecule,model(0,0,0,.968,t*.798,.347*sin(t),.492))
 }else if(kind==='subject3'){
  add(kind,prop.account,model(0,-.063,0,.961,-.319+sway*.693));
  const t1=t*2.461;
  add('coin',prop.coin,model(.064,.583+.119*sin(t1),0,.812,t1,.966))
 }else if(kind==='subject4'){
  const r=model(0,0,0,.98,-.185+.426*sway);
  add(kind,prop.growth,r);
  for(let j=0;j<4;j++){
   const h=(.371+j*.197)*(.879+.173*sin(t*2.017-j));
   const bar=model((j-1.5)*.405,-.628+h*.5,0);bar[5]=h;
   add('bar'+j,m=>m.box(0,0,0,.301,1,.428,['#2494d2','#19b6b9','#fd9142','#ffbf33'][j],.027),mul(r,bar))
  }
  add('trend',prop.arrow,mul(r,model(0,.122+.064*sin(t*2.017),.022)))
 }else if(kind==='subject5'){
  // DNA double helix, with two separate backbones and paired bases.
  add('helix',m=>{
   const point=(j,i)=>[.43*cos(j*.53+i*Math.PI),j*.14,.43*sin(j*.53+i*Math.PI)];
   for(let j=-6;j<=6;j++)for(let i=0;i<2;i++){
    const v=point(j,i),color=i?'#42dce1':'#ffbb5b';
    if(j<6)m.beam(v,point(j+1,i),.052,color,7);
    prop.orb(m,...v,.072,color);
    m.beam(v,[0,v[1],0],.039,(j+i)%2?'#ffe3ae':'#74f5ac',6);
   }
  },model(0,0,0,1,t*.912,.187,-.282))
 }else if(kind==='coin'){
  add(kind,prop.coin,model(0,0,0,1.936,.716*sin(t*1.67),1.082))
 }else if(kind==='wood'){
  add(kind,prop.wood,model(0,0,0,1.13,sway))
 }else if(kind==='cup'){
  add(kind,prop.cup,model(0,0,0,1.041,sway));
  for(let j=0;j<3;j++)add('star',m=>prop.star(m,0,0,0,1),model((j-1)*.401,.882+.127*sin(2.46*t+j),.023,.129,t*1.99+j))
 }else{
  const q=model(0,-.173,0,1.03,.174+sway*.72),z=(t*.493)%1;
  add('ledger',prop.ledger,q);
  add('leaf',prop.leaf,mul(q,model(0,.092,0,1,0,0,.185+2.762*z*z*(3-2*z))));
  if(!mini)add('medal',m=>prop.star(m,0,0,0,1),model(-.531,.577,-.324,.209,.48*sin(t*2.521),.316,-.3))
 }
 return s
}
function initialize(a){
 const u=a.ui;
 const key=[a.view,a.overlay,a.overlay==='quiz'?a.question?.q?.id:'',a.view==='prepare'?a.pref.units.join('-'):'',a.help].join('/');
 if(u.key!==key){u.key=key;u.appear=u.t;u.studioYaw=0}
 u.entry=clamp((u.t-u.appear)/.54,0,1);
 u.live=false;u.side=a.side;u.exhibit=exhibits[a.overlay]||'compass';
 u.miniatures=[];u.stage=null
}
function paint(a){
 const u=a.ui,r=a.renderer;
 if(!r||!u.live||!u.miniatures.length)return;
 try{
  const scenes=u.miniatures.map(d=>pose(u,d));
  r.inlays(scenes);u.c.drawImage(r.canvas,0,0,u.w,u.h)
 }catch(e){
  a.disableStudio=true;
  if(typeof console!=='undefined')console.warn('3D preview unavailable',e.message)
 }
}
module.exports={small,exhibits,pose,initialize,paint};
