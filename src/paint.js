'use strict';
const {clamp}=require('./sim');
const {small}=require('./showcase');
const C={navy:'#0b233d',deep:'#061a30',text:'#f5f7eb',soft:'#bdd2de',gold:'#ffdc8a',bronze:'#e4b363',aqua:'#79f4e4',blue:'#54c9ff',orange:'#ff9770',mint:'#9ef2be',dull:'#7d9eb6'};
const sides=[C.blue,C.orange,'#e2b8ff','#e5e1bc'], teams=['#08629d','#9b3d28','#7335a1','#205069'];
const fontFamily='"Noto Sans SC","Microsoft YaHei","PingFang SC","Heiti SC",Arial,sans-serif';
const numfont='Georgia,"Times New Roman","Noto Serif SC",serif';
const TAU=Math.PI*2;
function clock(s){s=Math.max(0,Math.ceil(s));return (s<600?'0':'')+Math.floor(s/60)+':'+(s%60<10?'0':'')+s%60}
function inside(z,x,y){return z&&x>=z.x&&y>=z.y&&x<z.x+z.w&&y<z.y+z.h}
function dims(a){return [a.naturalWidth||a.width||1,a.naturalHeight||a.height||1]}
class Paint{
 constructor(ctx,img){this.c=ctx;this.img=img;this.zones=[]}
 start(w,h,t,hover,down){this.w=w;this.h=h;this.t=t;this.hover=hover;this.down=down;this.zones=[];const c=this.c;c.lineJoin='round';c.lineCap='round';c.globalAlpha=1;c.textBaseline='middle'}
 hit(id,x,y,w,h,fn,label){if(fn)this.zones.push({id,x,y,w,h,fn,label:label||id})}
 block(){this.zones=[];this.miniatures=[];this.stage=null}
 model(kind,x,y,size,pedestal=false){
  if(!this.live||!kind)return false;
  this.miniatures.push({kind,x,y,size,pedestal});return true
 }
 // Soft light and the pedestal remain screen-aligned while the object
 // rotates. The player may spin large miniatures without moving the HUD.
 exhibitAt(kind,x,y,size,plate=true){
  if(!this.live||size<35)return false;
  const c=this.c;
  c.save();c.translate(x,y);
  this.glow(0,0,size*.784,'rgba(22,145,177,.54)');
  if(plate)this.oval(0,size*.389,size*.483,size*.111,'rgba(3,20,40,.48)');
  for(let j=0;j<15;j++){
   const v=(j*.613+this.t*.267)%1;
   const px=size*(.435+.114*Math.sin(this.t*1.472+j))*(j%2?1:-1),py=(.4-v*.956)*size;
   c.globalAlpha=.795*Math.sin(v*Math.PI);this.diamond(px,py,1.07+.84*(j%3),j%3?'#c9fff3':'#ffda70')
  }
  c.restore();
  this.stage={x,y,size};
  return this.model(kind,x,y-(plate?.075:0)*size,size,plate)
 }
 pick(x,y,zones=this.zones){for(let i=zones.length-1;i>=0;i--)if(inside(zones[i],x,y))return zones[i];return null}
 rect(x,y,w,h,col){if(w<=0||h<=0)return;const c=this.c;c.fillStyle=col;c.fillRect(x,y,w,h)}
 color(y,h,...colors){const g=this.c.createLinearGradient(0,y,0,y+h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
 hcolor(x,w,...colors){const g=this.c.createLinearGradient(x,0,x+w,0);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
 glow(x,y,r,col){const c=this.c,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'rgba(7,75,133,0)');this.rect(x-r,y-r,2*r,2*r,g)}
 fill(col,border,width=1){const c=this.c;if(col){c.fillStyle=col;c.fill()}if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke()}}
 round(x,y,w,h,r,col,border,width=1){
  if(w<=0||h<=0)return;
  const c=this.c;r=Math.min(Math.max(r,0),w/2,h/2);
  c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);
  c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);c.lineTo(x+r,y+h);
  c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);
  c.closePath();this.fill(col,border,width)
 }
 path(points,col,edge,width=1,closed=true){
  const c=this.c;c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  if(closed)c.closePath();this.fill(col,edge,width)
 }
 line(x1,y1,x2,y2,col,w=1){this.path([x1,y1,x2,y2],null,col,w,false)}
 shape(x,y,w,h,r,col,border,width=1){
  this.path([x+r,y,x+w-r,y,x+w,y+r,x+w,y+h-r,x+w-r,y+h,x+r,y+h,x,y+h-r,x,y+r],col,border,width)
 }
 diamond(x,y,r,col,edge){this.path([x,y-r,x+r,y,x,y+r,x-r,y],col,edge)}
 dot(x,y,r,col,border,w=1){const c=this.c;if(r<=0)return;c.beginPath();c.arc(x,y,r,0,TAU);this.fill(col,border,w)}
 oval(x,y,rx,ry,col,border,w=1){const c=this.c;c.save();c.translate(x,y);c.scale(1,ry/rx);this.dot(0,0,rx,col,border,w);c.restore()}
 arc(x,y,r,f,col,w=3,start=-Math.PI/2){const c=this.c;if(f<=0)return;c.beginPath();c.arc(x,y,r,start,start+TAU*clamp(f,0,1));this.fill(null,col,w)}
 bar(x,y,w,h,v,col,bg='#071d31'){this.round(x,y,w,h,h/2,bg);if(v>0)this.round(x+1,y+1,(w-2)*clamp(v,0,1),h-2,h/2,col)}
 setfont(n,bold=true,font=fontFamily){this.c.font=(bold?'bold ':'')+Math.round(n*10)/10+'px '+font}
 text(s,x,y,n=17,col=C.text,align='center',weight=true,limit=0,font=fontFamily){
  if(s==null||s==='')return;
  const c=this.c;this.setfont(n,weight,font);c.fillStyle=col;c.textAlign=align;c.textBaseline='middle';
  const str=String(s);if(limit&&c.measureText(str).width>limit){const w=c.measureText(str).width;this.setfont(n*limit/w,weight,font)}
  c.fillText(str,x,y+.5);
 }
 split(s,w,size,b=false){
  const c=this.c;this.setfont(size,b);
  const lines=[];for(let para of String(s).split('\n')){
   let line='';for(const token of para.match(/[\u0000-\u007F\u00A0-\u02FF\u0370-\u03FF\u2070-\u209F\u2212]+?(?:\s+|(?=[^\u0000-\u007F\u00A0-\u02FF\u0370-\u03FF\u2070-\u209F\u2212])|$)|./g)||[]){
    if(line&&c.measureText(line+token).width>w&&!/^[，。；！、：？]/.test(token)){lines.push(line.trimEnd());line=token.trimStart()}else line+=token
   }lines.push(line.trim())
  }return lines;
 }
 para(s,x,y,w,size=18,col=C.text,leading=size*1.35,b=false,align='left'){
  const lines=this.split(s,w,size,b);for(let i=0;i<lines.length;i++)this.text(lines[i],x,y+leading*i,size,col,align,b,w);return lines.length*leading;
 }
 picture(name,x,y,w,h,flip=false){
  const im=this.img[name];if(!im)return;
  const c=this.c,sz=dims(im);h=h||w*sz[1]/sz[0];
  if(flip){c.save();c.translate(x,y);c.scale(-1,1);c.drawImage(im,-w/2,-h/2,w,h);c.restore()}else c.drawImage(im,x-w/2,y-h/2,w,h)
 }
 cover(name,x,y,w,h,fx=.5,fy=.5){
  const a=this.img[name];if(!a)return this.rect(x,y,w,h,C.navy);
  const [aw,ah]=dims(a);let scale=Math.max(w/aw,h/ah);let cw=Math.min(aw,w/scale),ch=Math.min(ah,h/scale);
  this.c.drawImage(a,(aw-cw)*fx,(ah-ch)*fy,cw,ch,x,y,w,h);
 }
 sprite(name,i,x,y,w,h,flip=false){
  if(this.live){
   if(name==='ships'&&this.model('ship'+i,x,y,w*1.06))return;
   if(name==='icons'&&this.model(small[i],x,y,w))return;
   if(name==='isles'&&this.model('isle'+[0,1,4,2,3,5,8][i],x,y,w))return
  }
  if(!this.img[name])return;
  const c=this.c,a=this.img[name],[sw,sh]=dims(a);const cols=name==='icons'?4:3;
  // The flat atlas has two rows. Tint the blue hull for the violet fleet,
  // keeping the high-contrast pennants and number badges on every device.
  const violet=name==='ships'&&i>=6||name==='isles'&&i===6;
  if(violet)i-=6;
  const d=sw/cols;h=h||w;const sx=(i%cols)*d,sy=Math.floor(i/cols)*d;
  if(flip){c.save();c.translate(x,y);c.scale(-1,1);x=0;y=0}
  if(violet){c.save();if('filter' in c)c.filter='hue-rotate(70deg)'}
  c.drawImage(a,sx+1,sy+1,d-2,d-2,x-w/2,y-h/2,w,h);
  if(violet)c.restore();
  if(flip)c.restore()
 }
 icon(i,x,y,size){this.sprite('icons',i,x,y,size,size)}
 rule(x,y,w,col='#84adbc'){this.rect(x,y,w,1,this.hcolor(x,w,'rgba(100,161,170,0)',col,'rgba(100,161,170,0)'))}
 crest(x,y,r,col=C.gold){
  this.dot(x,y,r*.67,'rgba(5,26,55,.55)',col,1.2);
  for(let i=0;i<8;i++){
   let ang=i*Math.PI/4;const c=this.c;c.save();c.translate(x,y);c.rotate(ang);
   this.path([-r*.13,0,0,-r*(i%2?.67:1),r*.13,0],col);this.path([0,0,0,-r*(i%2?.67:1),r*.13,0],'rgba(81,47,19,.42)');c.restore();
  }this.dot(x,y,r*.15,C.navy,col,1.4)
 }
 sym(type,x,y,size,col=C.gold){
  const c=this.c;c.save();c.translate(x,y);c.scale(size/24,size/24);
  const L=(...pts)=>this.path(pts,null,col,2.1,false),P=(...pts)=>this.path(pts,col);
  switch(type){
   case 'x':L(-7,-7,7,7);L(-7,7,7,-7);break;
   case 'arrow':L(-4,-7,3,0,-4,7);break;
   case 'back':L(3,-8,-5,0,3,8);break;
   case 'check':L(-8,0,-2,6,9,-6);break;
   case 'pause':this.round(-7,-8,5,16,1,col);this.round(2,-8,5,16,1,col);break;
   case 'play':P(-5,-9,9,0,-5,9);break;
   case 'more':L(-9,-6,9,-6);L(-9,0,9,0);L(-9,6,9,6);break;
   case 'plus':L(-7,0,7,0);L(0,-7,0,7);break;
   case 'help':this.text('?',0,1,22,col,'center',true,0,numfont);break;
   case 'audio':case 'quiet':P(-10,-3,-6,-3,0,-8,0,8,-6,3,-10,3);
    if(type==='quiet'){L(4,-4,10,4);L(4,4,10,-4)}
    else{this.arc(0,0,6,.25,col,1.8,-.8);this.arc(0,0,10,.26,col,1.8,-.82)}break;
   case 'flag':L(-7,10,-7,-9);P(-7,-9,0,-10,9,-7,5,-3,9,1,0,-1,-7,1);break;
   case 'crew':this.dot(-3,-4,4,null,col,1.9);this.arc(-3,9,7,.5,col,2,Math.PI);this.arc(5,-4,3,.47,col,1.8,-1.46);L(5,2,9,4,11,8);break;
   case 'book':L(0,8,-4,6,-10,6,-10,-7,-4,-7,0,-5,4,-7,10,-7,10,6,4,6,0,8,0,-5);break;
   case 'copy':this.round(-8,-4,12,14,2,null,col,2);L(-4,-8,-4,-9,9,-9,9,4,8,4);break;
   case 'anchor':this.dot(0,-7,3,null,col,2);L(-6,-2,6,-2);L(0,-4,0,10);L(-10,2,-8,6,0,10,8,6,10,2);L(-10,2,-6,3);L(10,2,6,3);break;
   case 'star':this.crest(0,0,12,col);break;
   case 'drop':L(-7,-3,0,4,7,-3);break;
  }c.restore();
 }
 // Gold edging echoes the compass on the hulls. Narrow 45 degree corners
 // keep buttons distinct from the circular ship selectors.
 button(id,label,x,y,w,h,fn,opt={}){
  const over=this.hover===id&&fn,down=this.down===id&&fn,hot=opt.gold,on=opt.on;
  const c=this.c;const col=opt.muted?'#8096a8':hot?'#442604':opt.danger?'#ffc3b1':(on?C.gold:opt.col||C.text);
  const edge=opt.muted?'#466079':hot?'#fff0ac':over||on?'#ffe29c':opt.danger?'#d98367':opt.edge||'#6699ac';
  let colors=opt.muted?['#20384b','#15293c']:hot?over?['#fff6c0','#ffca56','#f59a30']:['#ffe596','#f9bf4d','#e99227']:on?['#245d78','#164060','#0f314d']:over?['#287093','#143e5b']:opt.danger?['#743f3a','#462e37']:['#204964','#12344f','#0b2741'];
  let r=opt.r||Math.min(10,h*.2);
  if(down){c.save();c.translate(0,2)}
  const lift=hot||opt.fancy?5:3;
  this.shape(x,y+lift+2,w,h,r,'rgba(2,12,26,.61)');
  this.shape(x,y+lift,w,h,r,hot?'#98541d':on?'#37697a':'#081b31',hot?'#e6a342':'#234058');
  this.shape(x,y,w,h,r,this.color(y,h,...colors),edge,hot||on?1.8:1);
  if(hot||opt.fancy){this.shape(x+4,y+4,w-8,h-8,Math.max(3,r-3),null,hot?'rgba(130,69,6,.46)':'rgba(255,218,143,.34)');this.line(x+12,y+2,x+w-12,y+2,'rgba(255,255,233,.37)')}
  if(hot&&!down){
   const t=(this.t*.31)%1,k=t*1.61-.26;
   if(k>0&&k<1){
    const spot=x+12+(w-24)*k,span=Math.min(w*.21,spot-x,w+x-spot);
    this.rect(spot-span,y+1,span*2,2,this.hcolor(spot-span,span*2,'rgba(255,255,242,0)','#fffadb','rgba(255,255,242,0)'))
   }
  }
  if(opt.icon!=null)this.icon(opt.icon,x+h*.55,y+h*.48,h*(opt.iconScale||.88));
  if(opt.sym)this.sym(opt.sym,x+h*.55,y+h/2,h*.48,col);
  if(opt.arrow)this.sym('arrow',x+w-h*.46,y+h/2,h*.38,hot?'#874b10':C.gold);
  const dx=opt.centered?0:(opt.icon!=null||opt.sym?h*.36:0)-(opt.arrow?h*.22:0);
  const tw=w-(opt.icon!=null||opt.sym?h*.92:12)-(opt.arrow?h*.65:0);
  this.text(label,x+w/2+dx,y+h*(opt.detail ? .355 : .5),opt.size||Math.min(h*.4,20),opt.detail&&opt.muted?C.soft:col,'center',true,tw);
  if(opt.detail)this.text(opt.detail,x+w/2+dx,y+h*.692,opt.detailSize||16,hot?'#5b330c':C.text,'center',true,tw);
  if(down)c.restore();
  this.hit(id,x,y,w,h,fn,opt.detail?label+' · '+opt.detail:label);
 }
 roundBtn(id,sym,x,y,r,fn,label){
  const hot=this.hover===id||this.down===id;
  this.dot(x,y+2,r,'rgba(0,0,0,.3)');this.dot(x,y,r,hot?'#245771':'rgba(6,30,50,.88)',hot?'#ffedb6':'#d7b675',1.35);
  this.dot(x,y,r-3,null,'rgba(212,195,157,.24)');this.sym(sym,x,y,r*1.17,hot?'#fff4c7':'#f8dfac');
  this.hit(id,x-r-3,y-r-3,r*2+6,r*2+6,fn,label)
 }
 panel(x,y,w,h){
  const c=this.c;
  c.save();c.shadowBlur=20;c.shadowColor='rgba(0,13,31,.55)';c.shadowOffsetY=6;
  this.shape(x,y+7,w,h,14,'#041627','#a16c32',1.4);
  this.shape(x,y,w,h,14,this.color(y,h,'rgba(23,60,87,.972)','rgba(12,42,68,.975)','rgba(7,31,54,.984)'),'#e1be78',1.6);
  c.restore();this.shape(x+5,y+5,w-10,h-10,10,null,'rgba(220,188,119,.42)');
  for(let i of [0,1])for(let j of [0,1])this.diamond(x+(i?w-11:11),y+(j?h-11:11),3,'#ffd48b');
 }
 shade(a=.62){this.rect(0,0,this.w,this.h,'rgba(1,13,28,'+a+')');this.block()}
 frame(title,sub,width,height,close){
  const w=Math.min(this.w-56,width),h=Math.min(this.h-32,height);
  const gap=this.w-w,show=this.live&&gap>=222;
  const x=show?(gap+Math.min(gap-56,421))/2:gap/2,y=(this.h-h)/2;
  this.shade(show?.68:.59);
  if(show)this.exhibitAt(this.exhibit,x/2,this.h*.494,Math.min(x*.724,this.h*.515,364));
  this.panel(x,y,w,h);
  const dx=!show&&this.model(this.exhibit,x+49,y+(sub?42:32),sub?55:43)?56:0;
  this.text(title,x+28+dx,y+35,26,C.gold,'left',true,w-105-dx);
  if(sub)this.text(sub,x+28+dx,y+65,15.5,C.soft,'left',false,w-92-dx);
  if(close)this.roundBtn('close','x',x+w-36,y+36,20,close,'关闭');
  this.rule(x+20,y+(sub?84:62),w-40,'#b7965b');
  return {x,y,w,h,cx:x+w/2,top:y+(sub?95:74),bottom:y+h-23}
 }
}
module.exports={Paint,C,TAU,sides,teams,fontFamily,numfont,clock,clamp};
