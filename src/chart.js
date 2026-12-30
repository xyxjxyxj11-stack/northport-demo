'use strict';
const M=require('./sim'),{C,teams,sides,clamp,TAU}=require('./paint');
const {board,mapKey,mapCamera,chase,scene,port,craft,gulls,fringe}=require('./archipelago');
const {visualShips}=require('./navigation'),{model}=require('./space');
const lens=require('./lens');
const sea=require('./sea-fx');
const {flatBreaker}=require('./wave-ships');
const {illuminate}=require('./voyage');
const {activity,breeze}=require('./signals');
const {Mesh}=require('./mesh');
function mooring(color,broken){
 const m=new Mesh();
 m.light(.94,()=>{
  if(!broken)m.ring(0,0,0,1.064,.024,color,64);
  else for(let j=0;j<72;j++){
   if(j%18>=12)continue;
   const v=(r,k)=>[r*Math.sin(k*TAU/72),0,r*Math.cos(k*TAU/72)];
   m.face([v(1.151,j),v(1.151,j+1),v(1.119,j+1),v(1.119,j)],color)
  }
 });return m.bake()
}
function compose(a,fx=sea.sample(a)){
 const g=a.sim,t=a.ui.t,nodes=board(a),ships=visualShips(a,nodes);
 const cam=(a.lens.follow!=null&&chase(a,ships,nodes))||mapCamera(a,nodes);
 const s=scene(cam,t,mapKey(a)),bodies=[];
 s.hullTime=fx.still?0:fx.hullTime;
 illuminate(a,s);s.put('fringe',fringe,model());
 for(let i=0;i<nodes.length;i++){
  const v=nodes[i],own=g.ports[i].owner,select=a.hover==='port'+i||a.selected>=0&&(!g.quick||i===a.side||i>=g.players.length);
  const body=bodies[i]=sea.island(s,v,fx.shores[i]);
  port(s,v.landmark??i,v.x,v.z,v.r,own,false,body);
  activity(a,fx.still&&fx.shores[i].active?{...s,time:0}:s,i,body);
  if(own>=0||select){
   const color=select?C.gold:sides[own];
   s.put('ring'+color,()=>mooring(color,false),model(v.x,.009,v.z,v.r),true,true);
   if(select)s.put('target',()=>mooring('#fff4b4',true),model(v.x,.019,v.z,v.r,t*.871),true,true)
  }
 }
 for(const v of ships){
  const {pos,yaw,s:sail,scale}=v;
  const b=fx.ships[sea.slot(sail)],close=a.lens.follow===sail.k&&sail.p===a.side;
  craft(s,sail.p,sail.k,pos.x,pos.z,scale,yaw,b.moving,close,sail.k*2.942+sail.p,b.wave);
  sea.wake(s,v,b,close);
  if(b.moving&&!fx.still)breeze(s,v,g);
  if(sail.p===a.side&&sail.k===a.selected){
   s.put('selected',()=>mooring('#ffce4b',false),model(pos.x,.011,pos.z,scale*1.09),true,true);
   s.put('selDash',()=>mooring('#fff9c9',true),model(pos.x,.016,pos.z,scale*1.11,t*1.59),true,true)
  }
 }
 const trade=[];
 for(let p=0;p<g.players.length;p++){
  const player=g.players[p];
  if(player.out||g.quick||!player.b[2]||player.delivered>=600)continue;
  const a=nodes[p],b=nodes[player.market],side=p?-1:1;
  const at=t=>({x:a.x+(b.x-a.x)*t+Math.sin(t*Math.PI)*side*1.14,z:a.z+(b.z-a.z)*t+Math.sin(t*Math.PI)*.27*side});
  const t=.25+player.trade*.476,pos=at(t),dest=at(t+.062);
  s.put('merchant'+p,()=>require('./vessels').vessel(p,2),model(pos.x,.015,pos.z,.255,Math.atan2(pos.z-dest.z,dest.x-pos.x),0,Math.sin(s.time*1.9)*.036));
  trade.push({player,at,pos})
 }
 gulls(s);
 return {s,cam,ships,nodes,bodies,trade}
}
function plot(u,cam,sample,start,stop,ink,w,selected=false,still=false){
 const c=u.c,pts=[];
 for(let i=0;i<=28;i++){
  const v=sample(start+(stop-start)*i/28),p=cam.project(v.x,.025,v.z);
  if(p.depth>.33)pts.push(p.x,p.y)
 }
 if(pts.length<4)return;
 c.save();
 if(selected)u.path(pts,null,'rgba(2,37,56,.75)',w+3,false);
 if(c.setLineDash){c.setLineDash(selected?[10,7]:[4,7]);c.lineDashOffset=still?0:-(u.t*19)%(selected?17:11)}
 u.path(pts,null,ink,w,false);c.restore();
 if(selected&&pts.length>6){
  const j=Math.floor(pts.length*.315)*2,dx=pts[j+2]-pts[j],dy=pts[j+3]-pts[j+1];
  if(Math.hypot(dx,dy)>2.2){
   c.save();c.translate(pts[j],pts[j+1]);c.rotate(Math.atan2(dy,dx));
   u.path([-8,-8,10,0,-8,8,-4,0],ink,'#083852',1.8);c.restore()
  }
 }
}
function ports(a,b,v){
 const {cam,nodes}=v,g=a.sim,u=a.ui;
 const data=nodes.map((n,i)=>{
  const base=cam.project(n.x,0,n.z),peak=cam.project(n.x,n.height,n.z),rad=base.scale*n.r;
  const low=base.y+rad*Math.sin(cam.pitch)*1.06;
  return {i,n,base,peak,rad,low}
 }).sort((a,b)=>b.base.depth-a.base.depth);
 for(const {i,n,base,peak,rad,low} of data){
  if(base.depth<.7||a.lens.follow!=null&&base.depth<cam.dist*.78||base.x+rad<0||base.x-rad>u.w||low<0||peak.y>u.h)continue;
  const s=g.ports[i],own=s.owner,p=M.nodes(g)[i],isPort=p.type==='base',isKey=p.type==='key';
  const focus=a.hover==='port'+i,chosen=a.selected>=0&&(!g.quick||i===a.side||i>=g.players.length);
  const color=sides[own<0?3:own],team=teams[own<0?3:own];
  const width=isPort?114:isKey?104:88,h=28;
  const x=base.x,y=base.y,lx=x-width/2,ly=low-4;
  const contest=sea.disputed(s),progress=isPort?M.siegeAt(g,i)/30:0;
  if(i===M.keyStart(g)){
   const body=v.bodies[i],q=cam.project(body.x,n.r*1.316,body.z-.098*n.r);
   u.glow(q.x,q.y,rad*(.223+.034*Math.sin(u.t*2.14)),'rgba(255,221,106,.82)');
   u.dot(q.x,q.y,Math.max(1.4,rad*.031),'#fffcd3')
  }
  const hitL=x-Math.max(width*.5,rad*.948),hitT=Math.min(y-rad*.53,peak.y)-4;
  u.hit('port'+i,hitL,hitT,(x-hitL)*2,ly+h-hitT+3,()=>a.move(i),p.name+' · '+(g.quick?isPort?'主港':'点岛派船':p.benefit));
  u.shape(lx,ly+2,width,h,6,'rgba(4,21,34,.52)');
  u.shape(lx,ly,width,h,6,u.color(ly,h,team,'#082338'),focus||chosen?C.gold:color,focus?2:1.3);
  if(isPort||isKey)u.sym(isPort?'anchor':'flag',lx+17,ly+14,17,own===-1?C.gold:color);else u.icon(0,lx+16,ly+14,18);
  u.text(isPort&&g.players[i].out?'已撤离':p.name,x+8,ly+14,16.5,'#fff9e8');
  if(s.cap>0||progress>0)u.bar(lx+1,ly+h+2,width-2,7,Math.max(s.cap,progress),sides[isPort?M.besieger(g,i):s.by]);
  if(isPort&&g.players[i].build&&!g.quick){
   const pr=g.players[i].build,ty=peak.y-6;
   u.round(x-56,ty-14,112,27,10,'rgba(4,29,47,.94)','#d1af70');
   u.text(M.BUILDS[pr.i].name+' '+Math.ceil(pr.left)+'s',x,ty-2,14,C.gold);
   u.bar(x-45,ty+8,90,5,1-pr.left/pr.full,C.gold)
  }
  if(g.supply.node===i){
   let tx=x-rad*.65,ty=peak.y+11+Math.sin(u.t*2)*2;
   u.glow(tx,ty,28,'rgba(255,191,59,.7)');u.round(tx-30,ty-12,60,24,12,'#53361a','#ffd47b',1.3);
   u.icon(0,tx-16,ty,22);u.text(Math.max(0,Math.ceil(g.supply.end-g.t))+'s',tx+10,ty,13.5,'#fff2bc')
  }
  if(contest||progress>0||s.cap>0){
   const text=contest?'争夺中':progress>0?'占领 '+Math.ceil(30*(1-progress))+'s':Math.floor(s.cap*100)+'%';
   const width=progress>0?103:65;
   u.round(x-width/2,y-16,width,27,12,contest||progress>0?'#902d20':'#09223c',contest||progress>0?'#ffc998':sides[s.by],1.4);
   u.text(text,x,y-2,15,C.text)
  }
  if(focus&&!g.quick){
   const tip=isPort?g.t<600?'保护至 10:00':'驻守 30 秒':p.benefit;
   const ty=ly+48>b.bottom-10?peak.y-13:ly+48;
   u.round(x-84,ty-13,168,26,8,'#042033','#d4c090');u.text(tip,x,ty,14,C.gold)
  }
 }
}
function flotilla(a,v){
 const {cam,ships}=v,u=a.ui,labels=[],badge=clamp(1/(a.scalex||1),1,1.29);
 for(const row of ships){
  const {pos,scale,s}=row,base=cam.project(pos.x,0,pos.z);
  const r=base.scale*scale,selected=s.p===a.side&&a.selected===s.k;
  if(base.depth<.4||base.x<-r||base.x>u.w+r||base.y<0||base.y>u.h+2*r)continue;
  const k=s.k,p=s.p,me=p===a.side,size=clamp(r*1.04,24,67);
  const x=base.x,y=base.y,px=x-size*.67,py=y-size*1.31;
  labels.push({x,y,size,px,py,k,p,me,selected,s,r})
 }
 // Badges stay readable even when two fleets pass close together.
 for(let i=0;i<labels.length;i++){
  const l=labels[i];
  for(let j=0;j<i;j++){
   const b=labels[j];if(Math.hypot(l.px-b.px,l.py-b.py)<24*badge){l.px=l.x+.71*l.size;l.py-=3}
  }
  const {x,y,size,px,py,k,p,me,selected,s,r}=l;
  const bw=size*1.39;
  u.dot(px,py,11.6*badge,selected?'#965307':teams[p],selected?'#fff1aa':sides[p],1.9*badge);
  u.text(k+1,px,py+.4,14*badge);
  u.bar(x-bw/2,y+size*.356,bw,5.4,s.hp/100,s.hp<25?'#ff7051':sides[p]);
  if(me){
   const w=Math.max(49,size*1.67),h=Math.max(54,size*1.69);
   const label=M.FLEET[k]+' · 选择';
   u.hit('fleet'+k,x-w/2,y-h*.891,w,h,()=>a.select(k),label)
  }
 }
}
function courses(a,cam,ships,still){
 for(const t of ships){
  if(t.path&&t.t<.935){
   const own=t.s.p===a.side,selected=own&&a.selected===t.s.k;
   const col=own?(selected?'#ffe486':'rgba(219,251,255,.89)'):t.s.p===2?'#e3b8ff':t.s.p===0?'#9fe0ff':'rgba(255,185,133,.88)';
   plot(a.ui,cam,t.path.sample,Math.min(1,t.t+.31/t.path.length),1,col,selected?4.1:2.31,selected,still)
  }
 }
}
function flatFleet(a,b){
 // Project the same obstacle-aware routes in chart pixels. Keep a separate
 // cache so a lost/restored WebGL context cannot mix two coordinate systems.
 // Foreshortened islands leave a channel for four ships between the
 // vertically stacked lighthouse, observatory and mill in classic mode.
 const scale=b.unit*.45,depth=scale*.85;
 const nodes=b.points.map(p=>({x:p.x/scale,z:p.y/depth,r:p.size*.535/scale}));
 const lens=a.lens;
 if(!lens.flat||lens.flat.w!==a.ui.w||lens.flat.h!==a.ui.h){
  lens.flat={w:a.ui.w,h:a.ui.h,fleet:[],stamp:null}
 }
 const ships=visualShips({sim:a.sim,lens:lens.flat,time:a.time,netPlay:a.netPlay,speed:a.speed},nodes);
 const cam={project:(x,y,z)=>({x:x*scale,y:z*depth,depth:1})};
 const units=[];
 for(const boat of ships){
  const {s,pos,yaw}=boat,fx=b.sea.ships[sea.slot(s)];
  const x=pos.x*scale,y=pos.z*depth,z=b.unit*(s.k%2===0?.45:.54);
  const waterY=y+(fx.still?0:1.6*Math.sin(b.sea.hullTime*2.7+s.k+3*s.p));
  const face=s.face===-1?-1:1,wave=fx.wave;
  sea.flatWake(a.ui,fx,x,waterY+z*.23,z,Math.cos(yaw)*scale,-Math.sin(yaw)*depth);
  if(wave)flatBreaker(a.ui,x,waterY+z*.25,z,face,wave);
  const sy=wave?waterY-wave.lift*z*.55:waterY,roll=wave?.pitch?-face*wave.pitch:0;
  units.push({s,x,y,z,sy,roll,waterY})
 }
 courses(a,cam,ships,b.sea.still);
 return units
}
function map(a,b){
 b.sea=sea.sample(a);
 if(a.disable3d||!a.kit.surface)return false;
 const view=compose(a,b.sea);if(!lens.display(a,view.s))return false;
 const {cam,ships,trade}=view,u=a.ui;
 a.cam=cam;a.map=view;
 if(a.overlay)return true;
 for(let {player,pos,at} of trade){
  plot(u,cam,at,.22,.765,player.block?'#ff8159':'#ffda77',1.96);
  if(player.block){let pt=cam.project(pos.x,.55,pos.z);u.dot(pt.x,pt.y,11,'#ac331e',C.gold);u.text('!',pt.x,pt.y,16)}
 }
 courses(a,cam,ships,b.sea.still);
 ports(a,b,view);flotilla(a,view);
 return true
}
function controls(a,b){
 const u=a.ui,v=a.lens,t=a.top,g=a.sim;
 const k=clamp(1/(a.scalex||1),1,1.25),pad=28*k,right=u.w-b.margin-pad;
 const x=b.margin+pad,y=t+(g.quick?102:103)+25*(k-1),following=v.follow!=null,dim=v.zoom>1.04||following,turned=dim||Math.abs(v.yaw)>.01||Math.abs(v.tilt)>.01;
 const circle=(id,x,y,fn,txt)=>{
  const on=a.hover===id||a.down?.id===id;
  u.dot(x,y+2,22*k,'rgba(0,19,38,.36)');
  u.dot(x,y,22*k,on?'#20728f':'rgba(4,32,51,.86)',on?'#ffedb6':'#b8d8d9',1.3*k);
  u.hit(id,x-25*k,y-25*k,50*k,50*k,fn,txt)
 };
 circle('compass',x,y,()=>{lens.reset(a);a.toast('海图已复位','normal',1)},'复位 3D 视角');
 const c=u.c;c.save();c.translate(x,y);c.scale(k,k);c.rotate(-a.cam.yaw);
 u.path([0,-16,6,4,0,1,-6,4],'#ff7751');
 u.path([0,16,-6,-4,0,-1,6,-4],'#effbff');
 u.dot(0,0,2.8,'#fff0ae');c.restore();
 if(turned)u.arc(x,y,19*k,.78,C.gold,1.6*k,-1.7);
 const target=()=>{
  const n=a.map?.ships.find(k=>k.s.p===a.side&&k.s.k===a.selected);
  if(n)return {...n.pos,height:.26};
  const focus=v.lastPort??a.side,point=a.map?.nodes[focus];
  if(!point)return null;
  const x=point.x+(focus<2?(focus===0?.82:-.82):0);
  return {x,z:point.z,height:point.height*.341}
 };
 circle('zoom',right,y,()=>{
  if(following){lens.reset(a);return}
  if(dim){lens.zoom(a,1);return}
  lens.zoom(a,1.94,undefined,undefined,target());
  a.toast('拖动平移 · 点减号看全图','normal',1.62)
 },dim?'缩小海图':'放大海图');
 const fy=y+57*k;
 circle('follow',right,fy,()=>{
  if(following){lens.reset(a);return}
  const ships=a.map?.ships.filter(row=>row.s.p===a.side)||[];
  const pick=ships.find(row=>row.s.k===a.selected)||ships.find(row=>row.s.k===v.lastShip)||ships.find(row=>row.s.at<0)||ships[0];
  if(!pick){a.toast('舰队正在整备');return}
  lens.reset(a);v.follow=pick.s.k;a.toast('跟随第 '+(v.follow+1)+' 队  ·  再点一次返回全图','normal',1.81)
 },following?'返回全图':'跟随舰队');
 c.save();c.translate(right,fy);c.scale(k,k);
 if(following){
  u.dot(0,0,19.5,null,C.gold,2);u.sym('back',0,0,26,C.gold)
 }else{
  u.path([-14,4,14,4,8,11,-8,11],C.gold);
  u.path([-1,-15,-1,1,-11,1],C.text);
  u.path([2,-11,11,1,2,1],C.aqua)
 }
 c.restore();c.save();c.translate(right,y);c.scale(k,k);
 u.dot(-2,-2,9.7,null,C.text,2.5);u.line(5,5,12,12,C.text,3);
 u.line(-7,-2,3,-2,C.text,2.1);if(!dim)u.line(-2,-7,-2,3,C.text,2.1);
 c.restore()
}
module.exports={map,controls,compose,flatFleet};
