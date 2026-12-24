'use strict';
const M=require('./sim'),{quickHud}=require('./quick');
const {C,TAU,clock,sides,teams,clamp}=require('./paint');
const chart=require('./chart');
function layout(a){
 const u=a.ui;
 const margin=a.safe+13;
 const top=70+a.top,bottom=u.h-116-a.bottom;
 const mh=bottom-top-29;
 const unit=a.sim.quick?Math.min(mh*.373,(u.w-2*margin)*.147):Math.min(mh*.274,(u.w-2*margin)*.115);
 const points=M.nodes(a.sim).map((p,i)=>({
  x:margin+(u.w-2*margin)*p.x,y:top+mh*p.y,
  size:unit*(i<2?a.sim.quick?1.34:1.56:i===3?1.04:i>4?.96:1)
 }));
 return {points,unit,top,bottom,mh,margin,inner:u.w-2*margin}
}
function water(a,box){
 const u=a.ui,c=u.c,t=u.t,w=u.w,h=u.h;
 u.cover('sea',0,0,w,h);
 u.rect(0,0,w,h,u.color(0,h,'rgba(1,17,37,.52)','rgba(4,74,110,.04)','rgba(7,47,88,.05)','rgba(4,22,46,.52)'));
 for(let i=0;i<89;i++){
  let x=w*((i*13.36+i*i*1.771+t*(.004+.0005*(i%4)))%1),y=h*((i*3.097+.2)%1);
  const k=Math.sin(t*1.6+i*2.3)*.5+.5;
  if(k<.22)continue;
  let dx=(4+i%9)*k;
  c.globalAlpha=.085+k*.23;
  u.path([x-dx,y+1,x,y,x+dx*.62,y+.5,x+dx,y-.1],null,'#bfeaff',.6+k*.6,false);
  if(i%9===0)u.line(x,y-3*k,x,y+3*k,'#fffcec',.9)
 }
 c.globalAlpha=1;
 // Prevailing breeze and pairs of gulls, behind every interactive target.
 for(let i=0;i<5;i++){
  let x=((t*14+127*i+119)% (w+280))-140,y=h*(.27+.35*Math.sin(i+2.1)*.53)+12*Math.cos(i+t*.5);
  if(i>=3)y+=.38*h;
  c.globalAlpha=.7;
  let wing=3*Math.cos(i*1.7+t*3.2);
  u.path([x-7,y+wing,x-3,y+wing*.4-1,x,y+2,x+3,y+wing*.4-1,x+7,y+wing],null,'#f1f1d5',1.3,false);
 }c.globalAlpha=1;
}
function dashes(u,x1,y1,x2,y2,ink,thickness,shift,spacing=13){
 const c=u.c;c.save();if(c.setLineDash){c.setLineDash([3,spacing-3]);c.lineDashOffset=-shift%spacing}
 u.line(x1,y1,x2,y2,ink,thickness);c.restore()
}
function route(a,b){
 const u=a.ui,g=a.sim;
 for(let p=0;p<2;p++){
  const tm=g.players[p];if(!tm.b[2]||tm.delivered>=600)continue;
  const h=b.points[p],m=b.points[tm.market],f=tm.trade;
  const loc=t=>({x:h.x+(m.x-h.x)*t,y:h.y+(m.y-h.y)*t+Math.sin(t*Math.PI)*(p?-1:1)*35});
  const ink=tm.block?'rgba(255,134,96,.75)':'rgba(255,219,133,.65)';
  for(let i=0;i<30;i+=2){const s=loc(i/30),e=loc((i+1)/30);u.line(s.x,s.y,e.x,e.y,ink,1.7)}
  const z=loc(.16+f*.7),size=b.unit*.419;u.oval(z.x,z.y+4,size*.43,5,'rgba(204,248,244,.44)');
  u.sprite('ships',p*3+2,z.x,z.y-size*.34,size,size,p===1);
  if(tm.block){u.dot(z.x+16,z.y-14,10,'#b03530',C.gold);u.text('!',z.x+16,z.y-14,16)}
 }
}
function island(a,b,i){
 const g=a.sim,n=g.ports[i],port=M.PORTS[i],u=a.ui,c=u.c;
 const {x,y,size:s}=b.points[i],own=n.owner,col=sides[own<0?2:own],team=teams[own<0?2:own];
 const focus=a.hover==='port'+i,can=a.selected>=0,bonus=g.supply.node===i,base=i<2,key=!base&&i<5;
 const active=n.force[0]>0&&n.force[1]>0;
 const siege=base?g.players[1-i].siege/30:0;
 const yb=y+s*.23;
 u.glow(x,yb,s*.86,own<0?'rgba(128,251,214,.5)':own===0?'rgba(39,216,255,.77)':'rgba(255,164,93,.52)');
 u.oval(x,yb+3,s*.493,s*.227,'rgba(0,36,61,.56)');
 u.oval(x,yb,s*.51,s*.224,null,'rgba(183,254,241,.38)',2);
 const cycle=(u.t*.32+i*.217)%1;c.globalAlpha=.42*(1-cycle);
 u.oval(x,yb,s*(.51+.17*cycle),s*(.224+.09*cycle),null,col,3);c.globalAlpha=1;
 if(focus||can)u.oval(x,yb,s*.56,s*.27,'rgba(255,247,176,.09)',focus?C.gold:'rgba(255,255,204,.5)',focus?4:2.5);
 if(own>=0)u.oval(x,yb,s*.524,s*.246,null,col,3.3);
 const bump=focus?1.04:1;
 u.sprite('isles',port.tile,x,y-s*.048,s*bump,s*bump);
 // Each claimed island flies a cloth pennant in the team colour.
 if(own>=0&&!base){
  const xx=x+s*.27,yy=y-s*.16,hh=s*.31;
  u.line(xx,yy+5,xx,yy-hh,'#482f22',3.1);u.line(xx-1,yy+4,xx-1,yy-hh,'#f9e2a6',1.15);
  let flap=Math.sin(u.t*4+i)*2;
  u.path([xx,yy-hh,xx+13,yy-hh+2,xx+27,yy-hh+1+flap,xx+22,yy-hh+8+flap,xx+27,yy-hh+15+flap,xx+12,yy-hh+16,xx,yy-hh+13],own===0?'#0d8ff0':'#f65a31',C.text,1);
  u.diamond(xx+10,yy-hh+8,3,'#ffeb9f')
 }
 if(i===2){
  const sx=x-s*.06,sy=y-s*.412;
  u.glow(sx,sy,12+4*Math.sin(u.t*3),'#ffe7a4');u.dot(sx,sy,2.9,'#fffbd0')
 }
 const label=port.name;
 const lw=base?113:key?107:88,lh=28,lx=x-lw/2,ly=y+s*.335;
 u.shape(lx,ly+2,lw,lh,6,'rgba(2,25,44,.5)');
 u.shape(lx,ly,lw,lh,6,u.color(ly,lh,team,'#09233d'),focus?C.gold:col,1.3);
 const symbol=base?'anchor':key?'flag':'cash';
 if(symbol==='cash')u.icon(0,lx+16,ly+14,19);else u.sym(symbol,lx+17,ly+14,17,own===-1?C.gold:col);
 u.text(label,x+8,ly+14,16.5,C.text);
 if(n.cap>0||siege>0){let f=Math.max(n.cap,siege);u.bar(lx+2,ly+lh+2,lw-4,8,f,sides[base?1-i:n.by])}
 if(base&&g.players[i].build&&!g.quick){
  const pr=g.players[i].build;
  const tx=x,ty=y-s*.46;
  u.round(tx-52,ty-14,104,26,10,'rgba(4,29,47,.9)','#c9aa76');
  u.text(M.BUILDS[pr.i].name+' '+Math.ceil(pr.left)+'s',tx,ty-2,14,C.gold);
  u.bar(tx-44,ty+8,88,5,1-pr.left/pr.full,C.gold)
 }
 if(bonus){
  const xx=x-s*.405,yy=y-s*.315+Math.sin(u.t*2)*2;
  u.glow(xx,yy,32,'rgba(255,204,65,.75)');u.round(xx-30,yy-12,60,24,12,'#553d18','#ffd578',1.3);
  u.icon(0,xx-16,yy,22);u.text(Math.max(0,Math.ceil(g.supply.end-g.t))+'s',xx+10,yy,13.5,'#fff2bc')
 }
 if(active){
  u.round(x-31,y-16,62,26,12,'#882f27','#faac8e',1.2);u.text('争夺中',x,y-3,15,C.text)
 }else if(siege>0){
  u.round(x-54,y-21,108,31,11,'#ad3629','#ffcf82',1.3);u.text('占领 '+Math.ceil(30*(1-siege))+'s',x,y-5,17)
 }else if(n.cap>0) {
  u.round(x-29,y-16,58,25,9,'#0b263ff0',sides[n.by]);u.text(Math.floor(n.cap*100)+'%',x,y-4,15)
 }
 if((focus||can)&&!g.quick){
  let tx=x,ty=ly+lh+16;
  if(ty>b.bottom-3)ty=y-s*.586;
  const description=base?g.t<600?'保护至 10:00':'驻守 30 秒':port.benefit;
  if(focus){u.round(tx-88,ty-13,176,26,8,'rgba(4,26,41,.96)','#d4c090');u.text(description,tx,ty,14,C.gold)}
 }
 u.hit('port'+i,x-s*.54,y-s*.53,s*1.08,s*.9+lh,()=>a.move(i),port.name+' · '+(g.quick?base?'主港':'点岛派船':port.benefit))
}
function unitPos(s,b,g){
 if(!s||s.back>0)return null;
 const dest=b.points[s.dest],dscale=Math.min(1.15,b.unit/116);
 if(s.at<0){
  let x=b.margin+s.x*b.inner,y=b.top+s.y*b.mh;
  return {x,y:y-dscale*8}
 }
 const group=g.ships.filter(t=>t.at===s.at&&t.p===s.p&&!t.back);
 const idx=group.findIndex(t=>t.k===s.k),offset=idx-(group.length-1)/2;
 const sign=s.at===0?1:s.at===1?-1:s.p===0?-1:1;
 return {x:dest.x+sign*(dest.size*.51+22*dscale+(s.at<2?0:6))+(Math.abs(offset)>.7?sign*(-9)*dscale:0),
  y:dest.y+(offset*49+7)*dscale+(s.at<2&&s.p!==s.at?35:0)};
}
function fleet(a,b,s){
 if(s.back>0)return;
 const g=a.sim,u=a.ui,p=s.p,id=s.k,me=p===a.side,selected=me&&id===a.selected;
 const pt=unitPos(s,b,g);let {x,y}=pt;
 const old=a.snapOld?.ships.find(t=>t.p===p&&t.k===id);
 if(old&&old.at<0&&s.at<0&&s.dest===old.dest){
  const t=clamp((Date.now()-a.snapAt)/180,0,1),before=unitPos(old,b,a.snapOld);if(before){x=before.x+(x-before.x)*t;y=before.y+(y-before.y)*t}
 }
 const z=b.unit*(id%2===0?.45:.54),sx=x,sy=y+1.6*Math.sin(u.t*2.7+id+3*p);
 if(s.at<0){
  const target=b.points[s.dest];
  dashes(u,x,y,target.x,target.y,selected?'#fff7b6':me?'rgba(207,239,255,.85)':'rgba(255,164,116,.73)',selected?2.8:2.2,u.t*17,11);
  const vx=target.x-x,vy=target.y-y,l=Math.max(1,Math.hypot(vx,vy)),q=vx/l,r=vy/l;
  for(let j=0;j<5;j++){
   let f=(j/5+u.t*.68)%1;
   u.oval(x-f*q*z*.78,sy+z*.23-f*r*z*.78,3+f*12,1.7+f*3.2,'rgba(219,250,255,'+(.65*(1-f))+')')
  }
 }
 if(selected){u.glow(sx,sy,z*.94,'rgba(255,218,94,.95)');u.oval(x,y+z*.24,z*.6,z*.27,null,C.gold,4)}
 u.oval(x,sy+z*.26,z*.43,z*.12,'rgba(2,36,54,.48)','rgba(194,247,242,.74)',1.4);
 u.sprite('ships',p*3+id%2,sx,sy-z*.1,z,z,s.face===-1);
 const px=x-z*.42,py=sy-z*.35;
 u.dot(px,py,10.5,selected?'#b5781f':teams[p],selected?'#ffe398':sides[p],1.7);u.text(id+1,px,py+.7,13.5);
 u.bar(x-z*.34,sy+z*.345,z*.68,5,s.hp/100,s.hp<25?'#ff6151':sides[p]);
 if(me)u.hit('fleet'+id,x-z*.54,y-z*.65,z*1.08,z*1.17,()=>a.select(id),M.FLEET[id]+' · 选择')
}
function hud(a,b){
 const u=a.ui,g=a.sim,m=g.players[a.side],w=u.w,h=u.h,sy=33+a.top;
 const left=b.margin,right=w-b.margin-a.extra;
 u.rect(0,0,w,95+a.top,u.color(0,95+a.top,'rgba(2,17,34,.95)','rgba(4,32,54,.68)','rgba(3,33,60,0)'));
 u.roundBtn('pause',a.netPlay?'more':'pause',left+25,sy,22,()=>a.pop('pause'),a.netPlay?'菜单':'暂停');
 let panelWidth=w<1010?221:251;
 const v=left+59;
 u.shape(v,sy-23,panelWidth,46,9,'rgba(5,27,46,.9)','#6c9ba9');
 u.line(v+panelWidth/2,sy-15,v+panelWidth/2,sy+15,'#47697e');
 [m.gold,m.wood].forEach((q,i)=>{
  const xx=v+panelWidth/2*i;
  u.icon(i,xx+24,sy,37);u.text(Math.floor(q),xx+47,sy-8,19,'#fff4cd','left',true,67);
  u.text('+'+m.income[i].toFixed(1)+'/秒',xx+47,sy+11,13.3,C.mint,'left',false)
 });
 u.hit('resources',v,sy-24,panelWidth,48,()=>a.pop('build'),'金币与木材 · 建设');
 const cx=(right+left)/2+(a.extra?20:0);
 const cw=Math.min(296,(right-left)-panelWidth-310);
 u.shape(cx-cw/2,sy-28,cw,57,11,'rgba(4,25,45,.96)','#b8a576',1.25);
 const timed=g.t>=900;
 u.text(clock((timed?1080:900)-g.t),cx,sy-8,24,timed?'#ffbb83':'#fff7dd');
 u.text(timed?'加 时 赛':a.netPlay?'好友对战':'人机对战',cx,sy+14,12.8,C.soft);
 [a.side,1-a.side].forEach((p,j)=>{
  const xx=cx+(j?1:-1)*(cw/2-40);u.text(M.NAMES[p],xx,sy-9,16.5,sides[p]);
  for(let k=0;k<3;k++)u.diamond(xx+(k-1)*15,sy+12,5.1,g.ports[2+k].owner===p?sides[p]:'#24455e',g.ports[2+k].owner===p?'#fff8ce':'#55738b')
 });
 u.hit('timer',cx-cw/2,sy-28,cw,56,()=>a.pop('progress'),'倒计时与双方进度');
 const span=Math.max(139,Math.min(226,right-cx-cw/2-13));
 if(!a.netPlay){
  const sw=Math.min(80,span*.36);
  u.button('speed','×'+a.speed,right-span,sy-21,sw,43,()=>a.cycle(),{size:18,on:a.speed>1});
  u.button('progress','战况',right-span+sw+9,sy-21,span-sw-9,43,()=>a.pop('progress'),{size:17,sym:'flag'});
 }else{
  u.button('progress','战况',right-Math.min(125,span),sy-21,Math.min(125,span),43,()=>a.pop('progress'),{size:17,sym:'flag'})
 }
 const status=notice(a);
 if(status){
  let xx=w/2,yy=b.bottom+6,st=status.text,sw=Math.min(w*.65,Math.max(210,st.length*16.3+48));
  u.round(xx-sw/2,yy-15,sw,31,15,'rgba(4,28,45,.91)',status.col||'#afc6be',1);
  u.text(st,xx,yy,15.5,status.col||C.text,'center',true,sw-26)
 }
}
function notice(a){
 const g=a.sim,p=a.side,m=g.players[p],e=g.players[1-p];
 if(a.selected>=0)return {text:M.FLEET[a.selected]+'已选中 · 点岛屿派遣，再点队伍取消',col:C.gold};
 if(e.siege>0)return {text:'主港危急！夺回主港，打断敌方占领',col:'#ffac83'};
 if(e.hold>=185||e.launch>=50||(e.delivered>=500&&g.t>650&&!e.block))return {text:e.launch>=50?'对方星港即将启航！夺取三座据点断电':e.hold>=185?'对方即将获得领土胜利，夺回据点':'对方商船接近目标，封锁'+M.PORTS[e.market].name,col:'#ffbd91'};
 let latest=a.indicators[a.indicators.length-1];
 if(latest&&a.time-latest.at<2.8)return {text:latest.msg,col:latest.p===1-p?'#ffba8e':C.gold};
 if(!m.moves)return {text:'点北港派出空闲舰队，或先选下方队伍再点海岛',col:'#ffe6ad'};
 if(!m.build&&!m.b.some(Boolean))return {text:'点「建设」建造船坞，增加第三支舰队',col:C.gold};
 if(m.block)return {text:M.PORTS[m.market].name+'遭封锁 · 夺回集市或点商路改道',col:'#ffb894'};
 if(m.b[5]&&M.count(g,p)===0)return {text:'星港供能中断 · 占领任意核心据点',col:C.gold};
 if(!m.res&&m.b[3]&&m.tech<5&&Math.floor(g.t)%18<9)return {text:'新科技可研究 · 点「科研」选择下一项',col:C.aqua};
 if(m.challenges===0&&g.t>40&&g.t<70)return {text:'答题加速造船、整备或科研，战局持续进行',col:C.aqua};
 if(m.hold>0||e.hold>0)return {text:'领土计时   我方 '+clock(240-m.hold)+'   /   对方 '+clock(240-e.hold)+'   ·   保持 2 座据点'}
 if(g.supply.end-g.t<18)return {text:'物资即将抵达'+M.PORTS[g.supply.node].name+' · 控制该岛可领取',col:C.gold};
 return null
}
function toolbar(a,b){
 const u=a.ui,g=a.sim,p=a.side,m=g.players[p],w=u.w,h=u.h,fleet=M.mines(g,p);
 const y=h-a.bottom-85,ht=73,left=b.margin,right=w-left,avail=w-left*2;
 u.rect(0,y-20,w,ht+33+a.bottom,u.color(y-20,ht+22,'rgba(1,15,36,0)','rgba(3,22,41,.94)','#041a30'));
 const gap=7,card=Math.min(106,avail*.09),pos=left+4*(card+gap);
 for(let k=0;k<4;k++){
  const ship=fleet[k],x=left+k*(card+gap),id='ship'+k,on=k===a.selected;
  if(!ship){
   u.shape(x,y,card,ht,8,'rgba(5,26,42,.75)','#547993');
   u.sym('plus',x+card/2,y+24,23,'#a8c5cc');u.text('造船坞 '+(k-1),x+card/2,y+53,13.5,C.soft);
   u.hit(id,x,y,card,ht,()=>a.pop('build'),'建造船坞解锁第'+(k+1)+'队');
  }else{
   u.shape(x,y,card,ht,8,u.color(y,ht,on?'#4e7a85':'#224b62','#071d35'),on||a.hover===id?C.gold:'#6594a8',on?2.7:1.1);
   u.sprite('ships',3*p+k%2,x+card*.53,y+21,49,49,p===1);
   u.dot(x+12,y+14,9.5,teams[p],sides[p]);u.text(k+1,x+12,y+14,13);
   let line=ship.back>0?'整备 '+Math.ceil(ship.back)+'s':ship.at<0?'→ '+M.PORTS[ship.dest].name:M.PORTS[ship.at].name;
   u.text(line,x+card/2,y+51,14,on?C.gold:C.text,'center',true,card-6);
   u.bar(x+8,y+63,card-16,6,ship.hp/100,ship.hp<25?'#f77469':C.mint);
   u.hit(id,x,y,card,ht,()=>a.select(k),M.FLEET[k]+' · '+line)
  }
 }
 const wind=clamp((g.t-m.boostReady+70)/70,0,1),ready=wind===1;
 const sw=clamp((right-pos)*.138,72,112),mid=pos+sw/2;
 u.dot(mid,y+30,28,'#153c54','#acc6c9',1.6);
 u.arc(mid,y+30,29,wind,ready?C.gold:C.aqua,3);if(ready)u.icon(9,mid,y+28,47);
 if(!ready){u.dot(mid,y+30,26,'rgba(2,23,42,.67)');u.text(Math.ceil(m.boostReady-g.t),mid,y+31,21)}
 u.text(m.boostUntil>g.t?'加速中':'顺风',mid,y+67,14.5,ready?C.gold:C.soft);
 u.hit('boost',pos+1,y,sw-2,80,()=>a.cmd({kind:'boost'}),'顺风 · 恢复士气和加速');
 const start=pos+sw+7,rest=right-start,cw=(rest-3*gap)/4.37;
 const cards=[
  ['build','建设',2,m.build?Math.ceil(m.build.left)+'s':'港口设施',m.build?1-m.build.left/m.build.full:0],
  ['tech','科研',5,m.res?Math.ceil(m.res.left)+'s':m.tech+' / 5',m.res?1-m.res.left/m.res.full:0],
  ['trade','商路',4,m.block?'被封锁':m.delivered+' / 600',m.trade],
  ['challenge','答题',8,m.quizWait>0?'冷却 '+Math.ceil(m.quizWait)+'s':M.bonus(g,p).name+'奖励',0]
 ];
 cards.forEach(([id,title,img,sub,percent],i)=>{
  const x=start+(cw+gap)*i,z=i===3?right-x:cw,on=i===3&&!m.quizWait;
  u.shape(x,y,z,ht,9,u.color(y,ht,on?'#285769':'#224960',on?'#142d42':'#0a233b'),on||u.hover===id?C.gold:'#678da2',on?1.8:1.1);
  const iconSize=Math.min(53,z*.42);
  u.icon(img,x+z*.24,y+ht*.46,iconSize);
  const xx=x+z*.69;
  u.text(title,xx,y+26,18.5,on?C.gold:C.text,'center',true,z*.58);
  u.text(sub,xx,y+48,14,m.block&&i===2?'#ffad8b':C.soft,'center',false,z*.56);
  if(percent>0)u.bar(x+9,y+ht-10,z-18,6,percent,C.aqua);
  u.hit(id,x,y,z,ht,()=>i===3?a.ask():a.pop(id),title+' · '+sub)
 })
}
function battle(a){
 const g=a.sim,b=layout(a);
 if(!chart.map(a,b)){
  a.cam=null;a.map=null;water(a,b);route(a,b);
  for(const i of (g.quick?[2,4,3,0,1]:[2,4,5,6,3,0,1]))island(a,b,i);
  for(let p of [1-a.side,a.side])for(const s of g.ships)if(s.p===p)fleet(a,b,s);
 }
 if(a.overlay&&a.cam)return;
 if(g.quick)quickHud(a,b);else{hud(a,b);toolbar(a,b);}
 if(a.cam)chart.controls(a,b)
}
module.exports={battle,layout};
