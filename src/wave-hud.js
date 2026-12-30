'use strict';
const {C,clamp}=require('./paint');
const {NAMES}=require('./sim');
const {opponent,charged,wait,left,COOLDOWN,DURATION,FACTOR}=require('./wave');

const slow=Math.round((1-FACTOR)*100)+'%';
const effect='敌舰减速 '+slow+' · '+DURATION+' 秒';
// Vector crest, shared by both toolbars. No sprite atlas or extra canvas.
function crest(c,x,y,size,col){
 c.save();c.translate(x,y);c.scale(size/24,size/24);
 c.fillStyle=col;c.beginPath();
 c.moveTo(-12,6);c.bezierCurveTo(-3,4,-6,-11,5,-10);
 c.bezierCurveTo(9,-10,12,-7,11,-3);
 c.bezierCurveTo(8,-8,2,-4,4,0);c.quadraticCurveTo(6,5,12,4);
 c.quadraticCurveTo(6,10,0,6);c.quadraticCurveTo(-6,10,-12,6);c.fill();
 c.strokeStyle=col;c.lineWidth=1.8;c.beginPath();c.moveTo(-10,10);
 c.quadraticCurveTo(-5,12,0,9);c.quadraticCurveTo(5,12,10,9);c.stroke();
 c.restore()
}
function waveButton(a,x,y,w,h,quiz=false){
 const u=a.ui,g=a.sim,p=a.side,stored=charged(g,p),cd=wait(g,p),ready=stored&&!cd;
 const seconds=Math.ceil(cd),scale=clamp(1/(a.scalex||1),1,1.2),down=u.down==='wave';
 const hot=down||u.hover==='wave',edge=ready?'#b3fff0':stored?C.gold:'#6c9daf';
 const ink=ready?'#05374a':stored?C.gold:C.text;
 let title='造浪',detail='答对获得';
 if(g.waveEnabled===false)detail='本局未开启';
 else if(quiz){
  title=ready?'立即造浪':'造浪 · '+seconds+' 秒';
  detail=effect
 }else if(ready)detail=g.players.length===3?'选择对手':'可用 1 次';
 else if(cd){
  detail='冷却 '+seconds+' 秒';
  if(stored)detail=w>=140?'已存 · '+detail:'已存 · '+seconds+'秒'
 }
 const top=y,mid=x+w/2;
 if(down)y+=2;
 u.shape(x,y+3,w,h,9,ready?'#09647c':'#071d35');
 u.shape(x,y,w,h,9,ready?u.color(y,h,'#a3ffec','#55ded4','#39bdca'):u.color(y,h,'#22516a','#0a263d'),hot?'#fff3bf':edge,hot||stored?2:1.2);
 const icon=w>=(quiz?173:92)?Math.min(27*scale,w*.255,h*.4):0;
 const font=Math.min(20*scale,h*.33),gap=icon?6:0,limit=w-icon-gap-12;
 if(icon){
  u.setfont(font);
  const titleWidth=Math.min(limit,u.c.measureText(title).width);
  crest(u.c,mid-(titleWidth+gap)/2,y+h*.33,icon,ready?ink:stored?C.gold:C.aqua)
 }
 u.text(title,mid+(icon+gap)/2,y+h*.33,font,ink,'center',true,limit);
 u.text(detail,mid,y+h*.68,Math.min(16*scale,h*.28),ready?ink:stored?C.gold:C.soft,'center',true,w-12);
 if(cd)u.bar(x+10,y+h-8,w-20,5,1-cd/COOLDOWN,stored?C.gold:C.aqua);
 // Match the wind control's touch height on short classic toolbars.
 const pad=quiz?0:Math.max(0,(80-h)/2);
 if(!quiz||ready)u.hit('wave',x,top-pad,w,h+2*pad,()=>a.castWave(),title+' · '+(cd?(stored?'已存 1 次 · ':'')+'冷却 '+seconds+' 秒':detail))
}
// Reserve the middle of the existing hint line for fleet orders and notices.
function waveFeedback(a,margin,cy,h){
 const u=a.ui,g=a.sim,p=a.side,mine=left(g,p),target=opponent(g,p),theirs=left(g,target);
 if(!mine&&!theirs)return u.w-2*margin;
 // Leave space for both the horizontal jolt and the foam at the screen edge.
 margin=Math.max(margin,72);
 const span=u.w-2*margin;
 const scale=clamp(1/(a.scalex||1),1,1.2),w=Math.min(span*.247,188*scale);
 for(let j=0;j<2;j++){
  const remaining=j?theirs:mine;
  if(!remaining)continue;
  const x=j?u.w-margin-w:margin,col=j?C.aqua:'#ffbb97';
  u.round(x,cy-h/2,w,h,h/2,j?'#073b47':'#52292b',col,1.2);
  u.text((j?(g.players.length===3?NAMES[target]:'对方'):'我方')+'减速 '+slow+' · '+Math.ceil(remaining)+'秒',x+w/2,cy,16.5*scale,col,'center',true,w-16)
 }
 return span-2*(w+9)
}
module.exports={waveButton,waveFeedback,effect};
