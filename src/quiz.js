'use strict';
const {C,clock}=require('./paint'),B=require('./bank'),M=require('./sim');
const {forecast,submit,received}=require('./award');
const Wave=require('./wave'),{waveButton,effect:waveEffect}=require('./wave-hud');
const {REQUIRED,progress}=require('./cannon'),{cannonCard}=require('./cannon-hud');
function quiz(a){
 const u=a.ui,t=a.question,q=t.q,meta=B.UNITS[q.unit],r=t.result,live=!t.practice;
 // Only a confirmed answer in the active match can spend the stored wave.
 // Drills and the round log may carry a real, previously correct answer.
 const active=live&&!q.advanced&&a.view==='battle'&&!a.sim.end&&!a.offline&&!a.pending&&!a.status?.paused;
 const battle=active&&a.sim.waveEnabled!==false,showGun=active&&a.sim.cannonEnabled!==false;
 const stored=battle&&Wave.charged(a.sim,a.side);
 const showWave=stored&&r?.ok&&r.pick>=0&&!a.pendingAnswer&&!a.pendingWave;
 const width=u.w-2*a.safe;
 const small=a.scalex<.8,big=small?1.14:1;
 const h=Math.min(581,u.h-28-a.top-a.bottom),compact=h<525;
 const cardWidth=compact?Math.min(884,width*.69):Math.min(824,width*.62);
 const w=Math.min(width-(showGun?224:56),live?Math.max(656,cardWidth):732*big);
 const split=live||u.live&&width-w>=189;
 const x=split?u.w-w-21-a.safe:(u.w-w)/2,y=(u.h-h+a.top-a.bottom)/2;
 const l=x+27,right=x+w-27,inside=w-54,bot=y+h-23,reward=received(t);
 u.shade(live?.36:.67);
 if(split&&u.live){
  const cx=(x+a.safe)/2,span=x-a.safe-37;
  const size=Math.min(live?221:312,span*.784,h*(live?.394:.523));
  const cy=y+h*(showGun?.358:live?.379:.473);
  u.oval(cx,cy,size*.638,size*.656,'rgba(5,28,48,.78)','rgba(125,216,213,.47)',1.2);
  u.exhibitAt('subject'+meta.subject,cx,cy,size);
  if(!showGun){
   const ty=cy+size*.66+25,color=r?.ok?C.mint:C.gold;
   const label=r?.ok?(reward||'回答正确'):meta.en+'  ·  '+meta.code;
   const bw=Math.min(span-8,Math.max(label.length*16+36,183));
   u.round(cx-bw/2,ty-19,bw,38,19,'rgba(5,25,44,.94)',color);
   u.text(label,cx,ty,17*big,color,'center',true,bw-22)
  }
  if(r?.ok){
   u.arc(cx,cy,size*.66,.31,C.gold,2.8,u.t*2);
   u.arc(cx,cy,size*.66,.31,C.aqua,2.8,u.t*2+Math.PI)
  }
 }
 if(live){
  const lx=a.safe+24,span=x-lx-18,mid=lx+span/2;
  const ammo=showGun?cannonCard(a,mid,bot-87,span,big):'';
  u.hit('fold',0,0,x,u.h,()=>a.close(),ammo?'收起题卡 · '+ammo:'收起题卡');
  u.round(lx,bot-75,span,75,10,'rgba(6,28,46,.91)','#9abaaf');
  const time=clock((a.sim.quick?M.QUICK_TIME:a.sim.t>=M.NORMAL?M.END:M.NORMAL)-a.sim.t);
  const hit=battle?Math.ceil(Wave.left(a.sim,a.side)):0;
  const status=hit?'我方减速 '+hit+' 秒':battle&&!r?'点海图收起':'战局继续中';
  const hint=showWave?'已存 1 次，可回海图造浪':battle&&!r?'造浪  ·  '+waveEffect:r?'点海图返回战局':'点海图收起，保留原题';
  u.text(status+'  ·  '+time,mid,bot-53,18*big,hit?'#ffb091':C.aqua,'center',true,span-8);
  u.text(hint,mid,bot-23,16.5*big,C.text,'center',false,span-12)
 }
 // Keep both actions to the left of the WeChat capsule on short displays.
 const inset=y+15<a.top+74?(a.extra||0):0,translateW=inside-inset<500?96:132;
 const titleW=inside-inset-translateW-133;
 u.panel(x,y,w,h);
 if(showGun&&titleW<184){
  u.text(meta.name+' '+meta.code+' · 第 '+(t.slot+1)+' 题',l,y+28,18*big,C.gold,'left',true,titleW+49);
  u.text(q.topic,l,y+54,16.5*big,C.soft,'left',false,titleW+49)
 }else{
  if(!u.model('subject'+meta.subject,l+18,y+40,48))u.icon(8,l+18,y+40,46);
  u.text(meta.name+'  '+meta.code+'   ·   '+q.topic,l+49,y+28,19*big,C.gold,'left',true,titleW);
  u.text(q.advanced?'战后进阶   /   IAL':live?'学科挑战   ·   第 '+(t.slot+1)+' 题':'短题练习   /   IAL',l+49,y+54,15.5*big,C.soft,'left',false,titleW)
 }
 u.button('translate',t.translation?'收起翻译':'中文翻译',right-inset-70-translateW,y+15,translateW,50,()=>{t.translation=!t.translation},{size:17*big,on:t.translation});
 u.roundBtn('close',live?'drop':'x',right-inset-17,y+40,24,()=>a.close(),live?'收起题卡':'关闭题卡');
 u.rule(l,y+77,inside,'#a7976b');
 // Lay out the longest stem in either language using the actual font of the device.
 let enSize=21.5*big,cnSize=17.4*big,en,zh,space;
 const answerSpace=(r?153:83)+(small?8:0),optionH=small&&!compact?62:54,optionSpace=2*optionH+16,available=h-98-answerSpace-optionSpace;
 do{
  en=u.split(q.en,inside,enSize,true);
  zh=t.translation?u.split(q.zh,inside,cnSize,false):[];
  space=en.length*enSize*1.28+(zh.length?zh.length*cnSize*1.29+6:0);
  if(space<=available||enSize<=12.5)break;
  enSize-=.5;cnSize-=.28;
 }while(true);
 const optionTop=y+h-answerSpace-optionSpace;
 let ty=y+88+Math.max(0,(available-space)*.42);
 for(const line of en){u.text(line,l,ty+enSize*.58,enSize,C.text,'left',true,inside);ty+=enSize*1.28}
 ty+=6;
 for(const line of zh){u.text(line,l,ty+cnSize*.58,cnSize,'#a2dcf1','left',false,inside);ty+=cnSize*1.29}
 const ow=(inside-12)/2;
 for(let i=0;i<4;i++){
  const id='option'+i,xx=l+i%2*(ow+12),yy=optionTop+Math.floor(i/2)*(optionH+9),cy=yy+optionH/2;
  const active=r&&q.correct===i,miss=r&&r.pick===i&&!r.ok,on=!r&&(u.hover===id||u.down===id);
  const color=active?C.mint:miss?'#ffad93':on?C.gold:'#93b6cc';
  u.shape(xx,yy+4,ow,optionH,8,active?'#307c6a':miss?'#873e34':'#071a2c');
  u.shape(xx,yy,ow,optionH,8,active?'#115558':miss?'#603439':on?'#235977':'#143752',color,on||active||miss?1.8:1);
  u.dot(xx+27,cy,15*big,active?'#0b4540':miss?'#51272d':'#0b2841',color);
  if(active||miss)u.sym(active?'check':'x',xx+27,cy,17*big,color);
  else u.text('ABCD'[i],xx+27,cy,16*big,color);
  let size=19*big,lines;
  do{
   lines=u.split(q.options[i],ow-62,size,true);
   if(lines.length<=2||size<=13)break;
   size-=.5;
  }while(true);
  lines.forEach((line,j)=>u.text(line,xx+52,cy+(j-(lines.length-1)/2)*Math.min(22*big,(optionH-8)/lines.length),size,active||miss?color:C.text,'left',true,ow-62));
  if(!r&&!a.pendingAnswer)u.hit(id,xx,yy,ow,optionH,()=>submit(a,i),'ABCD'[i]+'  '+q.options[i])
 }
 if(r){
  const c=r.ok?C.mint:r.pick<0?C.gold:'#ffb091';
  const heading=r.pick<0?'已跳过':r.ok?'回答正确':'再想一想';
  // Use the space between the existing actions without shortening the stem.
  const actionH=(showWave?60:45)*big,actionY=bot-actionH+(showWave?7:0);
  const lift=(small?8:0)+(showWave?12:0);
  u.text(heading+'   ·   正确选项 '+('ABCD'[q.correct])+(reward?'   ·   '+reward:''),l,bot-105-lift,17.5*big,c,'left',true,inside);
  let sz=16.7*big;
  while(u.split(q.why,inside,sz).length>2&&sz>14)sz-=.4;
  const why=u.split(q.why,inside,sz);
  sz=Math.min(sz,47/why.length);
  why.forEach((line,i)=>u.text(line,l,bot-87-lift+(i+.5)*Math.min(21,42/why.length),sz,C.text,'left',false,inside));
  const next=live,more=t.practice&&!t.back,wait=live?Math.ceil(a.sim.players[a.side].quizWait||0):0;
  if(next||more)u.button('back',live?'返回战局':'结束练习',l,actionY,152,actionH,()=>a.close(),{size:17*big});
  if(showWave){
   const waveWidth=Math.min(266,inside-360);
   waveButton(a,l+(inside-waveWidth-30)/2,actionY,waveWidth,actionH,true)
  }
  u.button('next',wait?'下一题 · '+wait+' 秒':next||more?'下一题':t.back?'返回列表':live?'返回战局':'完成',right-182,actionY,182,actionH,()=>{
   if(wait)return;
   if(next)a.ask();else if(more)a.drill(q.advanced,null,'',t.scope);else a.close()
  },{gold:!wait,muted:!!wait,arrow:!wait&&(next||more),size:18*big})
 }else{
  if(live&&!a.pendingAnswer){
   const wave=battle?(stored?'   ·   造浪已满 1/1':'   ·   可手动造浪'):'';
   u.text('现在答对    '+forecast(a.sim,a.side).label+wave,l,bot-38,17*big,C.gold,'left',true,inside-175);
   const bonus=!showGun?'连对有加成':progress(a.sim,a.side)===REQUIRED-1?'再答对 1 题得炮弹':'连对 '+REQUIRED+' 题得 1 枚炮弹';
   u.text(bonus+'   ·   答错冷却 5 秒',l,bot-13,15.5*big,C.soft,'left',false,inside-175)
  }else u.text(a.pendingAnswer?'等待服务器判定…':'自由练习，作答后查看中文解析。',l,bot-20,16*big,C.soft,'left',false,inside-175);
  u.button('skip',live?'跳过本题':t.back?'返回列表':'换一题',right-143,bot-45*big,143,45*big,()=>{
   if(a.pendingAnswer)return;
   if(live)a.answer(-1);else if(t.back)a.close();else a.drill(q.advanced,null,'',t.scope);
  },{size:17*big,muted:a.pendingAnswer})
 }
}
function listing(a,wrong){
 const u=a.ui,list=wrong?a.learn.summary.missed:a.answers;
 const sub=wrong?'选择一道题重新练习。答对后，它会自动移出错题本。':'选择题目回看自己的答案和中文解析，回看不会重复计分。';
 const {x,w,top,h,cx,bottom}=u.frame(wrong?'错题本 · '+list.length:'本局题目 · '+list.length,sub,835,506,()=>a.close());
 if(!list.length){
  u.icon(8,cx,top+95,127);
  u.text(wrong?'暂时没有需要重练的错题':'本局没有提交或跳过的题目',cx,top+196,22,C.text);
  u.text(wrong?'答错的题目会保存在这里，随时可以回来复习。':'你可以在学习日志里选择短题或进阶练习。',cx,top+235,16,C.soft);
  u.button('ok','知道了',cx-100,bottom-67,200,54,()=>a.close(),{gold:true});return
 }
 const pages=Math.ceil(list.length/4);
 let s=Math.min(a.page,pages-1);
 let d=(h-192)/4;
 for(let j=0;j<4;j++){
  const r=list[s*4+j];if(!r)break;
  const q=B.get(r.id),v=B.UNITS[q.unit],ty=top+j*d,cy=ty+d/2-4;
  const col=wrong||!r.ok?C.gold:C.mint,id='review'+j;
  u.round(x+27,ty,w-54,d-8,8,u.hover===id?'#1b4767':'#0a253d','#3a6077');
  u.text(v.name+'  '+v.code+'   ·   '+q.topic,x+43,cy-13,16.7,C.text,'left');
  const short=q.en.length>77?q.en.slice(0,75)+'…':q.en;
  u.text(short,x+43,cy+12,14.7,C.soft,'left',false,w-224);
  u.text(wrong?'重新练习':r.pick<0?'已跳过':r.ok?'回答正确':'回答错误',x+w-76,cy,16,col,'right');
  u.sym('arrow',x+w-53,cy,17,col);
  u.hit(id,x+27,ty,w-54,d-8,()=>{
   a.drill(q.advanced,q.id,wrong?'mistakes':'roundLog');
   if(!wrong)a.question.result={...r}
  },q.topic+' · '+v.name+v.code);
 }
 if(pages>1){
  u.button('prevPage','上一页',cx-220,bottom-53,140,47,()=>{a.page=Math.max(0,s-1)},{muted:s===0});
  u.text((s+1)+'  /  '+pages,cx,bottom-29,17,C.text);
  u.button('nextPage','下一页',cx+80,bottom-53,140,47,()=>{a.page=Math.min(pages-1,s+1)},{muted:s===pages-1})
 }else u.button('ok','返回',cx-97,bottom-55,194,49,()=>a.close(),{size:18})
}
module.exports={quiz,roundLog:a=>listing(a,false),mistakes:a=>listing(a,true)};
