'use strict';
const {C,clock,sides,teams,clamp}=require('./paint');
const M=require('./sim');

function message(a){
 const g=a.sim,p=a.side,m=g.players[p],e=g.players[1-p];
 if(a.selected>=0)return [M.FLEET[a.selected]+'已选中，点岛出发',C.gold];
 if(!m.moves)return [a.cam?'点岛派船占两岛  ·  拖海面转视角':'点岛派船，先占两座岛',C.gold];
 const n=a.indicators.slice(-1)[0];
 if(n&&n.p===p&&a.time-n.at<2.5&&n.kind!=='capture')return [n.msg,C.gold];
 if(M.count(g,p)>=2)return ['守住两座岛   ·   再坚持 '+Math.ceil(100-m.hold)+' 秒',C.mint];
 if(M.count(g,1-p)>=2)return ['对方正在得分，点岛夺回来！','#ffb49d'];
 if(!g.ships.some(s=>s.p===p&&s.at===p))return ['先占两岛，累计 100 秒获胜',C.text];
 if(m.moves===1)return ['再点另一座岛，派出第二队',C.gold];
 return ['点岛自动派船，也能先选下方船队',C.text]
}
function quickHud(a,b){
 const u=a.ui,g=a.sim,p=a.side,m=g.players[p],w=u.w;
 const left=b.margin,right=w-b.margin,space=right-left,cx=w/2,sy=a.top+39;
 u.rect(0,0,w,107+a.top,u.color(0,107+a.top,'rgba(3,23,42,.94)','rgba(4,42,67,.62)','rgba(4,61,91,0)'));
 u.roundBtn('pause',a.netPlay?'more':'pause',left+29,sy,25,()=>a.pop('pause'),a.netPlay?'菜单':'暂停');
 const available=space-2*(a.extra+72);
 const width=Math.min(686,available),rail=(width-152)/2,mid=cx;
 u.shape(mid-width/2,sy-30,width,64,13,u.color(sy-30,64,'#183f59','#072439'),'#cfb672',1.35);
 u.text(clock(M.QUICK_TIME-g.t),mid,sy-7,24,C.text);
 u.text('夺岛快局',mid,sy+16,13,C.soft);
 for(let j=0;j<2;j++){
  let z=j?1-p:p,n=g.players[z],x=mid+(j?58:-width/2+18);
  u.text((j?'对方':'我方')+'  '+Math.floor(n.hold)+' / 100',x,sy-9,17.8,sides[z],'left',true,rail-52);
  for(let k=0;k<3;k++){
   const own=g.ports[k+2].owner===z;
   u.diamond(x+rail-37+15*k,sy-9,5.8,own?sides[z]:'#224257',own?'#fffad1':'#55738b')
  }
  u.bar(x,sy+9,rail,11,n.hold/100,sides[z])
 }
 u.roundBtn('help','help',right-26-a.extra,sy,24,()=>a.pop('help'),'快局玩法');
 const y=u.h-a.bottom-91,ht=79;
 const [txt,col]=message(a),tw=Math.min(498,Math.max(313,txt.length*18.2+54)),ty=y-29;
 u.round(cx-tw/2,ty-17,tw,35,18,'rgba(4,30,49,.89)','#a5cdbf',1.05);
 u.text(txt,cx,ty,17.8,col,'center',true,tw-17);
 u.rect(0,y-13,w,ht+28+a.bottom,u.color(y-13,ht+32,'rgba(0,23,41,0)','rgba(3,28,50,.87)','#041a30'));
 const span=Math.min(940,space-8),start=(w-span)/2,gap=11;
 const cw=(span-4*gap)/6;
 for(let k=0;k<3;k++){
  const x=start+(cw+gap)*k,id='ship'+k,on=a.selected===k,mid=x+cw/2;
  const ship=g.ships.find(s=>s.p===p&&s.k===k);
  if(!ship){
   u.shape(x,y,cw,ht,10,'rgba(6,27,42,.78)','#6591a8');
   u.text('造船中',mid,y+22,17,C.soft);
   u.text(Math.ceil(m.build.left)+' 秒',mid,y+48,17,C.gold);
   u.bar(x+12,y+63,cw-24,7,1-m.build.left/m.build.full,C.gold);continue
  }
  const hcol=on||u.hover===id;
  u.shape(x,y,cw,ht,10,u.color(y,ht,on?'#496871':'#204c65','#08263e'),hcol?C.gold:'#75a8bb',on?2.9:1.15);
  u.sprite('ships',p*3+k%2,x+cw*.25,y+34,Math.min(57,cw*.43),null,p===1);
  const tx=x+cw*.69;
  u.text('第 '+(k+1)+' 队',tx,y+22,16.4,on?C.gold:C.text);
  const label=ship.back?'整备 '+Math.ceil(ship.back)+'s':ship.at<0?'→ '+M.PORTS[ship.dest].name:ship.at===p?'待命':M.PORTS[ship.at].name;
  u.text(label,tx,y+46,15.5,ship.back?C.orange:C.soft,'center',false,cw*.54);
  u.bar(x+12,y+64,cw-24,7,ship.hp/100,ship.hp<27?'#ff9978':C.mint);
  u.hit(id,x,y,cw,ht,()=>a.select(k),'第'+(k+1)+'队 · '+label);
 }
 const wind=start+3*(cw+gap),cd=Math.ceil(m.boostReady-g.t);
 const w1=cw*1.21;
 u.button('boost',cd>0?'顺风 '+cd+'s':'顺风',wind,y,w1,ht,()=>{if(cd>0){a.toast('顺风冷却中');return}a.cmd({kind:'boost'});a.toast('全队提速并恢复士气','good')},{size:20,icon:9,iconScale:.69,muted:cd>0});
 const xq=wind+w1+gap,rest=start+span-xq,wait=Math.ceil(m.quizWait||0);
 const effect=M.bonus(g,p),label=wait?'答题冷却 '+wait+'s':effect.name==='顺风'?'答题获顺风':'答题加速'+effect.name;
 u.button('challenge',label,xq,y,rest,ht,()=>a.ask(),{gold:!wait,muted:!!wait,size:21,icon:8,iconScale:.78,arrow:true});
 if(m.streak>1){
  const dot=xq+rest-36;
  u.round(dot-35,y-12,70,25,12,'#943c23','#ffe8b1',1.4);u.text(m.streak+' 连对',dot,y+1,14,C.text)
 }
}
module.exports={quickHud};
