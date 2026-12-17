'use strict';
// The vessel stays near the lens while the coast scrolls past in the
// opposite direction. Geometry is recycled beyond the camera frustum.
const {Mesh,circle}=require('./mesh');
const {model,mul,clamp,TAU}=require('./space');
const {banner,INK,WOOD,IVORY,GOLD,colors}=require('./coasts');
const sin=Math.sin,cos=Math.cos;
const seconds=88;
function daylight(time,mode=0){
 if(mode)return [mode===2?1:0,mode===3?1:0];
 // Day → amber evening → moonlight → first light.
 const p=(time%seconds)/seconds;
 const smooth=(a,b)=>{const x=clamp((p-a)/(b-a),0,1);return x*x*(3-2*x)};
 return [smooth(.155,.31)-smooth(.365,.52)+smooth(.713,.823)-smooth(.84,.977),smooth(.365,.52)-smooth(.713,.823)]
}
function illuminate(a,s){
 const mode=a.lightMode||0,goal=daylight(s.time,mode);
 if(!a.light)a.light={at:s.time,mode,dusk:goal[0],night:goal[1]};
 const l=a.light;
 if(l.mode!==mode){l.mode=mode;l.at=s.time;l.from=[l.dusk,l.night]}
 const d=l.from?clamp((s.time-l.at)/.71,0,1):1,blend=d*d*(3-2*d);
 const current=i=>d===1?goal[i]:l.from[i]+(goal[i]-l.from[i])*blend;
 s.dusk=l.dusk=current(0);s.night=l.night=current(1)
}
function balloon(team){
 const m=new Mesh(47),n=18,p=colors[team],red=team?'#ff6641':'#2770b2';
 let last;
 for(const [y,r] of [[.31,.103],[.44,.141],[.68,.326],[.898,.397],[1.067,.36],[1.206,.267],[1.28,.104],[1.293,.004]]){
  const c=circle(n,0,y,0,r);
  if(last)m.strip(last,c,i=>y<.5?GOLD:i%3===1?IVORY:i%3===2?red:p[0],.08);
  last=c
 }
 for(let i=0;i<6;i++){
  const q=i*TAU/6,x=sin(q),z=cos(q);
  m.beam([.093*x,.069,.093*z],[.285*x,.628,.285*z],.0065,WOOD,4);
 }
 m.tube(0,0,0,.09,.119,.134,WOOD,6,GOLD);
 m.tube(0,.093,0,.12,.121,.026,GOLD,6);
 m.light(.97,()=>m.ball(0,.271,0,.056,.081,.056,'#ff9627'));
 m.tube(0,1.28,0,.114,.033,.043,GOLD,9);
 banner(m,0,1.31,0,.173,.245,p[0],true,.17);
 return m.bake()
}
function surf(){
 const m=new Mesh(73);
 m.light(.92,()=>{
  for(let s of [-1,1])for(let j=0;j<21;j++){
   const x=(m.rand()-.5)*.334,z=(m.rand()-.5)*.135+.29,k=.008+m.rand()*.032;
   m.ball(x,.004+m.rand()*.048,z*s,k*1.93,k*.7,k,'#ddfff9',5,3)
  }
 });return m.bake()
}
function spray(s,origin,hero){
 const t=s.time;
 for(let j=0;j<(hero?5:3);j++){
  const k=(t*.77+j/(hero?5:3))%1;
  const r=.32+sin(k*3.14)*.81;
  const mat=mul(origin,model(.72-k*2.52,.016+.031*sin(k*TAU),0,r,0,0,.057*sin(k*TAU)));
  mat[8]*=1.58;mat[9]*=1.58;mat[10]*=1.58;
  s.put('sea-foam',surf,mat,true,true)
 }
}
function glider(){
 const m=new Mesh(913);
 // A little flying fish rolls through a ballistic arc above the bow wave.
 m.ball(0,0,0,.24,.07,.066,'#44dcf3',8,5);
 m.ball(.042,-.02,.006,.175,.052,.067,'#bafffa');
 for(let i of [-1,1]){
  m.face([[-.15,0,0],[-.3,.102*i,0],[-.245,0,0]],'#156490');
  m.face([[.051,.02,.04*i],[-.087,.015,.05*i],[-.203,.092,.23*i]],'#287bae');
  m.ball(.163,.017,.049*i,.019,.019,.009,INK,6,4)
 }
 return m.bake()
}
function marineLife(out,offset=0){
 for(let i=0;i<3;i++){
  const p=((out.time+offset+9.7-i*.22)%10.82)/1.357;
  if(p>1)continue;
  out.put('flying-fish',glider,model(-.35+3.15*p-i*.168,.51*(1-(2*p-1)**2)-.112,3.805+.104*i,.774-i*.12,-.07,0,Math.atan(.784-1.5*p)),true)
 }
}
function balloons(out){
 const t=out.time;
 for(let i=0;i<2;i++){
  const x=i===0?3.81+3.7*sin(t*.094):-5.46+4.2*sin(t*.07);
  out.put('airship'+i,()=>balloon(i),model(x,3.074+.42*sin(t*.561+i)+.38*i,-11.4-6*i,i?.874:1.516,t*.247,0,.105*cos(t*.832+i)),true)
 }
}
module.exports={illuminate,daylight,balloons,spray,marineLife,balloon};
