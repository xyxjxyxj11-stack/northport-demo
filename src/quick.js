'use strict';
const {C,clock,sides,clamp}=require('./paint');
const M=require('./sim'),{forecast}=require('./award');
const {waveButton,waveFeedback}=require('./wave-hud');
const {cannonButton}=require('./cannon-hud');

const team=k=>'第 '+(k+1)+' 队';
function progress(g,p){
 const islands=M.count(g,p),hold=g.players[p].hold;
 return {islands,hold,active:islands>=2,status:islands>=2?'累计中':hold>0?'已暂停':'未计时'}
}
function message(a){
 const g=a.sim,p=a.side,m=g.players[p],mine=M.mines(g,p);
 const note=a.note;
 if(note&&note.until>a.time){
  // Keep the map clear. A move acknowledgement and the next instruction
  // use the same line and the same team numbers as the fleet controls.
  const k=M.FLEET.findIndex(name=>note.msg.startsWith(name)&&note.msg.includes('→'));
  if(k>=0)return [note.msg.replace(M.FLEET[k],team(k)),C.mint];
  return [note.msg,note.type==='good'?C.mint:C.gold]
 }
 const ship=mine.find(s=>s.k===a.selected);
 if(ship){
  if(ship.back)return [team(ship.k)+'整备中，改选其他队',C.gold];
  if(ship.at<0)return [team(ship.k)+' → '+M.nodes(g)[ship.dest].name+'   ·   点其他岛改道',C.gold];
  return [team(ship.k)+'已选中   ·   点岛派船',C.gold]
 }
 if(M.trio(g)){
  const held=M.count(g,p),rivals=M.rivals(g,p).sort((i,j)=>g.players[j].hold-g.players[i].hold);
  if(!m.moves)return [M.NAMES[p]+'出航  ·  每岛每秒 1 分，先到 '+M.TRIO_GOAL+' 分获胜',C.gold];
  const leader=rivals[0];
  if(leader!=null&&g.players[leader].hold>=150&&g.players[leader].hold>m.hold)return [M.NAMES[leader]+'接近终点 · 争夺对方的岛屿',C.orange];
  if(!held)return ['选择舰队，再点一座岛抢占积分',C.gold];
  return ['每秒 +'+held+' 分  ·  还差 '+Math.ceil(M.TRIO_GOAL-m.hold)+' 分',C.mint]
 }
 const me=progress(g,p),op=progress(g,1-p);
 const last=a.indicators[a.indicators.length-1];
 if(last&&last.p===p&&a.time-last.at<2.5&&last.kind!=='capture')return [last.msg,C.mint];
 if(op.active)return ['对方正在累计   ·   夺回一座岛','#ffb49d'];
 if(!m.moves)return ['点岛派出第 1 队   ·   占 2 岛累计 '+M.QUICK_GOAL+' 秒获胜',C.gold];
 if(me.active){
  const remain=M.QUICK_GOAL-me.hold;
  return [remain>M.QUICK_TIME-g.t+1e-6?'守住至少 2 岛   ·   到时比累计时间':'守住至少 2 岛   ·   还需 '+Math.ceil(remain)+' 秒',C.mint]
 }
 if(me.hold>0)return ['再占 '+(2-me.islands)+' 岛，继续累计',C.gold];
 const spare=mine.find(s=>s.at===p&&!s.back);
 if(m.moves===1&&spare)return ['再点另一座岛，派出'+team(spare.k),C.gold];
 if(me.islands===1)return ['再占 1 岛，开始累计',C.gold];
 return ['同时占 2 岛，开始累计   ·   先选队可改道',C.text]
}
function scoreboard(a,b,scale){
 const u=a.ui,g=a.sim,w=u.w,sy=a.top+39;
 const left=b.margin,right=w-b.margin-a.extra,cx=(left+right)/2;
 const width=Math.min(784*scale,right-left-148),rail=(width-144)/2;
 u.rect(0,0,w,100+a.top,u.color(0,100+a.top,'rgba(3,23,42,.94)','rgba(4,42,67,.56)','rgba(4,61,91,0)'));
 const offset=28*clamp(1/(a.scalex||1),1,1.25);
 u.roundBtn('pause',a.netPlay?'more':'pause',left+offset,sy,27,()=>a.pop('pause'),a.netPlay?'菜单':'暂停');
 u.roundBtn('help','help',right-offset,sy,27,()=>a.pop('help'),'快局玩法');
 u.shape(cx-width/2,sy-32,width,65,14,u.color(sy-32,65,'#153e57','#062137'),'#c5b782',1.35);
 if(M.trio(g)){
  const timer=106,span=(width-timer-28)/3;
  const x0=cx-width/2+12;
  u.text(clock(M.QUICK_TIME-g.t),x0+timer/2-5,sy-9,23,C.text);
  u.text('目标 '+M.TRIO_GOAL+' 分',x0+timer/2-5,sy+15,14,C.soft);
  g.players.forEach((m,i)=>{
   const x=x0+timer+span*i+7,len=span-17,col=sides[i],mine=i===a.side;
   u.line(x-8,sy-19,x-8,sy+20,'#355870');
   u.text((mine?'我 · ':'')+M.NAMES[i],x,sy-10,17*scale,col,'left',true,len*.53);
   // Make a sub-second lead visible as the race is decided.
   const score=g.t>=M.QUICK_TIME-15||m.hold>=M.TRIO_GOAL-15?m.hold.toFixed(1):Math.floor(m.hold);
   u.text(m.out?'已撤离':score+' 分',x+len,sy-10,17*scale,m.out?C.soft:C.text,'right',true,len*.45);
   u.bar(x,sy+9,len,10,m.hold/M.TRIO_GOAL,col,'#031a2e')
  });
  return
 }
 u.text(clock(M.QUICK_TIME-g.t),cx,sy-9,25,C.text);
 u.text('剩余时间',cx,sy+15,14*scale,C.soft);
 for(let j=0;j<2;j++){
  const p=j?1-a.side:a.side,col=sides[p],{islands,hold,active,status}=progress(g,p);
  const x=cx+(j?55:-width/2+17),center=x+rail*.486;
  u.text((j?'对方':'我方')+' '+islands+'/3 岛',x,sy-10,17.8*scale,col,'left',true,rail*.35);
  u.round(center-rail*.119,sy-23,rail*.238,26,13,active?col:'rgba(2,19,35,.60)');
  u.text(status,center,sy-10,15.6*scale,active?'#08233b':C.soft,'center',true,rail*.218);
  u.text((active?Math.floor(hold):hold)+' / '+M.QUICK_GOAL+' 秒',x+rail,sy-10,17.5*scale,C.text,'right',true,rail*.37);
  u.bar(x,sy+10,rail,10,hold/M.QUICK_GOAL,col,'#031a2e')
 }
}
function shipLabel(g,ship){
 if(ship.back)return '整备 '+Math.ceil(ship.back)+' 秒';
 if(ship.at<0)return '→ '+M.nodes(g)[ship.dest].name;
 if(ship.at===ship.p)return '待命';
 const n=g.ports[ship.at];
 const state=M.hostile(n,ship.p)?'争夺':n.owner===ship.p?'驻守':'占领';
 return state+' '+M.nodes(g)[ship.at].name
}
function fleetCard(a,k,x,y,w,h,scale){
 const u=a.ui,g=a.sim,p=a.side,m=g.players[p],ship=g.ships.find(s=>s.p===p&&s.k===k);
 const id='ship'+k,on=a.selected===k,hot=on||u.hover===id||u.down===id;
 if(!ship){
  u.shape(x,y,w,h,10,'rgba(5,28,45,.87)','#54859a');
  u.text(team(k),x+w/2,y+21,17*scale,C.soft);
  u.text('造船 '+Math.ceil(m.build.left)+' 秒',x+w/2,y+47,16.4*scale,C.gold);
  u.bar(x+12,y+h-15,w-24,7,1-m.build.left/m.build.full,C.gold);return
 }
 const order=a.orders?.[k];
 const label=order?'派往'+M.nodes(g)[order.to].name+'…':shipLabel(g,ship);
 u.shape(x,y,w,h,10,u.color(y,h,on?'#346775':'#1b4b64','#07233b'),hot?C.gold:'#79a7b9',on?3:1.2);
 if(on){
  u.shape(x+4,y+4,w-8,h-8,7,null,'rgba(255,216,135,.45)');
  u.path([x+w/2-9,y-1,x+w/2,y-8,x+w/2+9,y-1],C.gold)
 }
 const tx=x+w*.675;
 u.sprite('ships',p*3+k%2,x+w*.185,y+35,Math.min(66,w*.318),null,p===1);
 u.text(team(k),tx,y+21,17.5*scale,on?C.gold:C.text,'center',true,w*.57);
 u.text(label,tx,y+47,16.4*scale,ship.back?C.orange:on?C.gold:ship.at<0?C.aqua:C.soft,'center',true,w*.598);
 u.bar(x+12,y+h-15,w-24,7,ship.hp/100,ship.hp<27?'#ff9978':C.mint);
 u.hit(id,x,y,w,h,()=>a.select(k),team(k)+(on?' 已选中':'')+' · '+label)
}
function quickHud(a,b){
 if(a.overlay)return;
 const u=a.ui,g=a.sim,p=a.side,m=g.players[p],w=u.w;
 const scale=clamp(1/(a.scalex||1),1,1.2);
 scoreboard(a,b,scale);
 const h=82,y=u.h-a.bottom-h-13,cy=y-28;
 const [txt,col]=message(a),size=18*scale;
 const lane=waveFeedback(a,b.margin,cy-2,34);
 u.setfont(size);
 const tw=Math.min(lane,Math.max(248,u.c.measureText(txt).width+58));
 u.round((w-tw)/2,cy-19,tw,38,19,'rgba(4,29,47,.93)','#93b9b8',1.06);
 u.text(txt,w/2,cy,size,col,'center',true,tw-22);
 u.rect(0,y-12,w,h+25+a.bottom,u.color(y-12,h+28,'rgba(0,23,41,0)','rgba(3,28,50,.88)','#041a30'));
 const span=Math.min(1128*scale,w-2*b.margin-8),start=(w-span)/2,gap=span<930?7:10;
 const hasGun=g.cannonEnabled!==false,cw=hasGun?(span-6*gap)/7.95:(span-5*gap)/6.95;
 for(let k=0;k<3;k++)fleetCard(a,k,start+k*(cw+gap),y,cw,h,scale);
 const wind=start+3*(cw+gap),windW=cw*1.06,cd=Math.ceil(m.boostReady-g.t),active=Math.ceil(m.boostUntil-g.t);
 const windName=active>0?'顺风 '+active+' 秒':'顺风';
 u.button('boost',windName,wind,y,windW,h,()=>{
  if(cd>0){a.toast('顺风冷却中');return}
  a.cmd({kind:'boost'});
  if(!a.note&&!a.netPlay)a.toast('全队提速   ·   恢复士气','good')
 },{size:19.5*scale,icon:windW>=168?9:null,iconScale:.6,muted:cd>0&&active<=0,on:active>0,
    detail:cd>0?'冷却 '+cd+' 秒':'提速 · 补士气',detailSize:15.6*scale});
 const waveX=wind+windW+gap;
 waveButton(a,waveX,y,cw,h);
 const gunX=waveX+cw+gap;
 if(hasGun)cannonButton(a,{x:gunX,y,w:cw,h});
 const xq=hasGun?gunX+cw+gap:gunX,rest=start+span-xq,wait=Math.ceil(m.quizWait||0);
 const open=a.question&&a.question.slot===m.challenges&&!a.question.result;
 const label=wait?'答题冷却':open?'继续答题':'答题加速';
 const detail=wait?wait+' 秒后可答':forecast(g,p).label;
 u.button('challenge',label,xq,y,rest,h,()=>a.ask(),{gold:!wait,muted:!!wait,size:21.5*scale,icon:rest>=260?8:null,iconScale:.75,detail,detailSize:16.5*scale});
 if(m.streak>1&&(!hasGun||m.streak!==m.cannonProgress)){
  const dot=xq+rest-40;
  u.round(dot-35,y-11,70,24,12,'#943c23','#ffe8b1',1.4);u.text(m.streak+' 连对',dot,y+1,14,C.text)
 }
}
module.exports={quickHud,scoreboard,progress,message,shipLabel};
