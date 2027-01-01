'use strict';
const {C,clock,sides,numfont}=require('./paint');
const M=require('./sim'),B=require('./bank');
const {harbor}=require('./lens');
const {version}=require('../package.json');
function background(a,shade=true){
 const u=a.ui,w=u.w,h=u.h,c=u.c,t=u.t;
 const live=harbor(a);
 if(!live)u.cover('hero',0,0,w,h,.45,.56);
 u.rect(0,0,w,h,u.hcolor(0,w*.665,'rgba(2,19,45,.87)','rgba(4,27,54,.70)','rgba(6,26,55,0)'));
 u.rect(0,0,w,h,u.color(0,h,'rgba(0,20,49,.12)','rgba(0,20,49,0)','rgba(0,16,38,.43)'));
 if(shade){u.rect(0,0,w,h,u.live?'rgba(2,18,36,.44)':'rgba(2,18,36,.62)');return}
 // Sun glints breathe independently of simulation time.
 for(let i=1;i<50;i++){
  let k=(.5+.5*Math.sin(t*(1+i%5*.27)+i*19.31))**6;
  const x=(.47+(i*13.591%1)*.52)*w,y=(.69+(i*13.179%1)*.29)*h;
  if(k<.11)continue;c.save();c.globalAlpha=.66*k;u.line(x-k*6,y,x+k*6,y,'#ffefd0',1.4);u.line(x,y-4*k,x,y+4*k,'#fff6cd');c.restore()
 }
}
function flourish(u,x,y,w){
 u.rect(x-w*.5,y,w*.5-17,1,u.hcolor(x-w*.5,w*.5,'rgba(247,202,102,0)',C.gold));
 u.rect(x+17,y,w*.5-17,1,u.hcolor(x,w*.5,C.gold,'rgba(247,202,102,0)'));
 u.diamond(x-19,y,3,C.gold);u.diamond(x+19,y,3,C.gold);u.crest(x,y,13)
}
function topActions(a){
 const u=a.ui,sy=a.top+43,x=u.w-45-a.safe-a.extra;
 u.roundBtn('help','help',x,sy,27,()=>a.pop('help'),'玩法指南');
 u.roundBtn('sound',a.pref.sound?'audio':'quiet',x-68,sy,27,()=>a.toggleSound(),'音乐与音效');
}
function sunlight(a){
 const u=a.ui,v=a.lens,n=a.lightMode||0,right=u.w-a.safe-a.extra-154;
 const y=a.top+43,x=right-134;
 const label=['日夜流转','晴昼','落日','星夜'][n];
 u.round(x,y-26,134,52,26,'rgba(6,28,50,.85)','#debe83',1.22);
 const j=x+26;
 if(a.light?.night>.6){
  u.dot(j,y,11,'#fff1c3');u.dot(j+4,y-4,9,'#16354e');u.diamond(j+6,y-6,3,C.gold)
 }else{
  for(let i=0;i<8;i++){
   const t=u.t*.46+Math.PI*i/4,c=Math.cos(t),s=Math.sin(t);
   u.line(j+c*10,y+s*10,j+c*14,y+s*14,'#ffd77a',2)
  }
  u.dot(j,y,7,u.color(y-9,18,'#fffabc','#fda345'))
 }
 u.text(label,x+84,y,17.4,'#ffebc2');
 u.hit('daylight',x,y-30,134,60,()=>{a.lightMode=(n+1)%4},'切换日夜 · '+label);
 const turned=Math.abs(v.orbit||0)>.02||Math.abs(v.elevation||0)>.02;
 const r=u.w-a.safe-21,b=u.h-a.bottom-31;
 u.round(r-188,b-21,188,42,21,'rgba(3,24,43,.68)','#bad7d5');
 u.crest(r-162,b,14);
 u.text(turned?'点此复位视角':'拖动海面看船',r-83,b,17,C.text);
 u.hit('homeCamera',r-188,b-29,188,58,()=>{
  if(turned){v.orbit=0;v.elevation=0}
  else{v.orbit=-.84;v.elevation=.157}
 },turned?'复位首页视角':'切换航行视角')
}
function homeGoal(a){
 const saved=a.learn.saved?.sim;
 if(saved){
  const end=saved.quick?M.QUICK_TIME:saved.t<M.NORMAL?M.NORMAL:M.END;
  return (saved.quick?'快局':'经典局')+'剩余 '+clock(end-saved.t)+(saved.quick?'    ·    已累计 '+saved.players[0].hold+' 秒':'')
 }
 return a.pref.quick?'3 分钟争岛   ·   占 2 岛累计 '+M.QUICK_GOAL+' 秒获胜':'经典海战    ·    15 分钟，4 种胜法'
}
function home(a){
 background(a,false);const u=a.ui,w=u.w,h=u.h,c=u.c,t=u.t;
 const cy=a.top+(h-a.top-a.bottom)*.47,scale=Math.min((h-a.top-a.bottom)/609,(w-2*a.safe)/1082,1.09);
 const titleW=425*scale,btnW=366*scale,bh=76*scale,cx=Math.max(w*.259,titleW/2+a.safe+26);
 u.glow(cx,cy-66*scale,titleW*.77,'rgba(0,19,43,.48)');
 flourish(u,cx,cy-228*scale,titleW*.77);
 if(u.img.title)u.picture('title',cx,cy-148*scale,titleW);
 else u.text('北港纪元',cx,cy-148*scale,82*scale,C.gold);
 if(u.live)for(const [j,dx,dy] of [[0,-.397,-.085],[1,-.041,.066],[2,.196,-.099],[3,.448,.066]]){
  const shine=Math.pow(Math.max(0,Math.cos(t*1.38-j*1.16)),14);
  if(shine<.05)continue;
  const sx=cx+dx*titleW,sy=cy-148*scale+dy*titleW;
  c.save();c.translate(sx,sy);c.rotate(.38*t);c.globalAlpha=shine;
  u.glow(0,0,24*scale,'rgba(254,223,133,.87)');
  u.path([0,-13,2,-2,10,0,2,2,0,13,-2,2,-10,0,-2,-2],'#ffffef');
  c.restore()
 }
 c.save();c.shadowColor='#031933';c.shadowBlur=5;c.shadowOffsetY=2;
 u.text('N O R T H P O R T',cx,cy-77*scale,20*scale,'#ffe5ad','center',true,0,numfont);
 u.text(homeGoal(a),cx,cy-40*scale,19*scale,'#edf9ff','center',true,titleW);
 c.restore();
 const x=cx-btnW/2,y=cy;
 u.button('ai',a.learn.saved?'继续游戏':a.pref.quick?'快速开局':'经典开局',x,y,btnW,bh,()=>a.play(),{gold:true,size:27*scale,arrow:true,centered:true});
 u.sprite('ships',1,x+bh*.63,y+bh*.45,bh*.88,bh*.88);
 const preview=a.kit.preview;
 const second=y+bh+16*scale;
 u.button('friends',a.learn.session?'返回好友房间':'好友约战  ·  2–3 人',x,second,btnW,63*scale,()=>a.prepare('friends'),{size:22.5*scale,icon:10,iconScale:.76,arrow:true,centered:true,edge:'#96bacb'});
 const jy=second+81*scale;
 const mini=(id,title,xx,icon,fn)=>{
  const span=(btnW-12*scale)/2;
  u.round(xx,jy,span,54*scale,27*scale,a.hover===id||u.down===id?'rgba(16,69,94,.96)':'rgba(4,26,46,.84)','rgba(190,221,232,.74)');
  u.icon(icon,xx+31*scale,jy+27*scale,41*scale);
  u.text(title,xx+span*.605,jy+27*scale,19*scale,C.text);
  u.hit(id,xx,jy-5*scale,span,64*scale,fn,title);
 };
 mini('settings','选科设置',x,11,()=>a.config());
 mini('journal','学习日志',cx+6*scale,8,()=>{a.view='journal';a.page=0});
 topActions(a);
 if(preview){
  const right=w-a.safe-a.extra-154-(u.live?151:0);
  u.button('shareDemo','分享试玩',right-124,a.top+20,124,46,()=>a.pop('shareDemo'),{size:16,sym:'copy'})
 }
 if(u.live)sunlight(a);
 const mode=a.renderer&&!a.renderer.lost&&!a.disable3d?'3D':'轻量海图';
 u.text('Edexcel IAL    /    '+mode+'    /    v'+version,25+a.safe,h-a.bottom-26,14,'#c1dbdf','left',true);
}
function pane(a,w0,h0,stage=''){
 const u=a.ui,w=Math.min(u.w-62-2*a.safe,w0),h=Math.min(u.h-42-a.bottom-a.top,h0);
 const gap=u.w-w-2*a.safe,side=u.live&&stage&&gap>=213;
 const x=(u.w-w+(side?Math.min(392,gap-59):0))/2,y=(u.h-h+a.top-a.bottom)/2;
 if(side){
  const px=(x+a.safe)/2,size=Math.min((x-a.safe)*.804,h*.651);
  u.exhibitAt(stage,px,y+h*.48,size);
  if(a.view==='result'&&a.sim.end.w===a.side)celebrate(u,px,y+h*.48,size);
 }
 u.panel(x,y,w,h);return {x,y,w,h,mid:x+w/2,end:x+w,bottom:y+h,side};
}
function celebrate(u,x,y,r){
 for(let j=0;j<29;j++){
  const k=(j*.359+u.t*(.29+(j%5)*.023))%1;
  const px=x+(.32+.471*k)*r*Math.sin(j*2.4+1.1*k);
  const py=y+(k*1.39-.784)*r;
  const c=u.c;c.save();c.translate(px,py);c.rotate(u.t*4.92+j);c.globalAlpha=Math.sin(k*Math.PI);
  u.rect(-2.4,-5.1,4.8,10.2,[C.gold,C.orange,C.aqua][j%3]);c.restore()
 }
}
function unitPanel(a,x,y,w,h,review=false){
 const u=a.ui,chosen=a.pref.units,active=a.subject??B.UNITS[chosen[0]].subject;
 const tabs=Math.round(w*.266),rh=h/6,l=x+tabs+14,span=w-tabs-14;
 B.subjects.forEach((list,i)=>{
  const top=y+i*rh,on=active===i,count=list.filter(unit=>chosen.includes(unit.id)).length;
  const c=on?C.gold:count?C.aqua:C.soft;
  u.round(x,top+2,tabs,rh-6,9,on?'#205979':'#0a253e',on?C.gold:'#2a5067',on?1.7:1);
  if(!u.model('subject'+i,x+24,top+rh/2,Math.min(37,rh-12)))u.text(['∑','λ','C','£','%','B'][i],x+24,top+rh/2,20,c);
  u.text(B.SUB[i][0],x+46,top+rh/2,18,on?C.gold:C.text,'left');
  u.text(count+'/'+list.length,x+tabs-10,top+rh/2,14.5,c,'right');
  u.hit('subject'+i,x,top,tabs,rh,()=>{a.subject=i},B.SUB[i][0]+' · 已选 '+count);
 });
 const list=B.subjects[active],top=y+58;
 if(review){
  u.text(B.SUB[active][0]+'  ·  已练 / 总题数',l,y+24,17,C.aqua,'left');
  u.text('点击单元练习',x+w,y+24,15,C.soft,'right')
 }else{
  const qw=(span-16)/3;
  for(const [i,key] of ['scope','AS','A2'].entries()){
   const subset=list.filter(q=>i===0||q.stage===key);
   u.button(key,['只选'+B.SUB[active][0],'只选 AS','只选 A2'][i],l+(qw+8)*i,y,qw,42,()=>a.toggleUnit(key),{size:16,on:subset.length===chosen.length&&subset.every(q=>chosen.includes(q.id))});
  }
 }
 const cols=list.length>6?3:2,rows=Math.max(2,Math.ceil(list.length/cols));
 const cw=(span+8)/cols,ch=Math.min(112,(h-54)/rows);
 list.forEach((unit,i)=>{
  const {id,stage,code,long}=unit,xx=l+i%cols*cw,yy=top+Math.floor(i/cols)*ch;
  const bw=cw-8,bh=ch-10,on=chosen.includes(id),label=code+' · '+stage;
  const key=(review?'reviewUnit':'unit')+id;
  const earned=a.learn.summary.byUnit[id].ids.size,total=unit.normal.length+unit.advanced.length;
  u.round(xx,yy,bw,bh,9,on?'#18485e':'#09233b',u.hover===key?C.gold:on?C.aqua:'#45647b',1.3);
  u.text((on&&!review?'✓ ':'')+label,xx+bw/2,yy+bh*.32,18,on?C.mint:C.text,'center',true,bw-12);
  u.text(review?earned+' / '+total:long,xx+bw/2,yy+bh*.68,15.5,C.soft,'center',false,bw-12);
  if(review)u.bar(xx+12,yy+bh-12,bw-24,5,earned/total,C.aqua);
  u.hit(key,xx,yy,bw,bh,()=>{
   if(!review){a.toggleUnit(id);return}
   a.drill(false,null,'',[id])
  },(review?'练习':on?'已选':'选择')+unit.name+' '+label+' '+long)
 });
}
function prepare(a){
 background(a);
 const u=a.ui,{x,y,w,h,end,bottom}=pane(a,1030,549),side=w*.409,lw=w-side-59;
 const mood=a.mode==='ai',join=a.mode==='join',inRoom=a.mode==='room';
 u.text('选择学科与单元',x+28,y+38,25,C.gold,'left');
 u.text('左侧切换学科。全选时点一个单元即可单练，再点可多选。',x+28,y+75,15.3,C.soft,'left',false,lw);
 u.button('all','全选',x+lw-53,y+17,78,40,()=>a.toggleUnit('all'),{size:16,on:a.pref.units.length===B.ALL.length});
 unitPanel(a,x+25,y+96,lw,h-168);
 const n=a.pref.units.length;
 u.text('已选 '+n+' 个单元',x+29,bottom-38,17,C.aqua,'left');
 u.text(a.pref.units.reduce((count,id)=>count+B.UNITS[id].normal.length+B.UNITS[id].advanced.length,0)+' 道练习题',x+lw+21,bottom-38,15,C.soft,'right');
 const left=end-side,mid=left+side/2-10,bw=side-56,bx=mid-bw/2;
 u.line(left-6,y+24,left-6,bottom-24,'#466980');
 u.roundBtn('close','x',end-35,y+35,19,()=>a.leaveSettings(),inRoom?'返回房间':'返回主菜单');
 const id=a.subject??B.UNITS[a.pref.units[0]].subject;
 const size=Math.min(161,h-362),yy=y+size+36;
 const mixed=n===B.ALL.length&&a.subject==null;
 const mini=mixed?(mood?'isle0':'airship'):'subject'+id;
 if(!u.exhibitAt(mini,mid,y+size*.5+21,size))u.sprite('isles',mood?0:4,mid,y+size*.5+12,size*.83);
 const mode=mood?'人机对战':inRoom?'我的答题范围':join?'接受好友邀请':a.roomSize===3?'好友约战 · 三人':'好友约战 · 双人';
 const specific=a.pref.units.every(v=>B.UNITS[v].subject===id);
 u.text(mode+(u.live&&!mixed&&specific?'  ·  '+B.SUB[id][0]:''),mid,yy+12,22,C.text,'center',true,bw);
 if(!mood)u.text(inRoom?'房间号  '+a.room:join?'房间号  '+a.pin:'每个人可以选择不同科目',mid,yy+47,16,C.soft);
 if(mood){
  const dy=bottom-214;
  for(let i=0;i<2;i++)u.button(i?'classic':'quick',i?'经典 15 分':'快局 3 分',bx+i*(bw+9)/2,dy-88,(bw-9)/2,52,()=>{a.pref.quick=!i;a.learn.profile()},{on:a.pref.quick===!i,size:17});
  u.text('对手难度',bx,dy,16,C.soft,'left');
  for(let i=0;i<3;i++){let d=a.pref.difficulty===i;u.button('level'+i,['轻松','标准','挑战'][i],bx+i*(bw+8)/3,dy+19,(bw-16)/3,48,()=>{a.pref.difficulty=i;a.learn.profile()},{on:d,size:17})}
  u.text(a.pref.quick?'占 2 岛，累计 '+M.QUICK_GOAL+' 秒获胜':'可调速度   ·   4 种胜利方式',mid,bottom-116,16,C.soft);
  u.button('start',a.learn.saved?'新开一局':'开始游戏',bx,bottom-89,bw,62,()=>a.begin(),{gold:true,sym:'play',size:22})
 }else if(inRoom){
  u.text('仅更改自己的题目',mid,bottom-141,18,C.soft);
  u.button('roomBack','返回房间',bx,bottom-90,bw,62,()=>a.leaveSettings(),{gold:true,sym:'check',size:21})
 }else if(join){
  u.para(a.kit.peer?'同一 Wi-Fi 或不同网络都能玩。房主接收本局操作和答题选择，直连会交换网络地址。':'选好科目后加入房间，所有人准备就能开局。',bx,bottom-191,bw,17,C.soft,26);
  u.button('joinRoom','进入房间',bx,bottom-90,bw,62,()=>a.begin(),{gold:true,sym:'crew',size:21})
 }else{
  u.button('host','创建房间',bx,bottom-181,bw,62,()=>a.begin(),{gold:true,sym:'plus',size:21});
  u.button('join','输入房间号',bx,bottom-102,bw,60,()=>{a.view='join';a.pin=''}, {size:20});
 }
}
function join(a){
 background(a);const u=a.ui,{x,y,w,h,mid,bottom}=pane(a,535,558,'airship');
 u.text((a.kit.classroom||a.kit.peer)?'输入或粘贴六位房间号':'输入六位房间号',mid,y+41,25,C.gold);u.roundBtn('back','back',x+37,y+40,20,()=>{a.view='prepare';a.pin=''},'返回');
 for(let i=0;i<6;i++){
  let cx=mid+(i-2.5)*62;
  u.round(cx-26,y+76,52,57,6,'#071c31',a.pin.length===i?C.gold:'#4a798e',1.3);
  u.text(a.pin[i]||'·',cx,y+104,30,a.pin[i]?C.text:'#587384')
 }
 const gh=h-251;
 for(let j=0;j<12;j++){
  let xx=x+49+j%3*148,yy=y+151+Math.floor(j/3)*gh/4;
  let k=[1,2,3,4,5,6,7,8,9,'清空',0,'退格'][j];
  u.button(typeof k==='number'?'digit'+k:j===9?'eraseAll':'erase',String(k),xx,yy,140,gh/4-8,()=>{
   if(j===11)a.pin=a.pin.slice(0,-1);else if(j===9)a.pin='';else if(a.pin.length<6)a.pin+=k;
  },{size:typeof k==='number'?24:18})
 }
 u.button('joinRoom','加入房间',x+49,bottom-81,w-98,56,()=>{if(a.pin.length===6){a.mode='join';a.begin()}else a.toast('请输入六位房间号')},{gold:a.pin.length===6,muted:a.pin.length!==6,size:21});
}
function room(a){
 background(a);const u=a.ui,{x,y,w,h,mid,end,bottom}=pane(a,840,520,'isle2');
 const online=a.wait.seats,ready=a.wait.ready,me=a.side;
 const count=online.length,connected=online.filter(Boolean).length;
 u.text((a.wait.quick?'快局':'经典局')+'  ·  '+connected+' / '+count+' 人',x+32,y+39,23,C.gold,'left');
 u.roundBtn('close','x',end-37,y+37,20,()=>a.home(),'离开房间');
 u.text('房间号  '+a.room,mid,y+40,24,C.text);
 u.button('roomSubjects','选科 · '+a.pref.units.length+' 单元',end-241,y+16,163,46,()=>{
  if(ready[me]){a.toast('请先取消准备，再更换学科');return}
  a.mode='room';a.view='prepare'
 },{size:16,muted:ready[me]});
 u.rule(x+22,y+75,w-44,'#dcb075');
 const l=x+31,r=x+w*.60,s=w*.55;
 const slot=count===3?83:108;
 for(let i=0;i<count;i++){
  const cy=y+91+(i+.5)*slot,empty=!online[i],reserved=a.wait.reserved?.[i];
  u.round(l,cy-slot/2+4,s,slot-8,11,me===i?'#184563':'#0b253c',me===i?sides[i]:'#3c6277',me===i?2:1);
  if(empty)u.crest(l+45,cy,19,sides[i]);
  else u.sprite('ships',1+i*3,l+45,cy-3,slot*.8,slot*.8,i===1);
  u.text(M.NAMES[i]+'港'+(me===i?'  ·  我':''),l+95,cy-11,21,sides[i],'left');
  const signal=me===i&&a.kit.classroom&&a.net.lag!=null?'  ·  '+a.net.lag+' ms':'';
  u.text((i===0?'房主':empty?reserved?'保留席位':'等待好友加入':'已入房')+signal,l+95,cy+16,15,C.soft,'left',false);
  u.text(empty?reserved?'重连中':'空席':ready[i]?'已准备':'未准备',l+s-20,cy,17,ready[i]?C.mint:empty?C.soft:C.gold,'right');
 }
 const trio=count===3;
 const rule=a.wait.quick?(trio?'每岛每秒 1 分，先到 180 分获胜':'占 2 岛，累计 100 秒获胜'):'主港、领土、贸易、科技 · 4 种胜法';
 u.text(rule,l,y+360,16.6,C.text,'left',true,s);
 u.text(a.kit.peer&&me===0?'你是房主，开局后请保持页面打开':'全部准备后开局 · 答题时战局继续',l,y+389,15.4,C.soft,'left',false,s);
 const q=a.shareData,rx=(r+end)/2;
 if(a.kit.classroom&&connected===count){
  u.glow(rx,y+194,108,'rgba(80,188,176,.35)');
  u.sprite('ships',1,rx,y+194,176,176);
  u.text('全员到齐',rx,y+297,22,C.mint);
  u.text(ready.filter(Boolean).length+' / '+count+' 已准备',rx,y+330,17,C.soft);
  u.text(ready[me]?'等待队友准备':'点下方按钮准备出航',rx,y+370,16,C.gold)
 }else if(q){
  if(q.lan){
   u.round(rx-98,y+98,196,196,7,'#eff7fa');u.c.drawImage(q.img,rx-94,y+102,188,188);
   if((a.kit.classroom||a.kit.peer)&&a.kit.enlarge&&connected<count)
    u.hit('zoomInvite',rx-100,y+96,200,204,()=>a.kit.enlarge(a.room,q),'放大邀请码')
  }
  else{
   u.glow(rx,y+199,132,'rgba(72,156,177,.43)');
   u.sprite('ships',1,rx-59,y+190,142,142);
   u.sprite('ships',4,rx+57,y+215,136,136,true)
  }
  u.text(q.peer?(q.local?'同浏览器约战':q.lan?'扫码加入房间':'发送房间号邀请'):q.lan?'同一局域网扫码加入':'本机多窗口体验',rx,y+314,17,C.gold);
  u.text(q.peer?(q.local?a.kit.mini?'请点下方重试公网配对':'配对服务未连通 · 可开新窗口':'也可输入上方六位房间码'):q.lan?(connected<count&&a.kit.classroom?'点击二维码放大':'请连接同一个 Wi-Fi'):'手机请用局域网联机入口',rx,y+340,14.5,C.soft);
  if(connected<count&&a.kit.mini&&q.lan)u.button('copyCode','复制房间号',rx-108,y+366,216,43,()=>a.kit.copy(a.room,ok=>a.toast(ok?'房间号已复制':'请直接告诉好友六位房间号')),{size:16});
  else if(connected<count&&!a.kit.mini)u.button('newTab','新窗口加入',rx-108,y+366,216,43,()=>a.kit.newtab(a.room),{size:16})
 }else{
  u.icon(10,rx,y+197,153);u.text('分享邀请，或发送房间号',rx,y+317,17,C.gold);
 }
 const by=bottom-81;
 u.button('ready',ready[me]?'取消准备':'我已准备',l,by,s,57,()=>a.net.send({type:'ready',units:a.pref.units,ready:!ready[me]}),{gold:!ready[me],sym:'check',size:20});
 u.button('invite',a.kit.wx?'分享给好友':q?.local?me===0?'重试公网配对':'复制本机链接':'复制邀请链接',r+11,by,end-r-38,57,()=>{
  if(q?.local&&me===0){a.kit.retryPair?.();a.toast('重新连接配对服务…');return}
  if(a.kit.share)a.kit.share(a.room);else a.kit.copy(q?.link||a.kit.link(a.room),ok=>a.toast(ok?'邀请链接已复制':'复制失败，请发房间号'));
 },{sym:a.kit.wx?'crew':'copy',size:18})
}
function journal(a){
 background(a);const u=a.ui,{x,y,w,h,mid,end,bottom}=pane(a,983,548),s=a.learn.summary;
 const l=x+31,rx=x+w*.63,rw=end-rx-28,lw=rx-l-32;
 u.text('学习日志',l,y+39,26,C.gold,'left');u.text(a.learn.synced,end-75,y+37,16,C.aqua,'right');
 u.roundBtn('close','x',end-35,y+36,20,()=>a.home(),'返回主菜单');
 u.rule(x+25,y+70,w-50,'#cbad71');
 const vals=[['已练题目',s.seen],['答题正确率',s.total?Math.round(s.good/s.total*100)+'%':'—'],['待复习',s.missed.length],['完成对局',a.pref.played]];
 vals.forEach(([t,n],i)=>{const xx=l+lw*(i+.5)/4;u.text(n,xx,y+111,28,i===2?C.gold:C.text);u.text(t,xx,y+141,15,C.soft)});
 unitPanel(a,l,y+171,lw,h-195,true);
 u.line(rx-15,y+92,rx-15,bottom-27,'#416078');
 const cx=rx+rw/2;if(!u.exhibitAt('book',cx,y+146,135))u.icon(8,cx,y+137,109);
 u.text('点左侧单元可随时练习',cx,y+231,16,C.soft);
 u.text('范围 · 已选 '+a.pref.units.length+' 个单元',cx,y+259,15,C.soft);
 u.button('practice','短题练习',rx+10,bottom-262,rw-20,54,()=>a.drill(false),{size:19,gold:true});
 u.button('advanced',a.pref.units.some(id=>B.UNITS[id].advanced.length)?'进阶练习':'混合复习',rx+10,bottom-198,rw-20,54,()=>a.drill(true),{size:19});
 u.button('mistakes','错题本  '+s.missed.length,rx+10,bottom-134,rw-20,54,()=>{a.page=0;a.pop('mistakes')},{size:18});
 u.text('清除学习记录',cx,bottom-40,15,C.soft);u.hit('clear',rx+15,bottom-66,rw-30,46,()=>a.pop('reset'),'清除学习记录')
}
function quickResult(a){
 background(a);
 const u=a.ui,g=a.sim,p=a.side,e=g.end,me=g.players[p],opp=g.players[1-p],win=e.w===p;
 const {x,y,w,h,end,mid,bottom}=pane(a,684,488,win?'cup':e.w<0?'compass':'ship'+(p*3+1));
 u.roundBtn('close','x',end-35,y+36,20,()=>a.home(),'回到主菜单');
 if(!u.model(win?'cup':'compass',mid,y+49,79))u.crest(mid,y+49,29);
 u.text(e.w===-1?'平分秋色':win?'夺岛成功！':'再战一局吧',mid,y+108,33,win?C.gold:C.text);
 const reason=e.reason==='对方撤离'?(win?'对方撤离':'主动撤离'):e.reason;
 u.text(reason+'    ·    '+clock(Math.floor(e.at)),mid,y+151,17,C.soft);
 const fmt=v=>Math.floor(v)===v?v:v.toFixed(1);
 for(let j=0;j<2;j++){
  const i=j?1-p:p,pt=g.players[i].hold,cy=y+205+j*51;
  u.text(j?'对方':'我方',x+57,cy,18,sides[i],'left');
  u.bar(x+126,cy-9,w-300,19,pt/100,sides[i]);
  u.text(fmt(pt)+' 秒',end-61,cy,21,C.text,'right');
 }
 u.rule(x+34,y+297,w-68,'#9e946c');
 u.text('夺岛 '+me.captures+' 次     ·     答对 '+me.correct+' / '+a.answers.filter(r=>r.pick>=0).length+' 题',mid,y+331,18,C.text);
 const missed=a.answers.find(r=>!r.ok&&r.pick>=0);
 u.text(missed?'推荐复习   '+B.UNITS[B.unitOf(missed.id)].name+' · '+B.get(missed.id).topic:win?'下一局可以点「选科设置」换一门学科。':'小提示   把两队派往同一座岛，可以更快夺回它。',mid,y+365,16,C.soft);
 const bw=(w-84)/3;
 u.button('again',a.netPlay?'再约一局':'再来一局',x+30,bottom-88,bw,56,()=>{const net=a.netPlay;a.home();if(net)a.prepare('friends');else a.startAI()},{gold:true,size:20});
 u.button('roundLog','本局题目',x+42+bw,bottom-88,bw,56,()=>a.pop('roundLog'),{size:18});
 u.button('advanced',a.pref.units.some(id=>B.UNITS[id].advanced.length)?'进阶练习':'混合复习',x+54+2*bw,bottom-88,bw,56,()=>a.drill(true),{icon:8,size:18})
}
function trioResult(a){
 background(a);
 const u=a.ui,g=a.sim,e=g.end,p=a.side,win=e.w===p;
 const {x,y,w,mid,end,bottom}=pane(a,747,505,win?'cup':'ship'+(3*p+1));
 const winners=e.leaders||[e.w],leaders=winners.map(i=>M.NAMES[i]).join('、');
 const title=win?'海域胜利':winners.length>1?leaders+'并列第一':M.NAMES[e.w]+'港获胜';
 u.roundBtn('close','x',end-37,y+36,20,()=>a.home(),'回到主菜单');
 u.text(title,mid,y+48,30,win?C.gold:C.text,'center',true,w-105);
 u.text(e.reason+'   ·   '+clock(e.at)+'   ·   三人'+(g.quick?'混战':'经典局'),mid,y+88,16.5,C.soft);
 const ranks=[0,1,2].sort((a,b)=>Number(!!g.players[a].out)-Number(!!g.players[b].out)||
  Number(winners.includes(b))-Number(winners.includes(a))||e.score[b]-e.score[a]);
 for(const [j,i] of ranks.entries()){
  const m=g.players[i],cy=y+151+69*j,col=sides[i],won=winners.includes(i);
  u.round(x+31,cy-30,w-62,60,10,won?'#203f4c':'#0a253b',won?C.gold:'#36556b');
  u.text(m.out?'撤离':won?(winners.length>1?'并列':'胜出'):'完赛',x+75,cy,17,won?C.gold:C.soft);
  u.text(M.NAMES[i]+(i===p?' · 我':''),x+129,cy,19,col,'left');
  u.bar(x+226,cy-5,w-427,11,e.score[i]/(g.quick?M.TRIO_GOAL:100),col);
  u.text(e.score[i].toFixed(1)+(g.quick?' 分':' 评分'),end-53,cy,19,col,'right')
 }
 u.text('我方夺岛 '+g.players[p].captures+' 次　 ·　答对 '+g.players[p].correct+' / '+a.answers.filter(r=>r.pick>=0).length+' 题',mid,y+349,18,C.text);
 const bw=(w-84)/3;
 u.button('again','再约一局',x+30,bottom-86,bw,56,()=>{a.home();a.prepare('friends')},{gold:true,size:20});
 u.button('roundLog','本局题目',x+42+bw,bottom-86,bw,56,()=>a.pop('roundLog'),{size:18});
 u.button('advanced','战后练习',x+54+2*bw,bottom-86,bw,56,()=>a.drill(true),{icon:8,size:18})
}
function result(a){
 if(M.trio(a.sim))return trioResult(a);
 if(a.sim.quick)return quickResult(a);
 background(a);const u=a.ui,{x,y,w,h,end,mid,bottom}=pane(a,872,553,a.sim.end.w===a.side?'cup':'ship'+(a.side*3+1));
 const g=a.sim,e=g.end,p=a.side,me=g.players[p],other=1-p,win=e.w===p,tie=e.w<0;
 const msg=tie?'双方平局':win?'海域胜利':'惜败 · 再接再厉';
 if(!u.model(win?'cup':'compass',x+57,y+54,78))u.crest(x+57,y+54,29);u.text(msg,x+103,y+42,29,win?C.gold:C.text,'left');
 const reason=e.reason==='对方撤离'?(win?'对方撤离':'主动撤离'):e.reason;
 u.text(reason+'   ·   '+clock(e.at)+'   ·   '+(a.netPlay?'好友约战':'人机对战'),x+103,y+78,16,C.soft,'left');
 u.roundBtn('close','x',end-38,y+38,21,()=>a.home(),'返回主菜单');
 u.rule(x+25,y+109,w-50,C.bronze);
 const l=x+35,lw=w*.51,rx=x+w*.59,rw=end-rx-34,dy=(h-286)/5;
 u.text('强项评分',l,y+139,18,C.text,'left');
 u.text('我方 '+e.score[p].toFixed(1),l+lw*.58,y+139,18,sides[p]);
 u.text('对方 '+e.score[other].toFixed(1),l+lw*.9,y+139,18,sides[other]);
 for(let i=0;i<4;i++){
  let yy=y+174+dy*i;
  const ranks=[0,1,2,3].sort((i,j)=>e.parts[p][j]-e.parts[p][i]);
  u.text(M.ROUTES[i],l,yy+6,17,C.soft,'left');
  u.text('× '+(40-10*ranks.indexOf(i))+'%',l+53,yy+6,14,C.gold,'left');
  const start=l+118,bw=lw-175;
  for(let j=0;j<2;j++){let z=j===0?p:other,n=e.parts[z][i];u.bar(start,yy+j*15,bw,8,n/100,sides[z]);u.text(n.toFixed(1),l+lw,yy+j*15+4,13,sides[z],'right')}
 }
 u.text('各方四项从高到低分别加权 40%、30%、20%、10%。',l,bottom-132,14.5,C.soft,'left',false,lw);
 u.line(rx-20,y+131,rx-20,bottom-117,'#547282');
 u.text('战后复盘',rx,y+139,20,C.gold,'left');
 u.text('短题答对 '+me.correct+' / '+a.answers.filter(r=>r.pick>=0).length+'    ·    交货 '+me.delivered,rx,y+178,16.5,C.text,'left');
 u.text('占领 '+me.captures+' 次    ·    调度 '+me.moves+' 次',rx,y+207,16.5,C.text,'left');
 let note=me.delivered?'本局送达 '+(me.delivered/100)+' 批，商船额外赚取 '+me.deliveryValue+' 金币。留意对方封锁的集市，提前改道。':me.captures?'控制两座核心岛屿才会累计领土时间。分队驻守，保留一支队伍灵活支援。':'先占北港，再建造船坞。三支队伍更容易同时守住两座岛。';
 u.para(note,rx,y+246,rw,16,C.soft,24);
 u.text('作答奖励不另计入评分。',rx,bottom-131,15,C.gold,'left');
 const bw=(w-94)/3;
 u.button('again',a.netPlay?'再约一局':'再来一局',l,bottom-89,bw,57,()=>{let isNet=a.netPlay;a.home();a.prepare(isNet?'friends':'ai')},{gold:true,size:20});
 u.button('roundLog','本局题目',l+bw+12,bottom-89,bw,57,()=>a.pop('roundLog'),{size:19});
 u.button('advanced','战后练习',l+2*bw+24,bottom-89,bw,57,()=>a.drill(true),{icon:8,size:19});
}
module.exports={home,prepare,join,room,journal,result,flourish,background};
