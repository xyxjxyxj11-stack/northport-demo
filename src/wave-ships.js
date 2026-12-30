'use strict';
const {DURATION,left}=require('./wave');
const {STEP}=require('./sim');
const {clamp,model,mul,TAU}=require('./space');
const {Mesh}=require('./mesh');
const {sin,PI}=Math;

// One pose per fleet slot. Interpolate up to the next 200 ms tick, never
// advance through a stale snapshot or restart the impact on reconnect.
function motion(g,s,w,dt,speed,still){
 const remaining=left(g,s.p);
 if(!remaining||s.back||g.waveEnabled===false)return null;
 const age=DURATION-remaining,id=g.players[s.p].waveId;
 const fresh=!w||w.id!==id;
 if(fresh)w={id,age,time:age};
 const next=fresh?age:clamp(w.age+dt*speed,age,age+STEP);
 // Compress fast-forward so a ×8 match still shows a single readable roll.
 w.time+=(next-w.age)/(1+.75*(speed-1));w.age=next;
 if(still){
  w.fade=1;w.lift=w.pitch=w.roll=w.surge=w.pass=0;return w
 }
 // A crest travels from bow to stern. The hull rises as the middle
 // passes, then pitches down and rocks back through two smaller swells.
 const heavy=s.k%2,t=w.time+.057,period=1.16+.073*heavy+.025*s.k;
 const pass=Math.min(1,t%period/(.72+.05*heavy)),fade=clamp((DURATION-next)/.38,0,1);
 const strength=fade*(.52+.48*Math.exp(-t*1.45)),crest=sin(PI*pass);
 w.fade=fade;w.pass=pass;w.surge=strength*crest;
 w.lift=.314*w.surge*crest+.041*strength*sin(TAU*t/period);
 w.pitch=strength*(.273*sin(TAU*pass)+.08*sin(2*TAU*t/period));
 w.roll=(s.k%2===s.p?1:-1)*strength*.325*sin(TAU*t/(.85+.092*heavy));
 return w
}

// Blue-green water, a broken white lip, and side foam all share two
// immutable meshes across both teams. Only the model matrices animate.
function crest(){
 const m=new Mesh(23);
 m.light(.87,()=>{
  const section=i=>{
   const z=i/10-1,h=(1-z*z)*(.91+.21*m.rand()),x=-.23*z*z+.056*m.rand();
   const at=(dx,y)=>[x+dx*(.53+.47*h),.017+y*h,z*1.28];
   return [at(.55,0),at(.29,.21),at(.13,.44),at(-.08,.58),
    at(-.21,.47-m.rand()*.15),at(-.09,.27),at(-.32,0)]
  };
  const colors=['#0e88b9','#0fb6da','#72e9ef','#faffff','#a7f9ff','#0fb8d9'];
  let a=section(0);
  for(let i=1;i<=20;i++){
   const b=section(i);
   for(let j=0;j<colors.length;j++)m.face([a[j],a[j+1],b[j+1],b[j]],colors[j]);
   if(i>1&&i<20){
    const [x,y,z]=b[3],k=.034+.06*m.rand();
    m.face([a[3],b[3],[x-.11,y+k,z-.09]],'#f4ffff');
    m.face([[x-.115,y+k,z],[x-.15,y+k,z-.054],[x-.17,y+2*k,z-.029]],'#dcffff')
   }
   a=b
  }
 });
 return m.bake()
}
function foam(){
 const m=new Mesh(31);
 m.light(.93,()=>{
  for(const side of [-1,1]){
   const at=(i,k)=>{
    const t=i/22,h=sin(PI*t);
    return [1.19-2.38*t,.023+.062*h*sin(k*1.1),side*(.2+.34*h+.165*k*(h+.13))]
   };
   let rim=1.44;
   for(let i=0;i<22;i++){
    m.face([at(i,0),at(i,1),at(i+1,1),at(i+1,0)],'#0fc3ea');
    const k=1.32+.96*m.rand();
    m.face([at(i,1),at(i,rim),at(i+1,k),at(i+1,1)],i%4?'#edffff':'#9ef5ff');
    if(i%3){
     m.face([at(i,rim+.19),at(i+.2,k+.65),at(i+.98,k+.22)],'#dcffff');
     m.face([at(i,rim),at(i+.51,k+.24),at(i+.8,1.14)],'#faffff')
    }
    rim=k
   }
  }
 });
 return m.bake()
}
function breaker(scene,base,w,spray){
 const {pass,surge,fade}=w;
 scene.glass('wave/foam',foam,mul(base,model(0,0,0,1+.16*surge)),.91*fade);
 if(surge<.01)return;
 const x=1.39-2.82*pass,front=model(x,0,0);
 front[0]=.53+.47*surge;
 front[5]=.37+.63*surge;
 scene.glass('wave/crest',crest,mul(base,front),Math.min(.82,2.1*surge));
 for(const side of [-1,1]){
  const drop=model(x*.63,.06+.59*surge,side*(.31+.91*pass),1+surge,side*pass,side*pass);
  scene.glass('wake/spray',spray,mul(base,drop),Math.min(1,2.14*surge))
 }
}
function flatBreaker(u,x,y,z,face,w){
 const {pass,surge,fade}=w,c=u.c;
 c.save();c.translate(x,y);c.scale(z*face,z);
 c.globalAlpha=.9*fade;
 u.oval(0,0,.63,.194,null,'#00b8df',.104);
 for(const side of [-1,1]){
  c.save();c.scale(side,1);
  const rise=surge*(side>0?1.52-pass:.52+pass),h=.16+.43*rise,span=.62+.08*rise;
  // Curl the whitecap back over the turquoise face of the wave.
  u.path([.13,.163,.48,.013,span-.08,-h*.85,span,-h,span+.102,-h*.85,
   span+.14,-h*.52,span+.046,-h*.56,span+.048,-h*.26,span+.09,-h*.07,
   span+.06,.037,.56,.105,.29,.166],'#079ec8','#86f7ff',.029);
  u.path([.39,.069,span-.08,-h*.85,span,-h,span+.102,-h*.85,span+.14,-h*.52,
   span+.063,-h*.69,span+.006,-h*.6,span-.011,-h*.34,span-.062,-h*.48,.51,.025],'#f3ffff');
  u.path([.05,.191,.25,.172,.33,.165,.51,.111,.59,.067],null,'#edffff',.038,false);
  if(surge>.01)for(let j=0;j<5;j++){
   const k=j/5;
   u.dot(.4+.44*pass+k*.15,-rise*(.48+.39*sin(2.4*j))-.034,.042*(1-.5*k)*rise,'#f6ffff')
  }
  c.restore()
 }
 c.restore()
}
module.exports={motion,breaker,flatBreaker};
