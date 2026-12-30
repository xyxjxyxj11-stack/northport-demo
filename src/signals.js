'use strict';
const {model,TAU,clamp}=require('./space');
const {colors,GOLD,WOOD}=require('./coasts');
const {bake,star}=require('./curios');
const {yard}=require('./shipyard');
const sin=Math.sin,cos=Math.cos;
const glow=[colors[0][2],colors[1][2],colors[2][2],'#ffe792'];
function beam(){
 return bake(m=>m.light(1,()=>{
  m.beam([0,0,.096],[0,0,2.481],.036,'#ffea98',12,.364);
  m.beam([0,0,.152],[0,0,1.927],.026,'#fff5b2',10,.142)
 }))
}
function beacon(s,x,z,r){
 const t=s.time*.856;
 s.glass('beacon',beam,model(x,r*1.316,z-r*.098,r,t,.141),.036+.123*s.night+.065*s.dusk)
}
function signal(p){
 return bake(m=>m.light(1,()=>{
  for(let j=0;j<6;j++)m.group(0,0,0,1,j*TAU/6,()=>{
   for(let i=0;i<6;i++){
    const at=(k,b=0)=>[1.096*sin(k*.066),.094+.126*k*.163+b,1.096*cos(k*.066)];
    m.face([at(i),at(i+1),at(i+1,.064),at(i,.064)],j%2?glow[p]:'#fffbd9')
   }
   m.ball(0,.149,1.096,.046,.074,.046,glow[p],6,3)
  })
 }))
}
function wreath(p){
 return bake(m=>m.light(.96,()=>{
  for(let i=0;i<15;i++){
   const a=i*TAU/15;
   const k=i%3===0?.064:.037;
   m.ball(sin(a)*1.05,.064+(i%5)*.093,cos(a)*1.05,k,k*1.756,k,i%2?glow[p]:'#fffac4',5,3)
  }
 }))
}
function fireworks(p){
 return bake(m=>m.light(.963,()=>{
  for(let j=0;j<25;j++){
   const a=j*TAU/25,h=.593+m.rand()*1.37,r=.735+m.rand()*.766;
   const ink=j%2===0?glow[p]:j%3?GOLD:'#ffffec';
   m.group(sin(a)*r,h,cos(a)*r,1,a,()=>m.box(0,0,0,.057,.146,.023,ink),m.rand()*1.6-.59)
  }
 }))
}
function scaffold(){
 return bake(m=>{
  for(let x of [-.704,.704])for(let z of [-.503,.503]){
   m.tube(x,.024,z,.029,.029,1.179,WOOD,5);
   for(let j=0;j<3;j++)m.beam([x,j*.344+.168,z],[-x,j*.344+.494,z],.019,GOLD,5)
  }
  for(let j=0;j<3;j++)for(let i of [-1,1])m.box(i*.703,j*.344+.245,0,.143,.054,1.065,GOLD)
 })
}
function materials(){
 return bake(m=>{
  m.box(0,0,0,.29,.269,.29,'#ac5728',.012,GOLD);
  m.box(0,0,0,.047,.282,.303,'#ffe398');
  m.box(0,0,0,.303,.282,.054,'#ffe398')
 })
}
// Keep new quays on the far side of each home island, away from the
// inner arc where the simulation places idle ships.
function shipyards(g,s,v,p){
 const m=g.players[p],b=m.build,r=v.r;
 for(let j=0;j<6;j++){
  const work=b?.i===j,lv=m.b[j];
  if(!work&&!lv)continue;
  const phase=work?clamp(1-b.left/b.full,0,1):1;
  const ang=(p?1:-1)*[.968,1.493,2.091,2.588,.369,3.121][j];
  const x=v.x+sin(ang)*r*.983,z=v.z+cos(ang)*r*.983;
  const scale=r*(lv===2?.362:.316),ease=lv?1:.087+.913*phase;
  const base=model(x,.07*r,z,scale,ang*.35);
  const underConstruction=base.slice();underConstruction[5]*=ease;
  yard(s,j,p,underConstruction);
  if(work){
   s.put('scaffold',scaffold,base);
   s.put('materials',materials,model(x+.116*sin(s.time*1.87),.164+.287*Math.abs(sin(s.time*1.727)),z,scale,s.time))
  }
 }
}
function activity(a,s,i,v){
 const g=a.sim,n=g.ports[i],r=v.r,t=s.time,contest=require('./sea-fx').disputed(n);
 if(i<g.players.length&&!g.players[i].out)shipyards(g,s,v,i);
 if(contest||n.cap>0){
  const p=contest?3:Math.max(0,n.by),y=contest?.123:.54*n.cap;
  s.put('signal'+p,()=>signal(p),model(v.x,y*r,v.z,r,t*(contest?2.065:1.029)),true,true);
  s.put('rally'+p,()=>wreath(p),model(v.x,r*(.34+.212*sin(t*2.8)),v.z,r,t*1.437),true,true)
 }
 if(g.supply.node===i){
  const x=v.x+r*.906,z=v.z-.731*r;
  s.put('materials',materials,model(x,.229+.056*sin(t*2.9),z,.91,t*.732));
  s.put('cargo',()=>bake(m=>star(m,0,0,0,1)),model(x,.598+.058*sin(t*2.9),z,.155,t*2.096))
 }
 for(const e of a.indicators||[]){
  const u=(t-e.at)/1.894,p=e.p;
  if(e.node!==i||u<0||u>1||p<0)continue;
  const mat=model(v.x,(.24+1.06*sin(u*Math.PI)-1.32*u*u)*r,v.z,r*(.531+u*.816),u*2.185);
  s.glass('burst'+p,()=>fireworks(p),mat,clamp(2.782-2.835*u,0,1));
  s.glass('rally'+p,()=>wreath(p),model(v.x,.377+u*r,v.z,r*(.526+u*.764),-u*2.24),1-u)
 }
}
function breeze(s,v,g){
 if(g.players[v.s.p].boostUntil<=g.t)return;
 const wind=()=>bake(m=>m.light(.92,()=>{
  for(let side of [-1,1])for(let j=0;j<3;j++){
   const pt=k=>[.214-k*.192-j*.212,.25+j*.173+.063*sin(k*.62+j),side*(.386+j*.113)];
   for(let k=0;k<8;k++)m.beam(pt(k),pt(k+1),.023,'#a6fff6',4,.02)
  }
 }));
 s.glass('wind',wind,model(v.pos.x,.024+.026*sin(s.time*4),v.pos.z,v.scale,v.yaw),.81+.161*sin(s.time*4.102))
}
module.exports={beacon,activity,breeze};
