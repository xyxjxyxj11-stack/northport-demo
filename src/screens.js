'use strict';
const {C,clock,sides}=require('./paint');
const showcase=require('./showcase');
const waveView=require('./wave-view');
const menu=require('./menu'),{battle}=require('./battle');
const harbor=require('./harbor'),quiz=require('./quiz'),M=require('./sim');
function confirm(a,title,details,no,yes,run,danger=false,other){
 const u=a.ui,{x,top,w,cx,bottom}=u.frame(title,'',540,295,()=>a.close());
 u.para(details,x+32,top+24,w-64,18,C.text,29,false);
 u.button('cancel',no,x+31,bottom-62,194,56,other||(()=>a.close()),{size:19});
 u.button('confirm',yes,cx-29,bottom-62,w/2-3,56,run,{gold:!danger,danger,size:19})
}
function pause(a){
 const u=a.ui,net=a.netPlay;
 const g=a.sim,summary=g.quick?'我方累计 '+g.players[a.side].hold+' 秒   ·   对方 '+g.players[1-a.side].hold+' 秒   ·   剩余 '+clock(M.QUICK_TIME-g.t):'';
 const sub=net?'在线对战仍在继续，关闭菜单即可返回。':summary||'本场已自动保存在这台设备，可稍后继续。';
 const {x,y,w,h,cx,bottom,top}=u.frame(net?'对局菜单':'远航已暂停',sub,495,489,()=>a.close());
 const bx=x+38,bw=w-76;
 u.button('continue','返回战局',bx,top+9,bw,59,()=>a.close(),{gold:true,sym:'play',size:20});
 if(!net)u.button('save','保存并返回首页',bx,top+82,bw,53,()=>{if(a.backup())a.home();else a.toast('保存失败，请检查浏览器存储空间')},{size:20,sym:'anchor',on:true});
 else u.button('help','玩法指南',bx,top+82,bw,53,()=>a.pop('help'),{size:18,sym:'help'});
 const half=(bw-13)/2;
 u.button('sound',a.pref.sound?'音乐与音效 · 开':'音乐与音效 · 关',bx,top+148,half,53,()=>a.toggleSound(),{size:17,sym:a.pref.sound?'audio':'quiet'});
 u.button('motion',waveView.systemReduced()?'晃动 · 系统关闭':waveView.still(a)?'画面晃动 · 关':'画面晃动 · 开',bx+half+13,top+148,half,53,()=>a.toggleMotion(),{size:17});
 if(net&&a.sim.quick)u.text(summary,cx,top+241,17,C.aqua,'center',true,bw);else if(net)u.button('stats','查看双方进度',bx,top+214,bw,53,()=>a.pop('progress'),{sym:'flag',size:18});
 else u.button('help','玩法指南',bx,top+214,bw,53,()=>a.pop('help'),{size:18,sym:'help'});
 u.button('surrender','认输并结算',bx,top+284,bw,53,()=>a.pop('quit'),{danger:true,size:18})
}
const HELP=[
 ['舰队与海图','先控制两座核心岛，再决定哪条路线适合本局。',[
  [10,'点岛即可出发','点岛会派最近的空闲舰队，也可先选船再点岛。右侧帆船键可跟船，左侧罗盘复位。'],
  [2,'建设你的港口','选择「建设」造船坞，多派一支舰队。木材不足时建设采木场，也可以占领金穗岛。'],
  [9,'守住士气','抵达后自动争夺。多队集结更有优势。士气耗尽会返港整备，「顺风」可恢复 18 点士气并提速 14 秒。'],
  [0,'争夺补给','倒计时金币标记表示物资即将抵达，占领该岛可获得 55 金币和 35 木材。']
 ]],
 ['四种胜利方式','15 分钟仍未决胜就加时 3 分钟。点「战况」可查看进度及加权规则。',[
  [2,'主港','开局 10 分钟后，单独驻守敌方主港，连续 30 秒即可取胜。'],
  [3,'领土','北港、星盘岛、金穗岛是核心岛。开局 8 分钟后，同时控制至少两座累计 4 分钟。'],
  [4,'贸易','建商会后自动交货。东市或西市被封锁时可改道。累计 600 单位货物即胜，末批在第 12 分钟后交付。'],
  [7,'科技','研究院自动开启首项，记得手动续研。完成 5 项后建星港，控制至少一座核心岛累计供能 90 秒。']
 ]],
 ['学科与好友约战','开局前自由选择科目和单元。对手可选择不同内容。',[
  [8,'预判炮击','连对 10 题得炮弹。瞄准 3 秒后的船位，命中击沉一艘。对方知道开炮，看不到落点。'],
  [5,'造浪干扰','答对还可存 1 次造浪。施放后对方全屏晃动，舰队减速 40%，持续 4 秒。冷却 14 秒。'],
  [11,'战后再练','点「战后练习」练习相关单元。在「学习日志」可查看各单元进度，重做错题并阅读中文解析。'],
  [10,'与好友对战','好友各自准备后实时开局。每人首次掉线最多保护 30 秒，超时后战局继续，原有指令保留。']
 ]]
];
function friends(a){
 const u=a.ui,{x,y,cx,top,w,bottom}=u.frame('好友约战',a.pref.quick?'快局 · 三分钟内决胜':'经典局 · 15 分钟，四种胜利方式',500,348,()=>a.close());
 u.button('host','创建房间',x+36,top+4,w-72,61,()=>{a.pop('');a.mode='friends';a.begin()},{gold:true,sym:'plus',size:21});
 u.button('join','输入房间号',x+36,top+80,w-72,61,()=>{a.overlay='';a.view='join';a.pin=''}, {size:20,sym:'crew'});
 u.text('双方可以各自选科。加入后按房主的模式开局。',cx,bottom-35,16,C.soft,'center',false,w-60)
}
function shortHelp(a){
 const u=a.ui,{x,y,w,top,cx,bottom}=u.frame('三分钟争岛',a.renderer&&!a.disable3d?'拖动旋转，双指缩放。点帆船跟随，点罗盘复位。':'港口自动造船和升级。',730,524,()=>a.close());
 const rows=[
  [10,'点岛派船','点岛自动派队。改道时先选下方船队再点岛。点己方主港返航。'],
  [2,'占住两岛','占 2 岛开始累计，少于 2 岛暂停。先满 '+M.QUICK_GOAL+' 秒获胜，超时比累计时长。'],
  [5,'造浪干扰','答对可存 1 次造浪。对方全屏晃动，舰队减速 40%，持续 4 秒。冷却 14 秒。'],
  [8,'预判炮击','连对 10 题得炮弹。瞄准 3 秒后的船位，命中击沉一艘。对手只知道你已开炮。']
 ];
 for(let i=0;i<rows.length;i++){
  const [icon,title,body]=rows[i],cy=top+37+i*79;
  u.round(x+28,cy-37,w-56,74,9,'#0b263d');
  u.icon(icon,x+69,cy,56);u.text(title,x+112,cy,18,C.gold,'left');
  const lines=u.split(body,w-245,17);
  lines.forEach((line,j)=>u.text(line,x+202,cy+23*(j-(lines.length-1)/2),17,C.text,'left',false,w-245))
 }
 u.button('ok','知道了',cx-119,bottom-59,238,56,()=>a.close(),{gold:true,size:20})
}
function help(a){
 if(a.sim?a.sim.quick:a.pref.quick)return shortHelp(a);
 const u=a.ui,pg=a.help,[title,sub,list]=HELP[pg];
 const {x,y,w,top,h,cx,bottom}=u.frame(title,sub,804,540,()=>a.close());
 const row=(h-187)/4;
 for(let i=0;i<4;i++){
  const [ico,name,desc]=list[i],cy=top+row*(i+.5);
  u.round(x+27,cy-row/2+1,w-54,row-5,8,'#0c2a43');
  u.icon(ico,x+64,cy,Math.min(53,row*.76));
  u.text(name,x+104,cy-1,18,C.gold,'left');
  const textW=w-264,n=u.split(desc,textW,16.5).length;
  u.para(desc,x+221,cy-(n-1)*12-1,textW,16.5,C.text,24);
 }
 for(let j=0;j<3;j++)u.diamond(cx+(j-1)*20,bottom-27,6,j===pg?C.gold:'#31556b');
 if(pg)u.button('prev','上一页',x+32,bottom-52,161,48,()=>a.help--,{size:17});
 u.button('next',pg===2?'知道了':'下一页',x+w-203,bottom-53,171,49,()=>pg===2?a.close():a.help++,{size:18,gold:true,arrow:pg<2});
}
function noServer(a){
 const w=a.kit.wx;
 const u=a.ui,{x,y,top,bottom,cx}=u.frame('当前是离线试玩版','',590,333,()=>a.close());
 const msg=w?'这个微信体验包尚未连接房间服务。连接服务器后即可邀请好友，也能在不同设备继续学习。':'双击试玩包里的「启动联机.cmd」可在同一台电脑用两个窗口对战。手机与电脑连接同一 Wi-Fi 后，可用「局域网联机.cmd」显示加入二维码。';
 u.para(msg,x+31,top+18,528,18.5,C.text,29);
 u.text('人机对战、六科练习与本机存档都可以离线使用。',x+31,bottom-95,16.5,C.aqua,'left',false);
 u.button('ok','知道了',cx-111,bottom-63,222,55,()=>a.close(),{gold:true})
}
function shareDemo(a){
 const u=a.ui,demo=a.kit.preview;
 const {x,cx,top,bottom,w}=u.frame('分享试玩','扫码直接玩，无需登录。每个人的游戏和答题记录保存在自己的浏览器里。',695,495,()=>a.close());
 const size=234;
 u.round(cx-size/2-5,top-2,size+10,size+10,10,'#fff');
 if(demo.image?.naturalWidth)u.c.drawImage(demo.image,cx-size/2,top+3,size,size);
 u.text(demo.url,cx,top+269,18,C.aqua,'center',false,w-55);
 u.button('returnGame','返回首页',x+44,bottom-64,w*.36,56,()=>a.close(),{size:18});
 u.button('copyDemo','复制试玩链接',x+w*.45,bottom-64,w*.55-44,56,()=>{
  a.kit.copy(demo.url,ok=>a.toast(ok?'试玩链接已复制':'请扫码或复制地址栏中的链接'))
 },{sym:'copy',gold:true,size:19})
}
const overlays={
 ...harbor,...quiz,pause,help,noServer,friends,shareDemo,
 quit:a=>confirm(a,'确认撤离本局？','对方会立即获胜，本局将进入结算。已经完成的题目仍保留在学习日志里。','返回菜单','撤离并结算',()=>a.cmd({kind:'surrender'}),true),
 resume:a=>confirm(a,'继续上次的远航？','上次的人机对局已进行 '+clock(Math.floor(a.learn.saved.sim.t))+'。开始新局后会替换上次的战局存档，学习记录会保留。','继续存档','确认新开',()=>a.startAI(),false,()=>a.startAI(true)),
 ongoing:a=>confirm(a,'返回好友房间？','找到上次的房间 '+a.learn.session.room+'。可以尝试恢复原来的席位，放弃后将无法用此凭证重新加入。','放弃重连','恢复连接',()=>{a.pop('');a.net.start('resume',a.learn.session.room)},false,()=>{a.learn.remote(null);a.prepare(a.requested)}),
 reset:a=>confirm(a,'清除学习日志？','这会清空答题记录、单元进度和错题本。'+(a.kit.sync?'同步后其他设备也会清空。':'')+'战局存档和战绩将保留。','取消','清除记录',()=>{a.learn.clear();a.close();a.toast('学习日志已清除')},true)
};
function network(a){
 const u=a.ui;
 if(a.offline||a.pending){
  const {cx,top,bottom}=u.frame(a.offline?'正在恢复连接':'正在进入房间','',517,279);
  u.text(a.offline?'首次掉线最多暂停 30 秒，之后战局继续。':a.pending,cx,top+12,17,C.text);
  u.arc(cx,top+61,22,.7,C.aqua,3,u.t*4);
  u.button('dismiss','返回主菜单',cx-113,bottom-60,226,51,()=>{a.net.stop(false);a.status=null;a.netPlay=false;a.sim=null;a.view='home';a.overlay='';a.question=null},{size:18})
 }else if(a.netPlay&&a.status?.paused&&a.view==='battle'){
  const remaining=Math.max(0,Math.ceil(a.status.remaining||0));
  const {cx,top,bottom}=u.frame('好友掉线 · 暂停保护','',514,280);
  u.text(remaining+' 秒',cx,top+32,39,C.gold);
  u.text('重连成功或保护结束后，战局会自动继续。',cx,top+92,17,C.text);
  u.text('原有的建设、研究与舰队指令均会保留。',cx,bottom-41,16,C.soft);
 }
}
function render(a){
 const u=a.ui;showcase.initialize(a);
 if(a.view==='battle')battle(a);else if(a.overlay)menu.background(a,false);else menu[a.view](a);
 if(a.overlay)overlays[a.overlay](a);
 network(a);showcase.paint(a);
 const inlineNote=a.view==='battle'&&a.sim.quick&&!a.overlay;
 if(!inlineNote&&a.note&&a.note.until>a.time){
  const n=a.note,w=Math.min(690,u.w-55,Math.max(216,n.msg.length*18+56)),y=a.overlay?u.h-54-a.bottom:Math.min(u.h*.23,104+a.top);
  u.round(u.w/2-w/2,y-20,w,43,21,'rgba(3,23,41,.97)',n.type==='good'?C.mint:'#e9c27c',1.1);
  u.text(n.msg,u.w/2,y+2,17.2,n.type==='good'?C.mint:C.gold,'center',true,w-24)
 }
}
module.exports={render};
