'use strict';
const {C,clock,sides}=require('./paint');
const M=require('./sim');

function cost(u,x,y,g,w,d,has){
 const ink=(a,b)=>a<b?'#ff9f8b':C.text;
 u.icon(0,x+10,y,25);u.text(g,x+27,y,16,ink(has.gold,g),'left');
 u.icon(1,x+91,y,24);u.text(w,x+108,y,16,ink(has.wood,w),'left');
 if(d!=null)u.text(d+' 秒',x+205,y,15,C.soft,'right',false)
}
function stock(u,m,x,y){
 for(let i=0;i<2;i++){
  u.icon(i,x+i*101,y,32);
  u.text(Math.floor(i?m.wood:m.gold),x+i*101+21,y+1,18,C.gold,'left')
 }
}
function build(a){
 const u=a.ui,g=a.sim,p=a.side,m=g.players[p];
 const sub=m.build?M.BUILDS[m.build.i].name+'施工中，还需 '+Math.ceil(m.build.left)+' 秒。':'每次施工一项。点下方按钮开工，建成后自动生效。';
 const focus=(a.hover||a.down?.id||'').match(/^(?:build|facility)(\d)$/);
 u.exhibit='yard'+(focus?focus[1]:m.build?.i??0);
 const {x,y,w,h,top}=u.frame('港口建设',sub,912,528,()=>a.close());
 stock(u,m,x+w-265,y+38);
 const cw=(w-76)/3,ch=(h-134)/2;
 for(let i=0;i<6;i++){
  const l=x+25+i%3*(cw+13),t=top+Math.floor(i/3)*(ch+12),b=M.BUILDS[i],level=m.b[i],fee=M.price(g,p,i);
  const why=M.canBuild(g,p,i),work=m.build&&m.build.i===i,done=!fee,ready=!why;
  u.round(l,t,cw,ch,11,u.color(t,ch,'#1b405b','#0d2944'),work?C.aqua:ready?'#779fb1':'#365875',work?1.8:1);
  const im=Math.min(63,ch*.36);
  u.icon(2+i,l+im*.59,t+im*.5+5,im);
  u.text(b.name,l+im+11,t+29,20,C.text,'left');
  for(let z=0;z<b.cost.length;z++)u.diamond(l+cw-18-(b.cost.length-z-1)*16,t+29,6,z<level?C.gold:'#12283d',z<level?'#ffeba4':'#5f869c');
  u.text(b.desc[Math.min(level,b.desc.length-1)],l+cw/2,t+ch*.395,15.3,C.soft,'center',false,cw-16);
  const by=t+ch-57,id='build'+i;
  if(work){
   u.bar(l+22,t+ch*.555,cw-44,9,1-m.build.left/m.build.full,C.aqua);
   u.text('施工中   '+Math.ceil(m.build.left)+' 秒',l+cw/2,by+23,17,C.aqua);
  }else if(done){
   u.text('已满级',l+cw/2,by+11,18,C.gold);
   u.sym('check',l+cw/2,by+36,21,C.mint)
  }else{
   cost(u,l+(cw-205)/2,t+ch*.56,fee[0],fee[1],fee[2],m);
   const fn=()=>a.cmd({kind:'build',i});
   u.button(id,why||(!level?'建造':'升级至二级'),l+14,by,cw-28,45,fn,{size:17,gold:ready,muted:!ready});
   u.hit('facility'+i,l,t,cw,by-t,fn,(level?'升级':'建造')+b.name)
  }
 }
}
function tech(a){
 const u=a.ui,g=a.sim,m=g.players[a.side];
 const rate=1+(m.b[3]===2?.2:0)+(g.ports[M.keyStart(g)+1].owner===a.side?.25:0);
 const {x,y,w,h,top,bottom}=u.frame('星港科研','研究院建成后自动启动第一项。此后逐项开启研究。',810,534,()=>a.close());
 stock(u,m,x+w-259,y+37);
 const x0=x+31,d=(h-198)/5;
 for(let i=0;i<5;i++){
  const z=M.TECH[i],active=i===m.tech,done=i<m.tech,ty=top+d*i,cy=ty+d/2;
  u.round(x0,ty,w-62,d-6,7,active?'#1b4961':'#0b243a',active?C.gold:'#284963');
  u.dot(x0+24,cy-3,14,done?'#126e73':'#122e44',done?C.mint:active?C.gold:'#567787');
  if(done)u.sym('check',x0+24,cy-3,18,C.mint);else u.text(i+1,x0+24,cy-3,15,active?C.gold:C.soft);
  u.text(z.name,x0+53,cy-3,18,done?C.mint:C.text,'left');
  u.text(z.desc,x0+175,cy-3,16,C.soft,'left',false,w-548);
  if(active&&m.res){
   u.bar(x0+w-295,cy-8,134,10,1-m.res.left/m.res.full,C.aqua);
   u.text(Math.ceil(m.res.left/rate)+' 秒',x0+w-87,cy-3,16,C.aqua,'right')
  }else if(done)u.text('已完成',x0+w-87,cy-3,16,C.mint,'right');
  else if(i===0)u.text('自动研究   ·   80 秒',x0+w-86,cy-3,16,C.soft,'right');
  else cost(u,x0+w-295,cy-3,z.gold,z.wood,z.time,m);
 }
 const study=m.b[3]>0,z=M.TECH[m.tech];
 let label='建造研究院',fn=()=>a.pop('build'),muted=false;
 let hint='抢占星盘岛可让研究提速 25%。';
 if(study&&z){
  label=m.res?'研究中 · 返回战局':'研究「'+z.name+'」';
  fn=m.res?()=>a.close():()=>a.cmd({kind:'research'});
  hint='当前研究速度 ×'+Number(rate.toFixed(2))+'  ·  答对短题最多节省 6 秒。';
  muted=!m.res&&!!M.canStudy(g,a.side);
 }else if(study){
  hint='星港建成后控制任一核心岛，累计供能 90 秒获胜。';
  label=m.b[5]?'供能 '+Math.floor(m.launch)+' / 90 秒':'前往建设星港';
  if(m.b[5])fn=()=>a.close()
 }
 u.text(hint,x0,bottom-29,16,C.soft,'left',false,w-352);
 u.button('research',label,x+w-290,bottom-57,260,53,fn,{gold:!muted,muted,size:18})
}
function trade(a){
 const u=a.ui,g=a.sim,p=a.side,m=g.players[p],market=m.b[2];
 const {x,y,w,h,top,cx,bottom}=u.frame('海上商路','商船往返自动交货，每趟送达 100 单位货物，并赚取 85 金币。',790,503,()=>a.close());
 u.text('交货进度   '+m.delivered+' / 600',x+w-85,y+37,18,C.gold,'right');
 const count=g.players.length,bw=(w-62-15*(count-1))/count;
 for(let i=0;i<count;i++){
  const id=M.keyStart(g)+3+i,tx=x+31+i*(bw+15),xx=tx+bw/2;
  const n=g.ports[id],open=!M.blocked(g,p,id),on=id===m.market;
  u.round(tx,top,bw,201,11,on?'#1b455f':'#0b243a',on?C.gold:'#487287',on?1.5:1);
  const narrow=count===3,offset=narrow?92:126,z=narrow?82:115,iconX=tx+(narrow?46:62);
  if(!u.model('isle'+(5+i%2),iconX,top+64,z))u.sprite('isles',5,iconX,top+64,z,z);
  u.text(M.nodes(g)[id].name,tx+offset,top+42,23,C.text,'left');
  u.text(n.owner<0?'中立 · 通航':open?'我方控制 · 通航':M.NAMES[n.owner]+'封锁',tx+offset,top+78,16,open?C.mint:C.orange,'left',true,bw-offset-6);
  u.button('route'+id,on?(market?'当前航线':'默认航线'):'改道至'+M.nodes(g)[id].name,xx-bw/2+17,top+129,bw-34,51,()=>{
   if(on&&market){a.close();return}
   if(!market){a.toast('建造商会后即可改道');return}
   a.cmd({kind:'route',to:id})
  },{on:on,muted:!market,size:18})
 }
 const blocked=M.blocked(g,p,m.market);
 const last=m.delivered===500&&g.t<720&&m.trade>=.989;
 const msg=!market?'建造商会后，商船自动出发':blocked?'航线受阻，派队夺回集市或改道':last?'末批将于开局 12 分钟后交货':'本批预计 '+Math.ceil((1-m.trade)*(market===2?83:105))+' 秒后抵达';
 u.text(msg,x+32,top+232,17,blocked?C.orange:C.text,'left');
 u.text(Math.floor(m.trade*100)+'%',x+w-32,top+232,17,C.gold,'right');
 u.bar(x+32,top+252,w-64,12,m.trade,blocked?C.orange:C.gold);
 u.para('改道损失本趟 15% 的进度。末批最快在第 12 分钟交货，累计 600 单位即可获胜。',x+33,bottom-57,w-332,15.5,C.soft,23);
 u.button('marketBuild',!market?'建造商会':market===1?'升级商会':'返回战局',x+w-269,bottom-62,237,55,()=>market===2?a.close():a.pop('build'),{gold:true,size:19,icon:4})
}
function progress(a){
 const u=a.ui,g=a.sim,p=a.side;
 const {x,y,w,h,top,bottom}=u.frame('战况与胜利条件','满足任一条件立即获胜。15 分钟未决出胜负，加时 3 分钟。',890,539,()=>a.close());
 u.text('已过  '+clock(Math.floor(g.t)),x+w-83,y+36,17,C.aqua,'right');
 const order=[p,...g.players.map((_,j)=>j).filter(j=>j!==p)];
 const rec=order.map(i=>M.measures(g,i)),me=g.players[p];
 const detail=[
  '10 分钟后，单独驻守敌港 30 秒',
  '8 分钟后，控制至少两座核心岛累计 4 分钟',
  '商船累计交货 600 单位，末批 12 分钟后送达',
  '研究 5 项科技，建星港并控一座核心岛供能 90 秒'
 ];
 const vals=['当前 '+Math.floor(me.siege)+'s',Math.floor(me.hold)+' / 240s',me.delivered+' / 600',me.tech+' 项 · '+Math.floor(me.launch)+'s'];
 const l=x+27,r=x+w-30,d=(h-215)/4;
 order.forEach((i,j)=>{
  const offset=(order.length-1-j)*(order.length===3?108:157);
  u.text((i===p?'我方':M.NAMES[i])+' '+(g.players[i].out?'已撤':M.score(g,i).toFixed(1)),r-offset,top+9,16,sides[i],'right',true,103)
 });
 for(let i=0;i<4;i++){
  const cy=top+29+(i+.5)*d;
  u.round(l,cy-d/2,w-56,d-6,8,'#0b253f');
  u.text(M.ROUTES[i],l+16,cy-3,19,C.gold,'left');
  u.text(detail[i],l+86,cy-13,16.4,C.text,'left',false,w-476);
  u.text(vals[i],l+86,cy+11,15,C.soft,'left');
  for(let j=0;j<order.length;j++){
   let v=rec[j][i],yy=cy-3+(j-(order.length-1)/2)*17;
   u.bar(r-281,yy-4,208,9,v/100,sides[order[j]]);
   u.text(v.toFixed(1)+'%',r-12,yy,14,sides[order[j]],'right')
  }
 }
 u.text('加时结束后，各方按四项进度从高到低加权 40%、30%、20%、10%。同分为平局。',l+4,bottom-33,15,C.soft,'left',false,w-65);
 u.text('主港评分取最长连续驻守时间。答题本身不加评分。',l+4,bottom-8,15,C.soft,'left',false);
}
module.exports={build,tech,trade,progress};
