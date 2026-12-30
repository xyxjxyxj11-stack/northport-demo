'use strict';
const Wave=require('./wave');
const Cannon=require('./cannon');
// All time on this map is effective match time. A host advances the simulation
// in fixed 200ms steps, whether it is a phone with a bot or a room server.
const STEP=.2, NORMAL=900, EXTRA=180, END=NORMAL+EXTRA;
const VERSION='northport.1.3',QUICK_TIME=180,QUICK_GOAL=100;
const PORTS=[
 {name:'蔚蓝港',x:.115,y:.53,tile:0,type:'base',benefit:'蓝方主港'},
 {name:'赤霞港',x:.885,y:.47,tile:1,type:'base',benefit:'橙方主港'},
 {name:'北港',x:.451,y:.176,tile:3,type:'key',benefit:'舰队航速 +18%'},
 {name:'星盘岛',x:.500,y:.500,tile:4,type:'key',benefit:'研究速度 +25%'},
 {name:'金穗岛',x:.549,y:.824,tile:2,type:'key',benefit:'木材 +0.8/秒'},
 {name:'西市',x:.270,y:.845,tile:5,type:'market',benefit:'金币 +1/秒 · 控制商路'},
 {name:'东市',x:.730,y:.155,tile:5,type:'market',benefit:'金币 +1/秒 · 控制商路'}
];
// Quick play has one objective. Both sides have identical distances to
// the lighthouse and mirrored distances to the two southern islands.
const QUICK_PORTS=PORTS.slice(0,5).map((v,i)=>({...v,x:[.115,.885,.5,.34,.66][i],y:[.436,.436,.21,.707,.707][i]}));
// In three-way matches port numbers 0..2 are homes, 3..5 are objectives,
// and 6..8 are the classic trade routes. The board is equilateral in sailing
// time, with two equally near objectives for every home. Keep the original
// two-seat indices intact for saved matches, replays and AI.
const TRIO_GOAL=180,SPAN=.316,TRI_HEIGHT=.642,TRI_MID=.201+TRI_HEIGHT/3;
const trioHomes=[
 {...PORTS[0],x:.5-SPAN,y:.201},
 {...PORTS[1],x:.5+SPAN,y:.201},
 {name:'紫岚港',x:.5,y:.201+TRI_HEIGHT,tile:6,type:'base',benefit:'紫方主港'}
];
const trioKeys=[
 {...PORTS[2],x:.5,y:TRI_MID-TRI_HEIGHT*.52},
 {...PORTS[3],x:.5-SPAN*.78,y:TRI_MID+TRI_HEIGHT*.26},
 {...PORTS[4],x:.5+SPAN*.78,y:TRI_MID+TRI_HEIGHT*.26}
];
const TRIO_QUICK=[...trioHomes,...trioKeys];
const TRIO_PORTS=[...TRIO_QUICK,
 {...PORTS[5],x:.102,y:.817},
 {...PORTS[6],x:.898,y:.817},
 {...PORTS[5],name:'中市',x:.5,y:.456}
];
const trio=g=>g.players?.length===3;
const nodes=g=>trio(g)?g.quick?TRIO_QUICK:TRIO_PORTS:g.quick?QUICK_PORTS:PORTS;
const goal=g=>trio(g)?TRIO_GOAL:QUICK_GOAL;
const keyStart=g=>trio(g)?3:2;
const rivals=(g,p)=>g.players.map((_,i)=>i).filter(i=>i!==p&&!g.players[i].out);
const hostile=(n,p)=>n.force.some((v,i)=>i!==p&&v>0);
const blocked=(g,p,i)=>g.ports[i].owner>=0&&g.ports[i].owner!==p;
const besieger=(g,i)=>trio(g)?g.ports[i].siegeBy??-1:1-i;
const siegeAt=(g,i)=>trio(g)?g.ports[i].siege||0:g.players[1-i].siege;
const NAMES=['蔚蓝','赤霞','紫岚'],FLEET=['先锋队','旗舰队','巡航队','远航队'];
const ROUTES=['主港','领土','贸易','科技'];
const METHODS=['驻守敌方主港 30 秒','累计控点 4 分钟','交付 600 单位货物','完成星港启航'];
const BUILDS=[
 {name:'造船坞',desc:['增加第三支舰队','增加第四支舰队'],cost:[[125,65,22],[235,140,36]],icon:'ship'},
 {name:'采木场',desc:['每秒多产 0.8 木材','每秒再产 0.8 木材'],cost:[[85,20,15],[125,60,26]],icon:'wood'},
 {name:'商会',desc:['自动出货，开启贸易路线','商船每趟节省 22 秒'],cost:[[110,65,28],[225,115,46]],icon:'cash'},
 {name:'研究院',desc:['开启星港科技，自动研究首项','所有研究速度 +20%'],cost:[[120,55,22],[250,155,45]],icon:'star'},
 {name:'修船厂',desc:['返航整备时间缩短 8 秒','非争夺时，舰队恢复加快'],cost:[[160,80,32],[190,120,35]],icon:'repair'},
 {name:'星港',desc:['五项研究完毕后，在一座据点供能 90 秒'],cost:[[340,210,45]],icon:'rocket'}
];
const TECH=[
 {name:'海风帆装',desc:'全队航速 +15%',gold:0,wood:0,time:80},
 {name:'船体加固',desc:'争夺时消耗士气减少 15%',gold:90,wood:40,time:98},
 {name:'复式账簿',desc:'金币与木材产量提高 20%',gold:145,wood:65,time:112},
 {name:'星图测绘',desc:'占领中立与敌方据点更快',gold:180,wood:90,time:118},
 {name:'天穹引擎',desc:'解锁星港建造与科技胜利',gold:225,wood:135,time:130}
];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),other=p=>1-p;
const dist=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*.57);
const sailingX=TRI_HEIGHT*.57/(Math.sqrt(3)*SPAN);
const travel=(g,a,b)=>trio(g)?Math.hypot((a.x-b.x)*sailingX,(a.y-b.y)*.57):dist(a,b);
const valid=(x,len)=>Number.isInteger(x)&&x>=0&&x<len;
const after=(g,seconds)=>(g.tick+seconds*5)/5;
function rnd(g){g.rng=(Math.imul(g.rng,1664525)+1013904223)>>>0;return g.rng/4294967296}
function team(side){
 return {gold:260,wood:135,b:[0,0,0,0,0,0],build:null,tech:0,res:null,delivered:0,trade:0,
  market:5+side,hold:0,siege:0,bestSiege:0,launch:0,boostUntil:0,boostReady:0,
  waveCharge:0,waveReady:0,waveUntil:0,waveId:0,
  cannonProgress:0,shells:0,shot:null,impact:null,
  challenges:0,correct:0,streak:0,quizWait:0,flotsam:0,moves:0,captures:0,retreats:0,totalGold:0,totalWood:0,
  spent:0,deliveryValue:0,income:[1.12,.6],block:false};
}
function addShip(g,p){
 const k=g.ships.filter(s=>s.p===p).length;
 const n={p,k,x:nodes(g)[p].x,y:nodes(g)[p].y,at:p,dest:p,hp:100,back:0,face:p===0?1:-1};
 g.ships.push(n);return n;
}
function event(g,kind,p,msg,node=-1){
 g.log.push({id:++g.serial,t:g.t,kind,p,msg,node});
 if(g.log.length>16)g.log.shift();
}
function create(seed=1,ai=1,quick=false,size=2){
 if(size!==2&&size!==3)throw Error('请选择双人或三人');
 if(size===3)ai=-1;
 let g={v:VERSION,quick:!!quick,seed:seed>>>0,rng:seed>>>0,tick:0,t:0,players:Array.from({length:size},(_,p)=>team(p)),ships:[],ports:[],
  ai,brain:{next:ai===0?10:4,style:seed%3,order:0},supply:{node:2+(seed%3),end:60},log:[],serial:0,end:null};
 g.ports=nodes(g).map((_,i)=>({owner:i<size?i:-1,cap:0,by:-1,force:Array(size).fill(0)}));
 if(size===3)g.supply.node++;
 for(let p=0;p<size;p++){
  if(size===3)g.players[p].market=6+p;
  addShip(g,p);addShip(g,p);if(quick)g.players[p].build={i:0,full:36,left:36}}
 if(quick){g.supply={node:-1,end:QUICK_TIME+1};g.brain.next=[9,5,3][ai]||0}
 event(g,'start',-1,'季风起航 · 先派一队占领据点');
 return g;
}
function count(g,p){
 const start=keyStart(g);let total=0;
 for(let i=start;i<start+3;i++)if(g.ports[i].owner===p)total++;
 return total
}
function mines(g,p){return g.ships.filter(s=>s.p===p)}
function docked(g,p,node){return g.ships.filter(s=>s.p===p&&s.at===node&&s.back<=0)}
function closest(g,p,target){
 let candidates=mines(g,p).filter(s=>s.back<=0&&s.at!==target&&s.at!==-1&&s.hp>=18&&!hostile(g.ports[s.at],p));
 candidates.sort((a,b)=>(g.quick?(a.at===p?-1:0)-(b.at===p?-1:0):0)||travel(g,a,nodes(g)[target])-travel(g,b,nodes(g)[target])||a.k-b.k);
 return candidates.length?candidates[0].k:-1;
}
function price(g,p,i){return BUILDS[i]&&BUILDS[i].cost[g.players[p].b[i]]}
function canBuild(g,p,i){
 const a=g.players[p],c=price(g,p,i);
 if(!c)return '已达最高级';
 if(i===5&&a.tech<5)return '先完成 5 项研究';
 if(a.build)return '建设队正在忙碌';
 if(a.gold<c[0]||a.wood<c[1])return '资源不足';
 return '';
}
function spend(a,gold,wood){a.gold-=gold;a.wood-=wood;a.spent+=gold}
function canStudy(g,p){
 const a=g.players[p],z=TECH[a.tech];
 if(!a.b[3])return '请先建造研究院';
 if(!z)return '科技已全部完成';
 if(a.res)return '研究进行中';
 if(a.gold<z.gold||a.wood<z.wood)return '资源不足';
 return '';
}
function fireWave(g,p,counter=false,to=1-p){
 if(!valid(to,g.players.length)||to===p||g.players[to].out)return '请选择仍在对战的对手';
 const a=g.players[p],target=g.players[to];
 if(g.waveEnabled===false)return '本房间未开启造浪';
 if(!counter&&!Wave.charged(g,p))return '答对一道题可获得造浪';
 if(Wave.wait(g,p))return '造浪冷却中';
 if(Wave.left(g,to))return '对方仍在浪中';
 a.waveCharge=0;a.waveReady=g.t+Wave.COOLDOWN;
 target.waveUntil=g.t+Wave.DURATION;target.waveId=(target.waveId||0)+1;
 if(trio(g)){a.waveTarget=to;a.casts=(a.casts||0)+1;target.waveBy=p}
 if(counter)g.brain.waveAt=0;
 else if(p===0&&g.ai>0&&!g.brain.waveAt)g.brain.waveAt=g.t+6;
 const slow=Math.round((1-Wave.FACTOR)*100);
 event(g,'wave',p,NAMES[p]+(counter?'反击造浪':'造浪')+' · '+(trio(g)?NAMES[to]:'对方')+'航速 −'+slow+'% '+Wave.DURATION+' 秒');
 return ''
}
// A shot stores a point on the chart, never a target ship. The last impact
// stays available for a client that missed a frame or reconnected mid-flight.
function launch(g,p,x,y,counter=false){
 const a=g.players[p];
 if(!counter)a.shells--;
 const id=(a.impact?.id||0)+1;
 a.shot={id,by:p,fired:g.t,until:after(g,Cannon.FLIGHT),x,y};
 event(g,'cannon',p,Cannon.launchText(NAMES[p],counter));
 if(p===0&&g.ai>0){
  g.brain.dodgeAt=after(g,g.ai===1?.8:.4);
  if(id===1)g.brain.cannonAt=after(g,6)
 }
}
// Actions return errors instead of mutating the state on illegal commands.
function issue(g,p,m){
 if(g.end)return '对局已结束';
 if(!valid(p,g.players.length)||g.players[p].out||!m||typeof m!=='object')return '无效指令';
 const a=g.players[p];
 if(g.quick&&!['move','boost','wave','cannon','surrender'].includes(m.kind))return '快局由港口自动建设';
 switch(m.kind){
  case 'wave':
   if(trio(g)&&(!valid(m.to,3)||Object.keys(m).length!==2))return '请选择造浪目标';
   return fireWave(g,p,false,trio(g)?m.to:1-p);
  case 'cannon':{
   if(g.cannonEnabled===false)return '本房间未开启炮击';
   if(Object.keys(m).length!==3||!Cannon.validAim(m.x,m.y))return '请指定海图上的落点';
   if(a.shot)return '炮弹仍在飞行';
   if(!Cannon.stock(g,p))return '连续答对 '+Cannon.REQUIRED+' 题可获得炮弹';
   launch(g,p,m.x,m.y);return '';
  }
  case 'move':{
   if(!valid(m.to,nodes(g).length)||!(m.k===-1||valid(m.k,4)))return '请指定舰队和海岛';
   if(g.quick&&m.to<g.players.length&&m.to!==p)return '快局只争夺中间三座岛';
   if(g.players[m.to]?.out)return '这座主港已撤离';
   const k=m.k===-1?closest(g,p,m.to):m.k;
   const s=g.ships.find(f=>f.p===p&&f.k===k);
   if(!s)return '暂无空闲舰队，请手动选队改道';
   if(s.back>0)return '正在母港整备';
   if(s.dest===m.to)return s.at===m.to?'已驻守此处':'正在前往此处';
   s.dest=m.to;s.at=-1;s.face=nodes(g)[m.to].x>=s.x?1:-1;a.moves++;
   event(g,'move',p,FLEET[k]+'驶向'+nodes(g)[m.to].name,m.to);return '';
  }
  case 'build':{
   if(!valid(m.i,BUILDS.length))return '无效建筑';
   const err=canBuild(g,p,m.i);if(err)return err;
   const c=price(g,p,m.i);spend(a,c[0],c[1]);a.build={i:m.i,left:c[2],full:c[2]};
   event(g,'building',p,'开工 · '+BUILDS[m.i].name,p);return '';
  }
  case 'research':{
   const err=canStudy(g,p);if(err)return err;
   const z=TECH[a.tech];spend(a,z.gold,z.wood);a.res={left:z.time,full:z.time};
   event(g,'research',p,'开始研究 · '+z.name,p);return '';
  }
  case 'route':{
   if(!a.b[2])return '请先建造商会';
   if(!valid(m.to,g.ports.length)||nodes(g)[m.to].type!=='market')return '请选择集市';
   if(m.to===a.market)return '正在使用这条商路';
   a.market=m.to;a.trade=Math.max(0,a.trade-.15);event(g,'route',p,'商船改道至'+nodes(g)[m.to].name,m.to);return '';
  }
  case 'boost':{
   if(g.t<a.boostReady)return '顺风正在恢复';
   a.boostReady=g.t+(g.quick?42:70);a.boostUntil=Math.min(g.t+20,Math.max(a.boostUntil,g.t)+(g.quick?10:14));
   for(const s of mines(g,p))if(!s.back)s.hp=Math.min(100,s.hp+18);
   event(g,'boost',p,'顺风 · 全队恢复士气并加速 '+(g.quick?10:14)+' 秒',p);return '';
  }
  case 'surrender':withdraw(g,p);return '';
  default:return '无效指令';
 }
}
// Display the same effect we would grant at this point in the simulation.
function bonus(g,p){
 const a=g.players[p],extra=Math.min(2,a.streak||0);
 const ship=mines(g,p).filter(s=>s.back>0).sort((a,b)=>b.back-a.back)[0];
 if(ship)return {name:'整备',ship,seconds:Math.min(ship.back,6+extra)};
 const work=a.build||a.res;
 if(work&&work.left>0)return {name:a.build?(a.build.i===0?'造船':'建造'):'科研',work,seconds:Math.min(work.left,6+extra)};
 if(g.quick||mines(g,p).some(s=>s.at<0))return {name:'顺风',seconds:Math.max(0,Math.min(5+extra,g.t+20-Math.max(g.t,a.boostUntil)))};
 return {name:'金币',coins:45+extra*5}
}
function repair(g,s,dt){
 s.back=Math.max(0,s.back-dt);
 if(s.back<1e-6){s.back=0;s.hp=100;s.at=s.p;event(g,'ready',s.p,FLEET[s.k]+'整备完毕',s.p)}
}
// Only an authoritative question check calls this, never a network command.
function challenge(g,p,slot,ok,skip=false){
 if(!valid(p,g.players.length)||g.players[p].out||(g.ai>=0&&p===1))return null;
 const a=g.players[p];
 if(g.end||slot!==a.challenges||a.quizWait>0)return null;
 a.challenges++;
 if(skip||!ok){
  a.streak=0;
  if(g.cannonEnabled!==false)a.cannonProgress=0;
  if(!skip)a.quizWait=5;
  return {reward:skip?'':'答题冷却 5 秒',slot}
 }
 const {name,ship,work,seconds,coins}=bonus(g,p);
 a.correct++;a.streak=(a.streak||0)+1;
 if(g.waveEnabled!==false)a.waveCharge=1;
 // Legacy streaks still count for the ordinary bonus, never for ammunition.
 let shellEarned=false;
 if(g.cannonEnabled!==false){
  a.cannonProgress=Cannon.progress(g,p)+1;
  if(a.cannonProgress===Cannon.REQUIRED){
   shellEarned=true;a.cannonProgress=0;a.shells=Cannon.stock(g,p)+1
  }
 }
 if(ship)repair(g,ship,seconds);
 else if(work)work.left-=seconds;
 else if(coins)a.gold+=coins;
 else a.boostUntil=Math.max(a.boostUntil,g.t)+seconds;
 const value=coins?'+'+coins:seconds===0?'已满 20 秒':(ship||work?'−':'+')+Number(seconds.toFixed(1))+' 秒';
 const reward=(a.streak>1?a.streak+' 连对 · ':'')+name+' '+value;
 event(g,'reward',p,'挑战成功 · '+reward);return shellEarned?{reward,slot,shellEarned}:{reward,slot};
}
function income(g,p,dt){
 const a=g.players[p],r=g.ports,plus=a.tech>=3?1.2:1;
 const keys=keyStart(g),gold=(1.12+r.slice(keys+3).filter(n=>n.owner===p).length)*plus;
 const wood=(.6+.8*a.b[1]+.8*Number(r[keys+2].owner===p))*plus;
 a.income=[gold,wood];a.gold+=gold*dt;a.wood+=wood*dt;a.totalGold+=gold*dt;a.totalWood+=wood*dt;
 if(a.build&&(a.build.left-=dt)<1e-6){
  const i=a.build.i;a.build=null;a.b[i]++;
  event(g,'built',p,BUILDS[i].name+' · '+(a.b[i]===1?'建成':'升级完成'),p);
  if(i===0)addShip(g,p);
  if(i===3&&!a.tech&&!a.res)issue(g,p,{kind:'research'});
 }
 if(a.res&&(a.res.left-=dt*(1+(r[keys+1].owner===p?.25:0)+(a.b[3]>=2?.2:0)))<1e-6){
  event(g,'learn',p,TECH[a.tech].name+'研究完成',p);a.tech++;a.res=null;
 }
 if(a.b[2]){
  a.block=blocked(g,p,a.market);
  if(a.block)a.trade=Math.max(0,a.trade-dt*.001);
  else if(a.delivered<500||g.t>=720)a.trade+=dt/(a.b[2]===2?83:105);
  else a.trade=Math.min(.99,a.trade+dt/(a.b[2]===2?83:105));
  if(a.trade>=1-1e-8){
   a.trade=0;a.delivered+=100;a.gold+=85;a.deliveryValue+=85;
   event(g,'cash',p,NAMES[p]+'商船抵达 · '+a.delivered+'/600',a.market);
  }
 }
 if(a.b[5]&&count(g,p)>=1)a.launch=Math.min(90,a.launch+dt);
 if(g.t>480&&count(g,p)>=2)a.hold=Math.min(240,a.hold+dt);
}
function sailDistance(g,s,dt){
 const a=g.players[s.p];
 // g.t is the END of this interval. Include the interval ending at
 // waveUntil so a four-second wave slows exactly twenty movements.
 const wave=g.t<=a.waveUntil?Wave.FACTOR:1;
 return dt*(g.quick?.043:s.k%2===0?.029:.023)*(a.tech>=1?1.15:1)*(!g.quick&&g.ports[keyStart(g)].owner===s.p?1.18:1)*(g.t<a.boostUntil?1.7:1)*wave
}
function navigate(g,dt){
 for(const s of g.ships){
  if(s.back>0){repair(g,s,dt);continue}
  if(s.at<0){
   const v=nodes(g)[s.dest],d=travel(g,s,v);
   const step=sailDistance(g,s,dt);
   if(d<=step){s.at=s.dest;s.x=v.x;s.y=v.y}
   else{s.x+=(v.x-s.x)*step/d;s.y+=(v.y-s.y)*step/d}
  }
 }
 // Resolve after the fifteenth movement but before counting island defenders.
 if(g.cannonEnabled!==false)for(const a of g.players)if(a.shot&&g.t>=a.shot.until)land(g,a)
}
function retreat(g,s,reason){
 const p=s.p,a=g.players[p],i=s.at;
 s.hp=0;s.at=-2;s.dest=p;s.back=g.quick?10:a.b[4]?14:22;s.x=nodes(g)[p].x;s.y=nodes(g)[p].y;
 a.retreats++;event(g,'retreat',p,FLEET[s.k]+reason+'，返回整备',i)
}
function land(g,a){
 const {id,by,x,y}=a.shot;
 let hit=null,nearest=Infinity;
 for(const s of g.ships){
  if(s.p===by||s.back>0||s.at===-2||s.hp<=0)continue;
  const d=dist(s,a.shot);
  if(d<=Cannon.RADIUS+1e-12&&(d<nearest||d===nearest&&(s.k<hit.k||s.k===hit.k&&(s.p-by+3)%3<(hit.p-by+3)%3))){hit=s;nearest=d}
 }
 a.impact={id,by,at:g.t,x,y,k:hit?hit.k:-1,hitX:hit?hit.x:x,hitY:hit?hit.y:y};
 if(trio(g))a.impact.victim=hit?hit.p:-1;
 a.shot=null;
 if(hit)retreat(g,hit,'被击沉');
 event(g,'impact',by,NAMES[by]+'炮击'+(hit?' · 击沉'+(trio(g)?NAMES[hit.p]:'对方')+FLEET[hit.k]:'落空'))
}
function resolvePort(g,i,dt){
 const n=g.ports[i],fleets=g.players.map((_,p)=>docked(g,p,i));
 const force=fleets.map((list,p)=>list.reduce((sum,s)=>sum+(s.k%2===1?1.24:1)*(g.t<g.players[p].boostUntil?1.14:1),0));
 n.force=force;
 for(let p=0;p<g.players.length;p++){
  const a=g.players[p];
  const opposition=force.reduce((sum,v,j)=>j===p?sum:sum+v,0);
  for(const s of fleets[p]){
   if(opposition>0){
    const drain=opposition*4.15/fleets[p].length*(a.tech>=2?.85:1)*(i===p?.67:1);
    s.hp-=dt*drain;
    if(s.hp<=0)retreat(g,s,'士气耗尽')
   }else if(i===p||n.owner===p){
    s.hp=Math.min(100,s.hp+dt*((i===p?3.8:1.5)+(a.b[4]===2?2.5:0)));
   }
  }
 }
 const first=force.findIndex(v=>v>0);
 const alone=first>=0&&!hostile(n,first)?first:-1;
 if(i<g.players.length){
  if(trio(g)){
   if(g.quick)return;
   // An uninterrupted siege belongs to one fleet at one harbour.
   const attacker=alone>=0&&alone!==i&&!g.players[i].out&&g.t>600?alone:-1;
   n.siege=attacker<0?0:Math.min(30,(n.siegeBy===attacker?n.siege:0)+dt);
   n.siegeBy=attacker;
   if(attacker>=0){
    const a=g.players[attacker];a.siege=Math.max(a.siege,n.siege);
    a.bestSiege=Math.max(a.siege,a.bestSiege)
   }
   return
  }
  const atk=g.players[1-i];
  atk.siege=alone===1-i&&g.t>600?Math.min(30,atk.siege+dt):0;
  atk.bestSiege=Math.max(atk.siege,atk.bestSiege);return;
 }
 if(alone!==-1&&n.owner!==alone){
  if(n.by!==alone){n.by=alone;n.cap=0}
  n.cap+=dt*(g.players[alone].tech>=4?1.4:1)*Math.min(1.65,force[alone])/(g.quick?n.owner<0?4.6:6.6:n.owner<0?7:10);
  if(n.cap>=1-1e-7){n.owner=alone;n.cap=0;n.by=-1;g.players[alone].captures++;
   event(g,'capture',alone,NAMES[alone]+'占领'+nodes(g)[i].name,i)}
 }else if(alone===n.owner||first<0){
  n.cap=Math.max(0,n.cap-dt/4);if(!n.cap)n.by=-1;
 }
}
function measures(g,p){
 const a=g.players[p];
 if(g.quick)return [0,a.hold*100/goal(g),0,0];
 const r=a.res?1-clamp(a.res.left/a.res.full,0,1):0;
 const pad=a.b[5]?1:a.build&&a.build.i===5?1-a.build.left/a.build.full:0;
 return [a.bestSiege/30,a.hold/240,a.delivered/600,(a.tech+r+pad+a.launch/90)/7].map(n=>clamp(n*100,0,100));
}
function weighted(vals){return vals.slice().sort((a,b)=>b-a).reduce((s,v,i)=>s+v*(4-i)/10,0)}
function score(g,p){return g.quick?g.players[p].hold:weighted(measures(g,p))}
function who(a){
 return [a.siege>=30-1e-7,a.hold>=240-1e-7,a.delivered>=600,a.launch>=90-1e-7].indexOf(true)
}
function withdraw(g,p){
 if(!trio(g)){finish(g,1-p,'对方撤离',-1);return}
 const a=g.players[p];a.out=true;a.shot=null;a.waveCharge=0;a.waveUntil=0;a.build=null;a.res=null;
 g.ships=g.ships.filter(s=>s.p!==p);
 for(const s of g.ships)if(s.dest===p){s.at=-1;s.dest=s.p;s.face=nodes(g)[s.p].x>=s.x?1:-1}
 for(const n of g.ports){
  if(n.owner===p)n.owner=-1;
  if(n.by===p){n.by=-1;n.cap=0}
  n.force[p]=0;
  if(n.siegeBy===p||n===g.ports[p]){n.siegeBy=-1;n.siege=0}
 }
 event(g,'withdraw',p,NAMES[p]+'撤离了海域');
 const active=rivals(g,p);
 if(active.length===1)finish(g,active[0],'其余舰队已撤离',-1)
}
function finish(g,w,reason,route){
 if(g.end)return;
 for(const a of g.players)if(a.shot)a.shot=null;
 g.end={w,reason,route,score:g.players.map((_,p)=>score(g,p)),parts:g.players.map((_,p)=>measures(g,p)),at:g.t};
}
function judge(g){
 if(trio(g)){
  const active=g.players.map((_,i)=>i).filter(i=>!g.players[i].out);
  const complete=g.quick?[]:active.filter(p=>who(g.players[p])>=0);
  if(!complete.length&&(g.quick?g.t<QUICK_TIME&&!active.some(p=>g.players[p].hold>=TRIO_GOAL-1e-7):g.t<END))return;
  const high=Math.max(...active.map(i=>score(g,i)));
  const top=complete.length?complete:active.filter(i=>Math.abs(score(g,i)-high)<1e-6);
  const route=complete.length===1?who(g.players[top[0]]):g.quick?1:-1;
  const reason=complete.length?(complete.length===1?METHODS[route]:'同时达成目标'):
    g.quick?high>=TRIO_GOAL?'控岛积分达到 '+TRIO_GOAL:'时间到 · 比较控岛积分':'加时 · 强项加权';
  finish(g,top.length===1?top[0]:-1,reason,route);
  g.end.leaders=top;return
 }
 if(g.quick){
  const a=g.players[0].hold,b=g.players[1].hold;
  if(g.t>=QUICK_TIME||Math.max(a,b)>=QUICK_GOAL-1e-7)
   finish(g,Math.abs(a-b)<.00001?-1:a>b?0:1,g.t>=QUICK_TIME?'时间到 · 比较控岛时长':'控岛累计 100 秒',1);
  return
 }
 let l=who(g.players[0]),r=who(g.players[1]);
 if(l>=0&&r>=0)return finish(g,-1,'双方同时达成目标',-1);
 if(l>=0||r>=0){const route=l>=0?l:r;return finish(g,l>=0?0:1,METHODS[route],route)}
 if(g.tick>=END*5){let d=score(g,0)-score(g,1);finish(g,Math.abs(d)<1e-7?-1:d>0?0:1,'加时 · 强项加权',-1)}
}
function aiAct(g,p=1,level=g.ai,brain=g.brain){
 const a=g.players[p],b=g.players[1-p],us=mines(g,p),enemy=mines(g,1-p),r=g.ports;
 const isTrade=brain.style===1,isStudy=brain.style===2;
 brain.next=g.t+[12,7.5,5][level]+rnd(g)*[6,3,2][level];
 brain.order++;
 if(!a.build){
  const actions=isTrade?[2,0,1,3,2,0,4,3,1,4]:isStudy?[3,1,0,3,2,0,4,2,1,4]:[0,1,2,3,0,4,2,3,1,4];
  let levels=[0,0,0,0,0];let choice=a.tech===5&&!a.b[5]?5:actions.find(i=>a.b[i]<++levels[i]);
  if(choice!==undefined)issue(g,p,{kind:'build',i:choice});
 }
 if(!(isTrade&&a.b[2]<2&&a.gold<300))issue(g,p,{kind:'research'});
 if(a.block&&r[11-a.market].owner!==1-p)issue(g,p,{kind:'route',to:11-a.market});
 const inc=node=>enemy.filter(s=>s.dest===node&&!s.back).length;
 const here=node=>us.filter(s=>s.dest===node&&!s.back).length;
 const total=us.filter(s=>!s.back).length;
 let ranked=[];
 for(let i=0;i<7;i++){
  let val=0;
  if(i===p){if(g.t>555&&inc(i))val=19+inc(i)*3;else continue}
  else if(i===1-p){if(g.t<588||level===0)continue;val=brain.style===0?9:4;if(a.siege>0)val+=6}
  else if(i<5){val=7+(i===3&&isStudy?3:0)+(r[i].owner===p?-5:1)+(g.supply.node===i&&g.supply.end-g.t<35?2:0);
   if(g.t>445&&count(g,1-p)>=2)val+=4;if(a.b[5]&&!count(g,p))val+=4;
  }else{val=(a.market===i?(a.block?14:(isTrade?7:4)):(b.delivered>=400?13:4))+(r[i].owner===p?-4:0);if(g.t>620&&a.delivered>=400&&i===a.market)val+=4}
  if(here(i)&&here(i)>inc(i))continue;
  if(inc(i)>total&&i!==p)continue;
  val+=rnd(g)*3;
  ranked.push({i,val});
 }
 ranked.sort((x,y)=>y.val-x.val);
 if(g.t>=a.boostReady&&(us.some(s=>s.hp<64)||a.siege>0))issue(g,p,{kind:'boost'});
 if(!ranked.length||level===0&&rnd(g)<.29)return;
 let target=ranked[0].i;
 const candidates=us.filter(s=>!s.back&&s.dest!==target&&(s.at>=0||target===p)&&s.hp>20).map(s=>{
  let cost=dist(s,PORTS[target])+(100-s.hp)*.006;
  if(s.at===p&&g.t>590&&inc(p))cost+=10;
  if(s.at>=2&&here(s.at)===1){if(inc(s.at))cost+=4;if(r[s.at].owner!==p)cost+=3;else cost+=.45}
  return {s,cost};
 }).sort((a,b)=>a.cost-b.cost);
 if(candidates.length&&(candidates[0].cost<2.9||ranked[0].val>14))issue(g,p,{kind:'move',k:candidates[0].s.k,to:target});
}
function quickStep(g){
 const a=g.players[1],d=g.brain;
 if(g.ai>=0&&g.t>=d.next){
  const skill=g.ai,friends=mines(g,1),rivals=mines(g,0);
  const at=(list,t)=>list.filter(s=>!s.back&&s.dest===t).length;
  d.next=g.t+[12,8,5][skill]+rnd(g)*[6,3,2][skill];
  const dests=[2,3,4].map(i=>{
   const own=g.ports[i].owner===1,us=at(friends,i),them=at(rivals,i);
   const val=(own?0:3)+(i===4?.65:0)-us*2+(them>us?skill:0)+rnd(g)*1.4;
   return {i,val}
  }).sort((x,y)=>y.val-x.val);
  let to=dests[0].i;
  let choices=friends.filter(s=>s.at>=0&&s.hp>24&&s.dest!==to&&(!at(rivals,s.at)||at(friends,s.at)>1));
  choices.sort((s,t)=>(s.at===1?-3:0)-(t.at===1?-3:0)+dist(s,QUICK_PORTS[to])-dist(t,QUICK_PORTS[to]));
  if(choices.length&&dests[0].val>.1)issue(g,1,{kind:'move',k:choices[0].k,to});
  if(skill>0&&g.t>=a.boostReady&&friends.some(s=>s.hp<(skill===1?50:76)))issue(g,1,{kind:'boost'})
 }
 navigate(g,STEP);
 for(let i=0;i<g.ports.length;i++)resolvePort(g,i,STEP);
 for(let p=0;p<g.players.length;p++){
  const m=g.players[p];if(m.out)continue;
  if(m.build&&(m.build.left-=STEP)<1e-6){
   m.build=null;m.b[0]=1;addShip(g,p);
   m.res={left:52,full:52};
   event(g,'built',p,'新船到港 · 第三队可以出发了',p)
  }else if(m.res&&(m.res.left-=STEP)<1e-6){
   m.tech++;m.res=m.tech===1?{left:54,full:54}:null;
   event(g,'learn',p,m.tech===1?'风帆升级 · 全队航速提升':'船体升级 · 全队更耐久',p)
  }
  if(trio(g))m.hold=Math.min(TRIO_GOAL,Math.round((m.hold+STEP*count(g,p))*5)/5);
  else if(count(g,p)>=2)m.hold=Math.min(QUICK_GOAL,Math.round((m.hold+STEP)*5)/5);
 }
 judge(g)
}
function classicStep(g){
 if(g.ai>=0&&g.t>=g.brain.next)aiAct(g);
 navigate(g,STEP);
 if(trio(g))for(const a of g.players)a.siege=0;
 for(let i=0;i<g.ports.length;i++)resolvePort(g,i,STEP);
 for(let p=0;p<g.players.length;p++)if(!g.players[p].out)income(g,p,STEP);
 if(g.t>=g.supply.end){
  const i=g.supply.node,p=g.ports[i].owner;
  if(p>=0){const a=g.players[p];a.gold+=55;a.wood+=35;a.flotsam++;event(g,'supply',p,NAMES[p]+'获物资 · 55 金币 / 35 木材',i)}
  g.supply={node:keyStart(g)+((i-keyStart(g)+1+Math.floor(rnd(g)*2))%3),end:g.t+85};
 }
 if(g.t===480)event(g,'phase',-1,'领土计时开启 · 同时控制两个据点');
 if(g.t===600)event(g,'phase',-1,'主港保护已结束，坚守 30 秒可获胜');
 if(g.t===720)event(g,'phase',-1,'末批商船获准交货');
 if(g.t===900)event(g,'phase',-1,'进入 3 分钟加时，仍可直接取胜');
 judge(g)
}
// React to the launch warning alone. Use existing moves and wind, leave
// contested ports alone, and never inspect the player's incoming shot.
function dodge(g){
 const a=g.players[1],us=mines(g,1).filter(s=>!s.back);
 if(g.t>=a.boostReady&&g.t>=a.boostUntil&&us.some(s=>s.at===-1)){
  issue(g,1,{kind:'boost'});return
 }
 const free=us.filter(s=>s.at>=1&&g.ports[s.at].owner===1&&!g.ports[s.at].force[0]);
 const fleet=free.find(s=>s.at===1)||free[0];
 if(!fleet)return;
 const to=[2,3,4].filter(i=>g.ports[i].owner!==1&&!us.some(s=>s.dest===i))
  .sort((i,j)=>dist(fleet,nodes(g)[i])-dist(fleet,nodes(g)[j]))[0];
 if(to!==undefined)issue(g,1,{kind:'move',k:fleet.k,to})
}
function botCannon(g){
 const b=g.brain;
 if(b.dodgeAt&&g.t>=b.dodgeAt){b.dodgeAt=0;dodge(g)}
 // One demonstration per match, six seconds after the first human launch.
 // If every ship is repairing, wait until a valid target returns to service.
 if(!b.cannonAt||g.t<b.cannonAt||g.players[1].shot)return;
 const active=mines(g,0).filter(s=>!s.back);
 const target=active.find(s=>s.at>=2)||active.find(s=>s.at===-1)||active[0];
 if(!target)return;
 let {x,y}=target;
 if(target.at===-1){
  // Extrapolate the visible course at current speed. The player can still
  // turn, accelerate or disrupt this estimate with a wave.
  const v=nodes(g)[target.dest],d=dist(target,v);
  const fraction=d?Math.min(1,sailDistance(g,target,Cannon.FLIGHT)/d):0;
  x+=(v.x-x)*fraction;y+=(v.y-y)*fraction
 }
 b.cannonAt=0;launch(g,1,x,y,true)
}
function step(g,rate=1){
 if(g.end||rate<=0)return;
 g.t=++g.tick/5;
 for(const a of g.players)if(a.quizWait>0)a.quizWait=Math.max(0,Math.round((a.quizWait-STEP/rate)*1000)/1000);
 if(g.quick)quickStep(g);else classicStep(g);
 // One pending reply at most. Cast between ticks, like a human, without
 // rolling the bot RNG or fabricating a successful quiz answer.
 if(!g.end&&g.ai>0&&g.brain.waveAt&&g.t>=g.brain.waveAt&&!Wave.wait(g,1)&&
    g.ships.some(s=>s.p===0&&s.at===-1&&!s.back))fireWave(g,1,true);
 if(!g.end&&g.ai>0&&g.cannonEnabled!==false&&(g.brain.dodgeAt||g.brain.cannonAt))botCannon(g)
}
module.exports={trio,TRIO_GOAL,TRIO_PORTS,TRIO_QUICK,goal,rivals,keyStart,hostile,blocked,besieger,siegeAt,travel,QUICK_TIME,QUICK_GOAL,QUICK_PORTS,nodes,STEP,NORMAL,END,EXTRA,VERSION,PORTS,NAMES,FLEET,ROUTES,METHODS,BUILDS,TECH,clamp,dist,create,issue,bonus,challenge,step,score,weighted,measures,judge,finish,canBuild,price,canStudy,aiAct,count,closest,mines,docked};
