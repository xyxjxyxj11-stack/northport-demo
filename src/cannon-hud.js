'use strict';
const {C,clamp}=require('./paint');
const {REQUIRED,FLIGHT,progress,stock,left}=require('./cannon');

// A brass ship's gun and its carriage, scaled directly on the game canvas.
function gun(u,x,y,size,ink,shade){
 const c=u.c;
 c.save();c.translate(x,y);c.scale(size/28,size/28);
 u.path([-12,5,4,3,9,9,-12,9],ink);
 c.save();c.rotate(-.44);
 u.round(-11,-7,23,9,4,ink);
 u.round(4,-7,9,8,1,ink);
 u.round(10,-9,4,12,1,ink);
 u.line(8,-6,8,0,shade,1.6);
 c.restore();
 u.dot(-4,6,6,ink,shade,1.5);
 u.dot(-4,6,2.3,shade);
 c.restore()
}
function meter(u,x,y,w,n,bright,dim){
 const gap=w>=130?3:2,step=(w+gap)/REQUIRED;
 for(let i=0;i<REQUIRED;i++)u.round(x+i*step,y,step-gap,5,1.5,i<n?bright:dim)
}
function caption(g,p,n,narrow=false){
 // Once a round of ten has paid out the ordinary streak still continues.
 const label=g.players[p].streak>n?(narrow?'进度':'下一枚'):'连对';
 return label+' '+n+'/'+REQUIRED
}
function cannonButton(a,{x,y,w,h}){
 const g=a.sim,p=a.side,u=a.ui;
 if(g.cannonEnabled===false)return;
 const scale=clamp(1/(a.scalex||1),1,1.2);
 const n=progress(g,p),ammo=stock(g,p),seconds=Math.ceil(left(g,p));
 const ready=ammo>0&&!seconds,down=u.down==='cannon',hot=down||u.hover==='cannon';
 const ink=ready?'#481e15':C.text,accent=ready?'#66271a':C.gold;
 const top=y,mid=x+w/2,pad=Math.max(0,(80-h)/2);
 if(down)y+=2;
 u.shape(x,y+3,w,h,9,ready?'#a04a2c':'#071d35');
 u.shape(x,y,w,h,9,ready?u.color(y,h,'#ffd2a0','#ffab75','#f68452'):u.color(y,h,'#254c64','#0a263d'),
  hot?'#fff8ce':ready?'#ffecb7':seconds?'#ffb784':'#78a0b2',hot||ready?2:1.2);
 const icon=Math.min(31*scale,w*.235,h*.42),font=Math.min(20*scale,h*.31,w*.202);
 const title=(seconds?seconds+' 秒':'炮击')+(w<100?'×':' ×')+ammo,limit=w-icon-(w<100?9:13);
 u.setfont(font);
 const tw=Math.min(limit,u.c.measureText(title).width);
 gun(u,mid-(tw+4)/2,y+h*.3,icon,accent,ready?'#ffc48b':'#19384c');
 u.text(title,mid+(icon+4)/2,y+h*.3,font,ink,'center',true,limit);
 const detail=caption(g,p,n,w<112);
 u.text(detail,mid,y+h*.62,Math.min(16.5*scale,h*.25),ready?ink:n===REQUIRED-1?C.gold:C.soft,'center',true,w-12);
 meter(u,x+10,y+h-12,w-20,n,accent,ready?'rgba(91,31,14,.23)':'#44677c');
 const hint=seconds?seconds+' 秒后落弹':ready?'瞄准 · '+FLIGHT+' 秒后落弹':REQUIRED+' 连对得 1 枚炮弹';
 u.hit('cannon',x,top-pad,w,h+2*pad,()=>a.startAim(),'炮击 · 炮弹 '+ammo+' 枚 · '+detail+' · '+hint)
}

// The quiz is still live while the result is on screen. Only an explicit
// award from this answer may light all ten marks, never an old saved streak.
function cannonCard(a,cx,bottom,span,big){
 const u=a.ui,g=a.sim,p=a.side,r=a.question.result;
 const earned=!a.pendingAnswer&&r?.ok&&r.pick>=0&&r.shellEarned===true;
 const n=earned?REQUIRED:progress(g,p),ammo=stock(g,p);
 const w=Math.min(span,253*big),narrow=w<205,h=(narrow?68:55)*big,x=cx-w/2,y=bottom-h;
 const accent=earned?'#ffdb8b':C.gold;
 u.shape(x,y,w,h,10,earned?u.color(y,h,'#7c3924','#4b221f'):'rgba(5,25,44,.95)',earned?'#ffe7b3':'#81acba',earned?2:1.2);
 const icon=Math.min(32*big,w*.15),tx=x+icon+17,limit=w-icon-29;
 gun(u,x+12+icon/2,y+h*.37,icon,accent,earned?'#603021':'#123047');
 const first=earned?'炮弹 +1':caption(g,p,n),second=earned?'现有 '+ammo+' 枚':'炮弹 ×'+ammo;
 const text=first+'  ·  '+second;
 if(narrow){
  u.text(first,tx+limit/2,y+h*.23,18*big,earned?accent:C.text,'center',true,limit);
  u.text(second,tx+limit/2,y+h*.54,16.5*big,C.text,'center',true,limit)
 }else u.text(text,tx+limit/2,y+h*.37,18*big,earned?accent:C.text,'center',true,limit);
 meter(u,x+14,bottom-15*big,w-28,n,accent,'#40657a');
 return text
}
module.exports={cannonButton,cannonCard};
