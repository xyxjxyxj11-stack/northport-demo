'use strict';
const {Mesh}=require('./mesh');
const {model,mul,TAU}=require('./space');
const {house,tree,colors,WOOD,SLATE,GOLD,TILE,INK,IVORY,banner,orrery}=require('./coasts');
const {wood}=require('./curios');
const sin=Math.sin;
function wharf(i,p){
 const m=new Mesh(19+i),c=colors[p];
 m.box(0,-.038,0,1.49,.174,1.12,WOOD,.114,'#d68d46');
 for(let j=-4;j<=4;j++)m.box(j*.156,.063,0,.149,.027,1.054,j%2?'#e4ae68':'#d49654',.024);
 for(let z of [-.473,.473])for(let x of [-.635,.635])m.tube(x,-.199,z,.061,.062,.398,WOOD,8,'#fed484');
 const crate=(x,z,size)=>{m.box(x,size/2+.08,z,size,size,size,'#b25425',.02,'#ffa957');m.box(x,size/2+.08,z,.056,size+.017,size+.023,GOLD)};
 if(i===0||i===4){
  house(m,-.305,.081,-.119,1.51,-.1,i===0?c[0]:TILE);
  if(i===4){
   m.box(-.317,.336,.132,.237,.289,.04,'#2d7d63');
   m.box(-.317,.336,.154,.161,.042,.012,IVORY);
   m.box(-.317,.336,.154,.042,.173,.012,IVORY)
  }
  m.box(.321,.168,0,.36,.199,.4,INK,.053,GOLD);
  m.tube(.321,.26,0,.127,.093,.718,WOOD,8);
  m.tube(.321,.88,0,.138,.111,.161,c[0],8,GOLD);
  crate(-.454,.333,.175);crate(-.23,.334,.159)
 }else if(i===1){
  for(let j=0;j<3;j++)tree(m,-.463+.418*j,.068,-.207,j===1?2.736:1.942);
  m.group(.03,.286,.219,.48,.24,()=>wood(m));
 }else if(i===2){
  house(m,-.072,.074,-.113,2.061,0,TILE);
  for(let j=-3;j<=3;j++){
   const x=j*.138;
   m.beam([x,.558,.15],[x,.44,.453],.077,j%2?'#229879':IVORY,6)
  }
  for(let x of [-.419,.419])m.tube(x,.076,.45,.027,.027,.371,WOOD);
  for(let j=0;j<3;j++)crate((j-1)*.23,.362,.191);
  banner(m,-.323,.779,0,.413,.368,c[0])
 }else{
  m.tube(0,.069,0,.441,.42,.135,SLATE,12,GOLD);
  m.tube(0,.198,0,.344,.315,.366,IVORY,12,'#fcaa31');
  for(let j=0;j<8;j++)m.group(0,0,0,1,j*TAU/8,()=>m.box(0,.371,.331,.083,.217,.031,INK));
  m.tube(0,.551,0,.407,.396,.063,GOLD,16);
  m.ball(0,.619,0,.391,.319,.391,i===3?c[0]:'#753abb',14,6);
  for(let side of [-1,1]){
   if(i===3)tree(m,.488*side,.056,.134,1.354,1);
   else{m.tube(.493*side,.063,0,.109,.056,.771,SLATE,8);m.tube(.493*side,.803,0,.092,0,.31,GOLD)}
  }
 }
 return m.bake()
}
function crane(){
 const m=new Mesh();
 m.box(0,.047,0,1.011,.087,.129,GOLD,.02);
 m.beam([.294,.094,0],[.03,.372,0],.029,SLATE);
 m.beam([-.434,.069,0],[.03,.372,0],.029,SLATE);
 m.box(.401,-.029,0,.182,.206,.218,SLATE,.018);
 m.beam([-.421,0,0],[-.421,-.326,0],.014,INK);
 m.box(-.421,-.419,0,.194,.193,.194,'#e97e35',.017,GOLD);
 m.box(-.421,-.419,0,.032,.207,.209,IVORY);
 return m.bake()
}
function yard(s,i,p,mat){
 s.put('facility'+i+p,()=>wharf(i,p),mat);
 if(i===0||i===4)s.put('crane',crane,mul(mat,model(.321,1.028,0,1,1.056+sin(s.time*1.26)*.835)));
 if(i===3||i===5)s.put('orrery',orrery,mul(mat,model(0,1.096,0,i===3?1.04:1.54,s.time*1.694)))
}
module.exports={yard};
