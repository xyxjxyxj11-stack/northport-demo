'use strict';
const {Mesh,rgb}=require('./mesh'),{TAU}=require('./space');
const {colors,INK,IVORY,WOOD,GOLD,banner}=require('./coasts');
const BRASS='#ed9b2e',ROPE='#59312a',BONE='#fff2c6',BEAM='#693623';
const stations=[[-.87,.182,.15],[-.709,.262,.113],[-.47,.298,.04],[-.11,.31,0],[.367,.275,0],[.662,.196,.044],[.874,.089,.097],[.978,.012,.165]];
function frame(y,s){
 const half=stations.map(([x,r,h])=>[x*(.74+s*.26),y+h*(.3+.7*s),r*s]);
 return half.concat(half.slice().reverse().map(([x,y,z])=>[x,y,-z]))
}
function hull(m,pal,fine){
 const sections=[[-.14,.43],[-.009,.885],[.064,.96],[.085,.979],[.178,1],[.207,1.01],[.242,1.015],[.265,1.022]];
 let prev=frame(...sections[0]);
 const colors=['',WOOD,'#ad5530',GOLD,pal[1],BRASS,'#71392a',GOLD];
 for(let i=1;i<sections.length;i++){
  const top=frame(...sections[i]);m.strip(prev,top,colors[i],.068);prev=top
 }
 for(let j=0;j<stations.length-1;j++){
  const k=prev.length-1-j;m.face([prev[j],prev[j+1],prev[k-1],prev[k]],j%2?'#df9347':'#cb793c')
 }
 m.box(-.656,.409,0,.431,.218,.434,pal[1],.036);
 m.box(-.651,.524,0,.493,.047,.493,BRASS,.046);
 m.box(-.645,.548,0,.445,.018,.449,'#de9651',.036);
 for(let side of [-1,1]){
  for(let i=0;i<4;i++){
   const x=-.811+i*.101;m.box(x,.438,side*.218,.066,.097,.015,'#fab84a')
  }
  m.box(-.653,.48,side*.234,.465,.027,.019,BONE);
  for(let i=0;i<6;i++){
   const x=-.566+.209*i,z=(.314-(x+.12)**2*.127)*side,y=.143+.076*Math.max(0,-x-.2);
   m.box(x,y,z,.065,.057,.035,'#341f27');
   if(fine)m.box(x,y+.031,z,.077,.009,.045,GOLD)
  }
  for(let i=1;i<7;i++){
   const u=prev[i].slice(),v=prev[i+1].slice();
   u[2]*=side;v[2]*=side;
   const a=u.map((n,k)=>k===1?n+.063:n),b=v.map((n,k)=>k===1?n+.063:n);
   m.beam(u,a,.012,BEAM,4);m.beam(a,b,.014,BRASS,4)
  }
  if(fine){
   for(let i=0;i<6;i++)m.beam([-.86+.08*i,.539,side*.213],[-.86+.08*i,.629,side*.213],.009,BEAM,5);
   m.beam([-.876,.632,side*.213],[-.437,.632,side*.213],.014,GOLD,5);
   m.beam([-.814,.551,side*.208],[-.814,.703,side*.208],.013,BEAM);
   m.light(.77,()=>m.box(-.814,.69,.207*side,.067,.082,.068,'#ffc353',.011));
   m.tube(-.814,.732,.207*side,.052,0,.074,INK,6)
  }
 }
 m.beam([.628,.31,0],[1.29,.546,0],.032,BEAM,6,.01);
 m.beam([.932,.191,0],[1.271,.537,0],.009,BRASS,5);
 m.tube(.913,.395,0,.047,.009,.14,GOLD,6);
 m.box(.669,.332,0,.215,.052,.286,'#eab05a',.05);
 if(fine)for(let n=0;n<5;n++)m.box(-.325+.03*n,.292+n*.046,.107,.056,.03,.115,WOOD)
}
function sail(m,pal,cx,base,z,w,h,fine,style){
 const cols=fine?10:6,rows=fine?8:4;
 const point=(u,v,off=0)=>{
  const wave=Math.sin(Math.PI*v),r=(u-.5)*w*(1-.187*v);
  return [cx+r+.061*wave,base+v*h+.076*(2*u-1)**2*w-.046*wave,z+.17*r+.217*w*wave*(.69+.31*Math.sin(Math.PI*u))+off]
 };
 for(let j=0;j<cols;j++)for(let k=0;k<rows;k++){
  const x=j/cols,y=k/rows,r=(j+1)/cols,t=(k+1)/rows;
  let col=style===2?IVORY:style===1?pal[0]:BONE;
  if(style===2&&Math.floor(j*5/cols)%2===1)col=pal[0];
  if(style===0&&(j===0||j===cols-1))col=pal[0];
  if(style===1&&(j===0||j===cols-1))col=pal[1];
  const v=.29*Math.sin(y*Math.PI);
  m.face([point(x,y),point(r,y),point(r,t),point(x,t)],rgb(col,j%2?.988:1.026),[v,v,.29*Math.sin(t*Math.PI),.29*Math.sin(t*Math.PI)])
 }
 for(let k of [0,1]){
  for(let j=0;j<cols;j++){
   let a=j/cols,b=(j+1)/cols,q=k===0?.045:.958;
   m.face([point(a,k,.009),point(b,k,.009),point(b,q,.009),point(a,q,.009)],style===0?pal[1]:'#ffd366')
  }
  if(k===0)m.beam(point(-.044,1),point(1.044,1),w*.023,BEAM,6)
  if(fine){
   const x=k===1?1:0;
   m.beam(point(x,.03),point(x,1),.0057,BONE);
   m.beam([cx,base+h+.174,0],point(k,1),.0042,ROPE)
  }
 }
 if(style===2)return;
 // Eight pointed compass rose follows the billowing cloth.
 const crest=style===0?pal[0]:'#ffca4d';
 for(const s of fine?[1,-1]:[1]){
  const pt=(u,v)=>point(.5+u*.232,.5+v*.356,.018*s);
  const vz=(u,v)=>[.27,.27,.27];
  if(fine)for(let j=0;j<22;j++){
   const ang=j*TAU/22,an=(j+1)*TAU/22;
   const p=(a,b)=>pt(Math.cos(a)*b,Math.sin(a)*b);
   m.face([p(ang,.75),p(an,.75),p(an,.664),p(ang,.664)],crest,[.219,.219,.219,.219])
  }
  for(let i=0;i<8;i++){
   const a=i*TAU/8,k=i%2===0?1.07:.592;
   const q=pt(Math.cos(a)*k,Math.sin(a)*k);
   for(let j of [-1,1])m.face([pt(0,0),pt(Math.cos(a+j*.771)*.23,Math.sin(a+j*.771)*.23),q],j===1?crest:rgb(crest,.76),vz())
  }
 }
}
function mast(m,p,cx,height,fine,style){
 m.tube(cx,.266,0,.033,.015,height-.246,BEAM,8);
 const main=style===1,level=main?.552:.548,span=main?.864:.542;
 sail(m,p,cx,level,.036,span,(height-level)*.536,fine,style);
 if(fine||main)sail(m,p,cx,level+(height-level)*.602,.023,span*.69,(height-level)*.283,fine,style===1?0:2);
 m.tube(cx,height-.037,0,.034,.027,.04,GOLD,6);
 if(main)m.tube(cx,level+(height-level)*.549,0,.083,.102,.061,WOOD,9,GOLD);
 for(let side of [-1,1]){
  m.beam([cx-.046,.31,.286*side],[cx,height-.153,0],.0064,ROPE,4);
  if(fine){
   m.beam([cx+.146,.312,.271*side],[cx,height-.166,0],.0059,ROPE,4);
   for(let j=0;j<8;j++){
    const y=.377+j*.082,t=(y-.31)/(height-.466);
    m.beam([cx-.046*(1-t),y,.286*side*(1-t)],[cx+.146*(1-t),y,.271*side*(1-t)],.004,WOOD,4)
   }
  }
 }
 banner(m,cx,height-.073,0,.196,main?.394:.245,p[0],true,Math.PI)
}
function vessel(team,kind=0,fine=false){
 const m=new Mesh(41+kind),p=colors[team];hull(m,p,fine);
 if(kind===2){
  mast(m,p,-.011,1.5,false,2);
  for(let x of [-.325,.29,.473])m.box(x,.377,.015,.183,.196,.268,'#b46424',.016,'#ffc452')
 }else if(kind===0){
  mast(m,p,-.133,1.57,false,1);
  m.face([[.017,.54,.066],[1.073,.55,.017],[.068,1.263,.047]],IVORY,[.15,.287,0]);
  m.beam([-.133,1.43,0],[1.185,.511,0],.006,WOOD)
 }else{
  mast(m,p,-.159,1.793,fine,1);mast(m,p,.48,1.43,fine,0);
  m.beam([-.159,1.782,0],[.48,1.426,0],.008,WOOD);
  m.beam([.48,1.414,0],[1.224,.526,0],.006,WOOD);
  m.beam([-.159,1.769,0],[-.837,.57,0],.007,WOOD);
  m.face([[.717,.604,0],[1.17,.551,0],[.582,1.21,0]],'#fff2cc',[.12,.11,.012]);
  m.face([[-.804,.705,0],[-.545,.633,0],[-.486,1.21,0]],p[0],[.1,.07,.025])
 }
 return m.bake()
}
function wake(){
 const m=new Mesh(85);
 m.light(.85,()=>{
  for(let s of [-1,1]){
   const edge=(q,b)=>[.88-q*2.61,.012,(.102+.606*Math.sqrt(q)+b+.018*Math.sin(q*28))*s];
   for(let j=0;j<20;j++){
    const a=j/20,b=(j+.974)/20;
    m.face([edge(a,0),edge(b,0),edge(b,.078*(1-b)),edge(a,.078*(1-a))],j<7?'#e6ffff':j<14?'#97ebed':'#5ac8d7');
    if(j%4>0)m.face([edge(a,.087),edge(b,.101),edge(b,.124),edge(a,.12)],'#b6eff3')
   }
  }
 });
 return m.bake()
}
function bird(flap){
 const m=new Mesh();m.light(.42,()=>{
  for(let s of [-1,1]){
   const h=.093+flap*.093;
   m.face([[0,-.014,.023],[0,.032,-.057],[.22*s,h,-.035],[.17*s,h,.077]],'#fffbe9');
   m.face([[.17*s,h,.077],[.22*s,h,-.035],[.437*s,h+flap*.121-.041,.095]],'#fffee7')
  }
 });return m.bake()
}
module.exports={vessel,wake,bird};
