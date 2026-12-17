'use strict';
// Small, fully modelled objects shown next to the exercise or in the HUD.
// All dimensions are local to a roughly two-unit square showcase.
const {Mesh,circle}=require('./mesh');
const {GOLD,INK,IVORY,WOOD,SLATE}=require('./coasts');
const {TAU}=require('./space');
const sin=Math.sin,cos=Math.cos;
const BRASS='#d57f26',EDGE='#ffe497',TEAL='#36decd',BLUE='#2387d2',RED='#f75b41';
function bake(fn){const m=new Mesh(128);fn(m);return m.bake()}
function orb(m,x,y,z,r,col){
 m.ball(x,y,z,r,r,r,col,13,8);
 m.light(.77,()=>m.ball(x-r*.39,y+r*.64,z+r*.63,r*.21,r*.18,r*.173,'#fffcdf',6,4))
}
function band(m,r,rz,tint,wire=.021,n=38){
 const pt=a=>[r*cos(a),0,rz*sin(a)];
 for(let j=0;j<n;j++)m.beam(pt(TAU*j/n),pt(TAU*(j+1)/n),wire,tint,5)
}
function star(m,x,y,z,r,c=GOLD){
 m.group(x,y,z,r,0,()=>{
  const v=i=>[sin(i*TAU/10)*(i%2?.485:1),cos(i*TAU/10)*(i%2?.485:1),0];
  for(let i=0;i<10;i++)for(const h of [-.293,.293])m.face([v(i),v(i+1),[0,0,h]],i%2?c:EDGE)
 })
}
function gem(m,x,y,z,r,ink=TEAL){
 const a=circle(7,x,y-.11*r,z,r),b=circle(7,x,y+.37*r,z,.66*r);
 m.strip(a,b,ink,.46);m.face(b,IVORY);
 for(let i=0;i<7;i++)m.face([a[i],a[(i+1)%7],[x,y-r,z]],ink)
}
function compass(m){
 m.tube(0,-.125,0,.81,.932,.139,BRASS,32,EDGE);
 m.tube(0,.012,0,.859,.847,.055,GOLD,32,'#123f5d');
 m.ring(0,.074,0,.78,.021,EDGE,36);
 for(let i=0;i<32;i++)m.group(0,0,0,1,TAU*i/32,()=>{
  m.box(0,.078,.702,.028,.012,i%4?.069:.132,i%4?GOLD:IVORY);
  if(i%4===0){
   const tip=[0,.086,i%8?.433:.694],root=[0,.263,0];
   m.face([[.162,.094,.114],tip,root],i%8?GOLD:i===16?RED:TEAL);
   m.face([[0,.091,0],tip,[.162,.094,.114]],GOLD);
   m.face([[0,.091,0],tip,[-.162,.094,.114]],GOLD);
   m.face([[-.162,.094,.114],root,tip],i%8?EDGE:IVORY)
  }
 });
 orb(m,0,.226,0,.106,GOLD)
}
function geometry(m){
 const pts=[[0,.982,0],[0,-.958,0],[.85,.014,0],[0,.014,.85],[-.85,.014,0],[0,.014,-.85]];
 for(let i=2;i<6;i++){
  const a=pts[i],b=pts[(i-1)%4+2];
  for(let j=0;j<2;j++){
   m.beam(a,pts[j],.035,EDGE,7);
   m.face([a,b,pts[j]].map(([x,y,z])=>[x*.764,y*.764,z*.764]),[BLUE,'#3abff7','#2a6ce2',TEAL][(i+j)%4])
  }
  m.beam(a,b,.027,GOLD,6)
 }
 for(let p of pts)orb(m,...p,.092,IVORY)
}
function nucleus(m){
 const pts=[[0,.12,.046],[.113,-.048,.058],[-.121,-.064,.02],[.015,.018,-.119],[0,-.026,.19]];
 pts.forEach((p,i)=>orb(m,...p,.146,i%2?RED:GOLD))
}
function orbit(m){
 m.light(.48,()=>band(m,1,.4,'#92ebff',.025,40))
}
function molecule(m){
 // Tetrahedral methane, with the bonds meeting at the carbon centre.
 const a=.483;
 for(let v of [[a,a,a],[a,-a,-a],[-a,a,-a],[-a,-a,a]]){
  m.beam([0,0,0],v,.072,'#79dab3',8);
  orb(m,...v,.216,IVORY)
 }
 orb(m,0,0,0,.349,'#287579')
}
function coin(m){
 m.tube(0,-.075,0,.477,.485,.15,BRASS,22,GOLD);
 m.ring(0,.08,0,.446,.039,EDGE,22);
 m.group(0,.09,0,.251,0,()=>star(m,0,0,0,1),-Math.PI*.5);
 for(let i=0;i<19;i++)m.group(0,0,0,1,i*TAU/19,()=>m.box(0,0,.478,.029,.121,.025,EDGE))
}
function account(m){
 m.box(0,-.555,0,1.614,.128,1.13,'#8c4537',.091);
 m.box(0,-.418,0,1.552,.166,1.035,'#fff6c4',.075);
 m.box(0,-.309,0,1.616,.077,1.107,'#207568',.062);
 for(let v of [-.695,.695])m.box(v,-.3,0,.096,.095,1.116,GOLD,.022);
 for(let i=0;i<3;i++)for(let j=0;j<1+i*2;j++)m.group(-.402+i*.376,-.211+j*.093,i===1?.185:-.078,.638,j*.361,()=>coin(m))
}
function growth(m){
 m.box(0,-.671,0,1.812,.113,.867,SLATE,.043,EDGE);
 for(const s of [-1,1])m.tube(s*.716,-.829,0,.096,.148,.163,GOLD);
}
function arrow(m){
 const pts=[[-.875,-.103,0],[-.456,.231,0],[.094,.032,0],[.777,.623,0]];
 for(let i=0;i<3;i++)m.beam(pts[i],pts[i+1],.048,EDGE,7);
 for(const pt of pts.slice(0,-1))orb(m,...pt,.083,GOLD);
 m.beam(pts[3],[.892,.733,0],.145,GOLD,7,.001)
}
function ledger(m){
 for(let side of [-1,1])m.group(0,0,0,1,0,()=>{
  const x=side*.445;
  m.box(x,-.131,0,.971,.094,1.244,'#81332c',.062);
  m.box(x,-.065,0,.961,.045,1.209,GOLD,.059);
  m.box(x,.008,0,.89,.117,1.154,'#e6a964',.038,'#fff5ce');
  for(let j=0;j<6;j++){
   const w=j===5?.354:j?.592:.476;
   m.box(x-side*(.649-w)*.5,.073,j*.143-.354,w,.008,j?.039:.067,j?'#946942':RED)
  }
 },0,side*.183);
 m.beam([0,-.083,-.6],[0,-.083,.63],.115,'#793323',9);
 m.box(.1,.109,.463,.081,.021,.58,RED)
}
function leaf(m){
 m.box(.408,0,0,.816,.014,1.104,'#fff5d5',.018);
 for(let j=0;j<5;j++)m.box(.392,.009,j*.146-.361,.569,.007,.025,'#d69959')
}
function cup(m){
 m.box(0,-.798,0,1.025,.21,.75,SLATE,.083,GOLD);
 m.box(0,-.801,.381,.563,.127,.027,GOLD,.017);
 m.tube(0,-.694,0,.398,.338,.128,BRASS,18,EDGE);
 m.tube(0,-.568,0,.283,.126,.156,GOLD,16);
 m.tube(0,-.414,0,.126,.094,.236,EDGE,14);
 m.tube(0,-.214,0,.14,.274,.131,BRASS,18);
 for(let side of [-1,1]){
  const p=a=>[side*(.512+.324*cos(a)),.355+.281*sin(a),0];
  for(let i=0;i<14;i++)m.beam(p((i-7)*.309),p((i-6)*.309),.054,GOLD,7);
  orb(m,.66*side,.118,0,.066,EDGE)
 }
 let last=null;
 for(let [y,r,c] of [[-.126,.147,BRASS],[-.041,.286,GOLD],[.12,.447,GOLD],[.537,.538,GOLD],[.63,.604,EDGE],[.692,.603,BRASS],[.703,.533,EDGE],[.31,.419,BRASS]]){
  const ring=circle(22,0,y,0,r);
  if(last)m.strip(last,ring,c,.13);last=ring
 }
 m.face(last,BRASS);
 orb(m,0,.308,.486,.207,BLUE);star(m,0,.311,.69,.168);
 for(let i=0;i<16;i++)m.group(0,0,0,1,i*TAU/16,()=>m.ball(0,.53,.537,.037,.034,.041,EDGE))
}
function pedestal(m){
 m.tube(0,-.139,0,1.031,1.115,.053,BRASS,48,EDGE);
 m.tube(0,-.085,0,1.093,1.087,.063,'#0b2846',48);
 m.tube(0,-.035,0,1.106,1.114,.038,EDGE,48,SLATE);
 m.tube(0,.004,0,.932,.901,.019,'#136479',40,'#15556b');
 m.ring(0,.027,0,.9,.026,TEAL,44);
 m.ring(0,.028,0,.716,.693,'#0c3554',36);
 for(let j=0;j<32;j++)m.group(0,0,0,1,j*TAU/32,()=>{
  m.box(0,.011,1.019,j%4?.032:.061,.024,j%4?.065:.121,j%4?'#84d9d6':GOLD);
  if(!(j%4))m.light(.86,()=>m.ball(0,-.051,1.094,.032,.032,.039,TEAL,5,3))
 })
}
function wind(m){
 m.beam([-.064,-.256,0],[-.064,.877,0],.038,GOLD,7);
 m.face([[-.113,.796,0],[-.113,-.124,0],[-.79,-.124,.11]],IVORY,[0,0,.51]);
 m.face([[.012,.619,0],[.011,-.118,0],[.651,-.118,.115]],TEAL,[0,0,.54]);
 for(let j=0;j<2;j++){
  const pos=k=>[k*.093-.864-j*.08,-.36-j*.247-.096*sin(k*.32-.871),.118];
  for(let i=0;i<17-j*3;i++)m.beam(pos(i),pos(i+1),.046,j?TEAL:IVORY,5);
  const [x,y,z]=pos(17-j*3);
  const pt=k=>[x+.148*sin(.429*k),y+.148-.148*cos(.429*k),z];
  for(let i=0;i<13;i++)m.beam(pt(i),pt(i+1),.039,j?TEAL:IVORY,5);
 }
}
function wood(m){
 for(let i=0;i<3;i++)m.group((i===2?0:i?1:-1)*.289,i===2?.31:-.19,0,1,-.754,()=>{
  m.tube(0,-.712,0,.281,.271,1.424,WOOD,9,'#f5c375');
  m.tube(0,-.73,0,.246,.25,.021,'#edbd72',9);
  m.ring(0,.717,0,.167,.027,WOOD,9);
  for(let t of [-.449,.449])m.tube(0,t,0,.289,.287,.092,GOLD,9)
 },Math.PI*.5)
}
module.exports={bake,orb,band,star,gem,compass,geometry,nucleus,orbit,molecule,account,coin,pedestal,wind,growth,arrow,ledger,leaf,cup,wood};
