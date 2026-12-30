'use strict';
const {Mesh,rgb,circle}=require('./mesh'),{TAU}=require('./space');
const GOLD='#ffb73c',TILE='#d65135',IVORY='#fff0cd',WOOD='#914930',SLATE='#234264',INK='#19334e';
const colors=[['#146dd1','#104486','#74ccff'],['#e74a28','#a43124','#ffa35c'],['#8641ca','#572193','#ddaaff']];
const CROWN=.235;
function boulder(m,x,y,z,r,h,color='#a39e94',k=6){
 const a=m.rand()*TAU,d=r*(1-m.rand()*.3);
 const base=circle(k,x,y-h*.33,z,r,d,a);
 const mid=circle(k,x,y+h*.4,z,.9*r,d*.92,a+.23);
 const cap=circle(k,x-r*.09,y+h*.85,z,.53*r,d*.54,a+.14);
 for(let j=0;j<k;j++){cap[j][1]+=m.rand()*.26*h;mid[j][1]+=m.rand()*.16*h}
 m.strip(base,mid,rgb(color,.77),.24);m.strip(mid,cap,color,.26);
 for(let j=0;j<k;j++)m.face([cap[j],cap[(j+1)%k],[x,y+h*1.12,z]],rgb(color,.92+m.rand()*.12))
}
function tree(m,x,y,z,s=1,type=0){
 m.tube(x,y,z,.023*s,.013*s,.175*s,WOOD,5);
 if(type===0){
  m.tube(x,y+.055*s,z,.114*s,.008*s,.29*s,'#197766',6);
  m.tube(x,y+.155*s,z,.096*s,.0,.286*s,'#39a26b',6);
  m.tube(x,y+.264*s,z,.061*s,0,.208*s,'#87bc50',6);
 }else if(type===1){
  m.ball(x,y+.195*s,z,.075*s,.21*s,.075*s,'#1a8664',6,4);
  m.ball(x,y+.283*s,z,.068*s,.17*s,.068*s,'#49a64b',6,3)
 }else{
  m.ball(x,y+.20*s,z,.149*s,.138*s,.146*s,'#77ac39',7,4);
  m.ball(x-.047*s,y+.24*s,z+.018*s,.116*s,.119*s,.12*s,'#aed445',6,3)
 }
}
function palm(m,x,y,z,s){
 m.group(x,y,z,s,TAU*m.rand(),()=>{
  m.beam([0,0,0],[.02,.19,.01],.027,'#a85429',6,.021);
  m.beam([.02,.18,.01],[.102,.43,0],.021,'#d77736',5,.025);
  for(let k=0;k<8;k++)m.group(.1,.41,0,k%2?.87:1,k*TAU/8,()=>{
   const y=k%3===0?.18:.084,c=['#349765','#82c53d','#45983a','#add641'][k%4];
   m.face([[0,0,0],[.145,y-.028,.069],[.138,y,0]],c);
   m.face([[0,0,0],[.138,y,0],[.145,y-.033,-.067]],rgb(c,.82));
   m.face([[.145,y-.028,.069],[.313,y-.131,0],[.138,y,0]],c);
   m.face([[.138,y,0],[.313,y-.131,0],[.145,y-.033,-.067]],rgb(c,.89));
  })
 })
}
function banner(m,x,y,z,h,width,ink,swallow=true,angle=0){
 m.group(x,y,z,1,angle,()=>{
  m.tube(0,0,0,width*.036,width*.025,h,WOOD,6);
  m.tube(0,h,0,.056*width,.009*width,width*.12,GOLD,6);
  m.group(0,h-.013,0,width,0,()=>{
   for(let j=0;j<5;j++){
    const a=j/5,b=(j+1)/5,y=t=>Math.sin(t*5)*.041;
    const v=t=>[t,y(t),Math.sin(t*5)*.066];
    const p=t=>[t,y(t)-.53,Math.sin(t*5)*.066];
    const q=[v(a),p(a),p(b),v(b)];
    if(j===4&&swallow)q.splice(3,0,[.823,-.293,-.057]);
    m.face(q,ink,q.map(t=>t[0]*.8))
   }
   m.light(.65,()=>m.face([[.325,-.098,.09],[.183,-.224,.09],[.325,-.36,.09],[.467,-.224,.09]],'#ffe799',[.24,.24,.24,.24]))
  })
 })
}
function jetty(m,x,z,yaw,len=.54,width=.215){
 m.group(x,0,z,1,yaw,()=>{
  m.box(0,.083,len*.44,width,.066,len,'#82462c');
  let n=Math.ceil(len/.064);
  for(let j=0;j<n;j++)m.box(0,.125,(j+.5)/n*len-.02,width+.022,.029,len/n*.94,j%3===1?'#ba6d35':'#db8d44');
  for(let side of [-1,1])for(let u of [.08,.54,.93]){
   const px=side*width*.49,pz=len*u;
   m.tube(px,-.04,pz,.021,.021,.219,'#71482c',6,'#ffce82')
  }
  m.box(0,.128,len-.065,width+.088,.034,.102,'#df9e53');
  m.box(.033,.184,.12,.078,.087,.076,'#cc7842');
 })
}
function shore(m,id,main){
 const r=1,n=main?30:24,rs=Array.from({length:n},()=>1+(m.rand()-.5)*.103);
 const band=(s,y,k=0)=>circle(n,0,y,0,s).map(([x,h,z],i)=>[x*rs[i],h+k*m.rand(),z*rs[i]]);
 const floor=band(1.024,-.04),sand=band(.958,.058,.017),rock=band(.85,.094),rock2=band(.803,.183,.033),lip=band(.774,.227),land=band(.74,CROWN);
 m.strip(floor,sand,'#f7c078',.095);m.strip(sand,rock,'#ffe09a',.049);
 m.strip(rock,rock2,'#b77d56',.235);m.strip(rock2,lip,'#e8b36d',.174);
 const color=id===4?'#dfbb4f':'#94c84d';
 m.strip(lip,land,'#69a746',.13);m.face(land,color);
 for(let i=0;i<(main?21:15);i++){
  const a=TAU*(i+.3*m.rand())/(main?21:15),c=Math.cos(a),s=Math.sin(a),b=.81+.15*m.rand();
  if(c>.71&&Math.abs(s)<.37)continue;
  const size=.055+m.rand()*.093;
  boulder(m,b*s,.027,b*c,size,size*(.8+m.rand()),['#a78265','#bea177','#d8b387','#d39767'][i%4],5)
 }
 for(let i=0;i<11;i++){
  const a=i*2.27,b=1.04+m.rand()*.18;
  if(Math.cos(a)>.84&&Math.abs(Math.sin(a))<.3)continue;
  const size=.018+.055*m.rand();boulder(m,b*Math.sin(a),.0,b*Math.cos(a),size,size,'#ae9878',4)
 }
 for(let i=0;i<9;i++){
  const a=(i+.12)*TAU/9,x=Math.sin(a),z=Math.cos(a);
  if(z>.8&&Math.abs(x)<.48)continue;
  const f=.069+.04*m.rand();
  m.ball(.712*x,CROWN-.01,.712*z,f,.08,f,i%2?'#55a343':'#94be30',6,3)
 }
 jetty(m,.03,.661,.035,main?.59:.49,main?.22:.193);
 if(main)jetty(m,-.482,.493,-.69,.476,.172);
}
function gable(m,w,d,h,y,col){
 const a=w/2,b=d/2;
 m.face([[-a,y,b],[a,y,b],[a,y+h,0],[-a,y+h,0]],col);
 m.face([[a,y,-b],[-a,y,-b],[-a,y+h,0],[a,y+h,0]],col);
 for(let s of [-1,1]){
  const x=s*(a-.026);
  m.face([[x,y,b*s],[x,y,-b*s],[x,y+h,0]],'#ebc289')
 }
 m.box(0,y+h,0,w+.014,.022,.026,rgb(col,.78))
}
function house(m,x,y,z,s,yaw,roof,white=IVORY){
 m.group(x,y,z,s,yaw,()=>{
  m.box(0,.13,0,.375,.267,.297,white,.009);
  m.box(0,.024,0,.386,.051,.308,'#ca9360',.018);
  m.box(0,.076,.152,.067,.135,.013,WOOD);
  m.light(-1,()=>{for(const a of [-.118,.118])m.box(a,.15,.152,.049,.077,.013,SLATE)});
  for(const a of [-.192,.192])m.box(a,.14,0,.015,.084,.063,'#19517a');
  gable(m,.455,.38,.157,.257,roof);
  m.box(.119,.387,-.04,.052,.146,.061,'#f7ddb5')
 })
}
function tower(m,x,y,z,s,pal,spire=true){
 m.group(x,y,z,s,0,()=>{
  m.tube(0,0,0,.177,.157,.51,'#ffebc5',9);
  m.tube(0,0,0,.195,.18,.10,'#c59568',9);
  m.tube(0,.43,0,.158,.188,.045,'#ce8d48',9);
  m.tube(0,.477,0,.19,.19,.06,'#fff0ca',9);
  for(let i=0;i<6;i++)m.group(0,0,0,1,TAU*i/6,()=>m.light(-1,()=>m.box(0,.304,.161,.041,.117,.021,INK)));
  m.tube(0,.539,0,.203,.228,.029,pal[1],9);
  m.tube(0,.565,0,.227,.115,.136,pal[0],9);
  m.tube(0,.697,0,.127,.021,spire?.259:.123,pal[0],9);
  m.tube(0,spire?.943:.81,0,.036,.003,.10,GOLD,7)
 })
}
function citadel(m,side,hero=false){
 const p=colors[side],y=CROWN;
 m.group(0,y,-.075,1,side?-.24:.24,()=>{
  m.tube(0,.0,0,.576,.551,.14,'#cb9b72',12,'#f0d19d');
  m.box(0,.375,-.05,.55,.54,.437,IVORY,.046);
  m.box(0,.574,-.05,.56,.054,.456,'#c7844d',.032);
  m.box(0,.632,-.05,.615,.079,.491,'#fff8da',.025);
  gable(m,.643,.558,.235,.675,p[0]);
  m.light(-1,()=>{for(let j=-2;j<=2;j++)m.box(j*.093,.47,.175,.044,.112,.019,j%2===0?INK:'#f6ad3e')});
  tower(m,-.361,.064,.02,.808,p);tower(m,.366,.055,.022,.896,p);
  tower(m,-.084,.643,-.115,hero?.826:.665,p);
  banner(m,-.084,hero?1.458:1.28,-.115,.31,.303,p[0]);
  m.box(0,.184,.396,.721,.32,.14,IVORY,.024);
  for(let j=-4;j<=4;j++)m.box(j*.081,.36,.393,.053,.081,.136,'#fff5d6');
  tower(m,-.325,0,.396,.529,p,false);tower(m,.325,0,.396,.529,p,false);
  m.box(0,.133,.476,.181,.24,.025,WOOD);
  m.box(0,.111,.491,.126,.23,.008,INK);
  m.box(0,.252,.491,.17,.035,.015,GOLD);
  for(let i=-1;i<=1;i++)m.box(.012*i,.02+i*.03,.631-i*.077,.223,.052,.115,'#e5b177');
  if(hero){
   m.box(.056,.624,-.343,.312,.638,.261,'#f4e6ce');
   tower(m,.23,.557,-.268,1.17,p);
   tower(m,-.436,.176,-.336,.937,p)
  }
 });
 for(let j=0;j<7;j++){
  const a=(j+.58)*.665+.49;
  tree(m,Math.sin(a)*.624,y,Math.cos(a)*.62,.66+.39*m.rand(),j%2)
 }
 house(m,-.435,y,.24,.648,-.43,p[0]);house(m,.491,y,.228,.634,.31,p[0]);
 if(hero)for(let j=0;j<6;j++)house(m,Math.sin(j*.95)*.7,y,Math.cos(j*.95)*.7,.47,j*.95,j===1?TILE:p[0]);
}
function lamp(m){
 const y=CROWN;
 m.group(0,y,-.098,1,0,()=>{
  m.tube(0,0,0,.377,.28,.133,'#cfac7d',12);
  m.tube(0,.131,0,.248,.168,.391,IVORY,12);
  m.tube(0,.52,0,.173,.145,.177,'#ed5635',12);
  m.tube(0,.695,0,.146,.123,.203,'#fff4de',12);
  m.tube(0,.891,0,.129,.215,.071,SLATE,12);
  m.tube(0,.956,0,.216,.22,.048,INK,12,'#ffeac7');
  m.tube(0,.999,0,.138,.138,.21,GOLD,8);
  m.light(1,()=>m.tube(0,1.01,0,.143,.143,.128,'#fff1a5',8));
  for(let i=0;i<8;i++){
   const a=i*TAU/8;m.tube(.135*Math.sin(a),.993,.135*Math.cos(a),.012,.01,.21,INK,5)
  }
  m.tube(0,1.18,0,.194,.18,.035,INK,10);
  m.tube(0,1.21,0,.179,.05,.148,TILE,10);
  m.tube(0,1.345,0,.031,.001,.119,GOLD,6);
  m.box(0,.254,.208,.088,.221,.029,WOOD);
  m.box(0,.766,.136,.049,.084,.022,INK)
 });
 house(m,-.26,y,.242,.717,-.37,TILE);house(m,.28,y,.158,.72,.202,SLATE);
 for(let [x,z,s,k] of [[-.49,.074,1.08,0],[-.408,-.189,1.22,0],[.494,-.15,1,0],[.528,.16,.87,1],[-.494,.347,.72,2],[.303,.466,.72,1]])tree(m,x,y,z,s,k)
}
function mill(m){
 const y=CROWN;
 m.group(-.082,y,-.071,1,0,()=>{
  m.tube(0,0,0,.267,.17,.705,'#fff1c8',10);
  m.tube(0,.035,0,.267,.247,.105,'#b96f38',10);
  m.tube(0,.491,0,.21,.21,.031,WOOD,10);
  m.tube(0,.686,0,.264,.229,.06,WOOD,10);
  m.tube(0,.743,0,.233,.038,.226,TILE,10);
  m.box(0,.195,.238,.091,.24,.037,WOOD);
  m.box(-.128,.376,.162,.064,.091,.041,SLATE);
  m.beam([0,.67,0],[0,.67,.306],.046,WOOD,8)
 });
 house(m,-.43,y,.10,.68,-.48,TILE);
 for(let i=0;i<8;i++){
  const a=(i+.12)*.78,x=Math.sin(a),z=Math.cos(a);
  if(Math.abs(x)<.3&&z>.5)continue;
  m.group(.493*x,y,.49*z,.91,a,()=>{
   m.box(0,.014,0,.297,.038,.202,'#aa6b28');
   for(let j=0;j<5;j++)m.box((j-2)*.058,.067,0,.041,.081+.024*m.rand(),.196,j%2?'#ed9419':'#ffc538')
  })
 }
 for(let j=-1;j<=1;j+=2)tree(m,.559*j,y,.292,.794,2);
 for(let j=0;j<3;j++)tree(m,.39-.304*j,y,-.487,1.31-j*.163,1)
}
function blades(){
 const m=new Mesh();
 for(let i=0;i<4;i++)m.group(0,0,0,1,0,()=>{
  m.box(0,.257,0,.024,.546,.031,WOOD);
  m.box(-.051,.339,-.009,.104,.374,.014,'#fff3c6');
  for(let j=0;j<5;j++)m.box(-.052,.156+j*.092,.003,.111,.017,.019,'#cb7524');
  m.box(-.108,.341,.004,.014,.382,.02,WOOD)
 },0,i*Math.PI*.5);
 m.ball(0,0,0,.062,.062,.072,GOLD,8,4);return m.bake()
}
function observatory(m){
 const y=CROWN;
 m.tube(0,y,0,.551,.533,.087,SLATE,14,'#f4dba2');
 m.tube(0,y+.087,0,.448,.428,.098,'#e7c279',14);
 m.tube(0,y+.183,0,.35,.329,.304,'#e7eff4',14);
 for(let i=0;i<12;i++)m.group(0,y,0,1,i*TAU/12,()=>{
  m.box(0,.337,.34,.096,.204,.012,'#1a5583');
  m.tube(.077,.178,.326,.024,.024,.339,IVORY,6)
 });
 m.tube(0,y+.472,0,.373,.409,.060,'#dd9530',16);
 m.tube(0,y+.531,0,.405,.393,.043,INK,16);
 for(let i=0;i<5;i++){
  const a=i*.3,b=(i+1)*.3;
  m.tube(0,y+.565+.373*Math.sin(a),0,.386*Math.cos(a),.386*Math.cos(b),.373*(Math.sin(b)-Math.sin(a)),i===4?GOLD:'#0877a4',16)
 }
 for(let j=0;j<8;j++){
  const a=j*TAU/8;
  for(let k=0;k<4;k++){
   const pos=t=>[.394*Math.cos(t)*Math.sin(a),y+.562+.381*Math.sin(t),.394*Math.cos(t)*Math.cos(a)];
   m.beam(pos(k*.383),pos((k+1)*.383),.011,'#ffc858',5)
  }
 }
 m.tube(0,y+.93,0,.065,.028,.127,GOLD,9);
 for(let j=0;j<7;j++){const a=j*.757+.809;tree(m,.633*Math.sin(a),y,.633*Math.cos(a),.89+.15*(j%3),j%2)}
 for(let j=0;j<4;j++)m.box(0,y+.015+j*.027,.649-.058*j,.223,.047,.082,IVORY)
}
function orrery(){
 const m=new Mesh();
 m.group(0,0,0,1,0,()=>{
  m.ring(0,0,0,.221,.029,GOLD,24);
  m.group(0,0,0,1,0,()=>m.ring(0,0,0,.169,.022,'#fff2b3',22),0,1.17);
  m.light(.95,()=>m.ball(0,0,0,.102,.102,.102,'#59f2ff',10,5))
 },.76,.548);
 return m.bake()
}
function market(m,id){
 for(let j=0;j<3;j++){
  const x=(j-1)*.342;house(m,x,CROWN,-.17,.8,x*.59,[TILE,SLATE,'#288a86'][j]);
  m.group(x,CROWN,.145,.948,x*.65,()=>{
   for(let k of [-.139,.139])m.tube(k,0,.18,.014,.014,.271,WOOD,5);
   m.box(0,.077,.137,.312,.124,.162,'#b97745');
   const color=id===5?'#eb5d3b':'#21b897';
   for(let n=-2;n<=2;n++){
    const t=n*.065;
    m.face([[t-.034,.255,.217],[t+.034,.255,.217],[t+.034,.331,-.08],[t-.034,.331,-.08]],n%2===0?color:IVORY);
    m.box(t,.227,.211,.066,.062,.021,n%2===0?color:IVORY)
   }
  })
 }
 palm(m,.529,CROWN,.141,1.23);palm(m,-.541,CROWN,-.09,1.13);
 for(let n=0;n<4;n++)m.box(.216+n*.082,CROWN+.039,.38,.078,.082,.113,n%2?'#f4b442':'#e98327')
}
function islandModel(i,hero=false){
 const m=new Mesh(6521+i);
 shore(m,i===8?0:i,i<2||i===8);
 if(i===8)citadel(m,2,hero);else if(i<2)citadel(m,i,hero);else if(i===2)lamp(m);else if(i===3)observatory(m);else if(i===4)mill(m);else market(m,i);
 return m.bake()
}
function claim(p){
 const m=new Mesh();banner(m,0,0,0,.87,.416,colors[p][0],true,-.15);return m.bake()
}
module.exports={colors,INK,WOOD,IVORY,GOLD,TILE,SLATE,blades,orrery,islandModel,boulder,banner,palm,claim,tree,house,tower};
