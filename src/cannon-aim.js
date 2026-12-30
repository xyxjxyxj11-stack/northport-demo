'use strict';
const M=require('./sim'),{C,TAU,clamp,sides}=require('./paint');
const {RADIUS,FLIGHT,validAim}=require('./cannon');
const latitude=M.dist({x:0,y:0},{x:0,y:1});
const ink='#061d30',gold='#ffde83',ivory='#fff9d8';

// Keep the entire shot, including its distance ticks and blast rim, in the
// simulation's chart. Never lock onto a ship or an old screen coordinate.
function chart(a,b){
 if(!a.cam||!a.map){
  const top=b.top+(M.trio(a.sim)?.147*b.mh:0),height=b.mh*(M.trio(a.sim)?.734:1);
  return {screen:(x,y)=>({x:b.margin+x*b.inner,y:top+y*height}),
   point:(x,y)=>({x:(x-b.margin)/b.inner,y:(y-top)/height})}
 }
 const p=M.nodes(a.sim),n=a.map.nodes,{project,sea}=a.cam;
 const dx=(n[1].x-n[0].x)/(p[1].x-p[0].x),dz=(n[4].z-n[2].z)/(p[4].y-p[2].y);
 const west=n[0].x-p[0].x*dx,north=n[2].z-p[2].y*dz;
 // In classic mode the lighthouse and mill are offset in opposite
 // directions. Interpolate the offset to zero at the two markets and on
 // the centre latitude. Swapping the two pivots gives the exact inverse.
 function warp(x,y,inverse){
  if(a.sim.quick||M.trio(a.sim)||x<=p[5].x||x>=p[6].x)return x;
  const i=y<p[3].y?2:4,v=p[i].x,t=clamp((y-p[3].y)/(p[i].y-p[3].y),0,1);
  const w=v+t*((n[i].x-west)/dx-v),from=inverse?w:v,to=inverse?v:w;
  const edge=x<from?p[5].x:p[6].x;
  return edge+(x-edge)*(to-edge)/(from-edge)
 }
 return {
  screen(x,y){return project(west+warp(x,y,false)*dx,0,north+y*dz)},
  point(x,y){const [u,,z]=sea(x,y),v=(z-north)/dz;return {x:warp((u-west)/dx,v,true),y:v}}
 }
}
function project(a,b,x,y){return chart(a,b).screen(x,y)}

function enemies(a,b){
 const result=[];
 if(a.cam&&a.map){
  for(const {s,pos,scale} of a.map.ships){
   if(s.p===a.side||s.back)continue;
   const lift=b.sea?.ships[s.p*4+s.k]?.wave?.lift||0;
   const v=a.cam.project(pos.x,lift*scale,pos.z),r=scale*v.scale;
   result.push({s,x:v.x,y:v.y-r*.42,r:Math.max(16,r)})
  }
 }else{
  for(const {s,x,sy,z} of b.units||[]){
   if(s.p!==a.side&&!s.back)result.push({s,x,y:sy-z*.1,r:z*.5})
  }
 }
 return result
}
// The fleet's visible berth sits beside the island. The actual defenders
// all occupy its centre. A tap on a moving hull samples just this frame.
function locate(a,b,map,ports,ships){
 const x=a.cursorX-(a.waveTransform?.tx||0),y=a.cursorY-(a.waveTransform?.ty||0);
 if(!Number.isFinite(x)||!Number.isFinite(y))return null;
 const nodes=M.nodes(a.sim);
 const at=i=>({x:nodes[i].x,y:nodes[i].y,port:i});
 for(const {s,marker} of ships){
  if(marker&&Math.hypot(x-marker.x,y-marker.y)<11)return {x:s.x,y:s.y}
 }
 let boat=null,nearest=1;
 for(const v of ships){
  const d=Math.hypot(x-v.x,y-v.y)/v.r;
  if(d<nearest){boat=v.s;nearest=d}
 }
 if(boat)return boat.at>=0?at(boat.at):{x:boat.x,y:boat.y};
 for(const z of ports){
  const i=Number(z.id.slice(4)),n=nodes[i],c=map.screen(n.x,n.y);
  const label=z.y+z.h-(a.cam?31:28);
  if(y>=label&&y<=z.y+z.h&&Math.abs(x-c.x)<(i<2?57:i<5?54:44))return at(i);
  const rx=a.cam?z.w*.49:b.points[i].size*.48;
  const ry=y<c.y?c.y-z.y:label-c.y;
  if(Math.hypot((x-c.x)/rx,(y-c.y)/ry)<=1)return at(i)
 }
 const p=map.point(x,y);
 return {x:clamp(p.x,0,1),y:clamp(p.y,0,1)}
}

function cross(u,x,y,r,col){
 for(let i=0;i<4;i++){
  const t=i*TAU/4,dx=Math.cos(t),dy=Math.sin(t);
  u.arc(x,y,r*.71,.141,ink,4,t+.34);u.arc(x,y,r*.71,.141,col,2,t+.34);
  const line=[x+dx*r*.39,y+dy*r*.39,x+dx*r,y+dy*r];
  u.line(...line,ink,5);u.line(...line,col,2.3)
 }
 u.dot(x,y,3.3,col,ink,1.5)
}
function sight(a,map,goal,home,d){
 const u=a.ui,o=map.screen(home.x,home.y),c=map.screen(goal.x,goal.y);
 const k=clamp(1/(a.scalex||1),1,1.25),rim=[];
 for(let j=0;j<64;j++){
  const t=TAU*j/64,v=map.screen(goal.x+RADIUS*Math.cos(t),goal.y+RADIUS*Math.sin(t)/latitude);
  rim.push(v.x,v.y)
 }
 if(d>RADIUS){
  let prev=o;
  // Each full division on the bearing line spans one tenth of the chart.
  for(let i=1;i<=Math.ceil(d*10);i++){
   const t=Math.min(1,i/(d*10)),p=map.screen(home.x+(goal.x-home.x)*t,home.y+(goal.y-home.y)*t);
   u.line(prev.x,prev.y,p.x,p.y,'rgba(3,22,39,.77)',3.5);
   u.line(prev.x,prev.y,p.x,p.y,gold,1.45);
   if(t<1){
    const ang=Math.atan2(p.y-prev.y,p.x-prev.x),dx=5*k*Math.sin(ang),dy=5*k*Math.cos(ang);
    u.line(p.x-dx,p.y+dy,p.x+dx,p.y-dy,ink,4.2);u.line(p.x-dx,p.y+dy,p.x+dx,p.y-dy,ivory,2.2)
   }
   prev=p
  }
  u.dot(o.x,o.y,5,gold,ink,2)
 }
 u.path(rim,'rgba(247,96,29,.25)',ink,6);
 u.path(rim,null,gold,3);
 for(let i=0;i<rim.length;i+=32){
  const x=rim[i],y=rim[i+1],ang=Math.atan2(y-c.y,x-c.x),dx=k*Math.cos(ang),dy=k*Math.sin(ang);
  u.path([x,y,x+10*dx-5*dy,y+10*dy+5*dx,x+10*dx+5*dy,y+10*dy-5*dx],'#ffb43e',ink,1.6)
 }
 u.dot(c.x,c.y,11*k,'rgba(4,28,46,.55)');
 cross(u,c.x,c.y,17*k,ivory)
}

function draw(a,b){
 const u=a.ui,g=a.sim,map=chart(a,b),ships=enemies(a,b);
 // Keep the rendered island labels for picking, discard the move commands.
 // Capture the original cam.sea before wave-view.finish wraps it for drags.
 const ports=u.zones.filter(z=>/^port\d+$/.test(z.id));
 u.block();
 const k=clamp(1/(a.scalex||1),1,1.23),w=u.w,h=u.h,cx=w/2;
 // Leave the wave translation intact. Keep the text inside its foamy rim
 // and above the incoming-fire alert, even on screens without safe insets.
 const foam=clamp(a.waveTransform?.foam||0,0,1),inset=foam*Math.max(0,32-a.top);
 const top=a.top+6+inset,banner=56-inset/2,seaTop=top+banner+2;
 const ht=Math.max(64,42/(a.scalex||1)),by=h-a.bottom-15-foam*Math.max(0,25-a.bottom)-ht;
 const choose=()=>locate(a,b,map,ports,ships);
 u.hit('cannonAim',b.margin,seaTop,b.inner,by-seaTop,()=>{
  const pos=choose();
  if(a.aim&&pos&&validAim(pos.x,pos.y))a.aim=pos
 },'点海图选择落点');
 const choice=a.aim,selected=validAim(choice.x,choice.y);
 for(const v of ships)if(v.s.at<0)v.marker=map.screen(v.s.x,v.s.y);
 const goal=u.down==='cannonAim'?choose():selected?choice:null;
 const home=M.nodes(g)[a.side],d=goal?M.dist(goal,home):0;
 // Navigation animates curved lanes around islands. Mark the current
 // simulation positions of moving ships without projecting their course.
 for(const {marker:pos,x,y,s} of ships){
  const color=sides[s.p];
  if(!pos)continue;
  if(Math.hypot(x-pos.x,y-pos.y)>15){
   u.line(x,y,pos.x,pos.y,ink,3);u.line(x,y,pos.x,pos.y,color,1.6)
  }
  u.diamond(pos.x,pos.y,8*k,color,ink);u.diamond(pos.x,pos.y,4*k,ink,ivory)
 }
 if(goal)sight(a,map,goal,home,d);

 const extra=a.extra||0,tw=Math.min(468*k,b.inner-extra),tx=Math.min(cx-tw/2,w-b.margin-extra-tw),ty=top+banner/2;
 u.rect(0,0,w,seaTop+18,u.color(0,seaTop+18,'rgba(1,15,30,.84)','rgba(3,25,44,0)'));
 u.shape(tx,top,tw,banner,13,u.color(top,banner,'#183f54','#052239'),'#deb770',1.6);
 cross(u,tx+32,ty,Math.min(18,banner*.38),gold);
 u.text('预判炮击',tx+60,ty,21*k,C.gold,'left',true,tw*.23);
 const sep=tx+tw*.36;u.line(sep,ty-14,sep,ty+14,'#8f997e');
 u.text(FLIGHT+' 秒后落弹 · 对手看不到落点',(sep+tx+tw)/2,ty,18*k,C.text,'center',true,tw*.59);

 const width=Math.min(b.inner-14,844*k),left=cx-width/2,cancel=width*.183,fire=width*.223;
 const start=left+cancel,end=left+width-fire,mid=(start+end)/2,limit=end-start-24;
 u.rect(0,by-25,w,h-by+25,u.color(by-25,ht+40,'rgba(3,25,44,0)','rgba(4,23,38,.91)','#03182a'));
 u.shape(start-12,by+2,end-start+24,ht,9,'rgba(5,30,49,.94)','#7596a4');
 const dir=goal?(Math.round(Math.atan2(goal.x-home.x,(home.y-goal.y)*latitude)*360/TAU)+360)%360:0;
 const place=goal?.port!=null?M.nodes(g)[goal.port].name:'海面';
 const summary=goal?place+'  ·  距港 '+(d*10).toFixed(1)+' 格'+(d?'  ·  方位 '+dir+'°':''):'点海图，预判敌舰 '+FLIGHT+' 秒后的位置';
 u.text(summary,mid,by+ht*.34,20*k,goal?gold:C.text,'center',true,limit);
 const hint=goal?'点海图可重选  ·  最多击沉圈内 1 艘敌舰':ships.some(v=>v.marker)?
  '菱形标出敌舰现位  ·  驻舰按岛心判定':'点岛瞄准驻舰  ·  一炮最多击沉 1 艘敌舰';
 u.text(hint,mid,by+ht*.72,17.2*k,C.soft,'center',false,limit);
 u.button('cannonCancel','取消',left,by,cancel,ht,()=>a.cancelAim(),{sym:'x',size:20*k});
 u.button('cannonFire','确认开炮',end,by,fire,ht,selected?()=>a.fireCannon(choice.x,choice.y):null,{gold:selected,muted:!selected,size:21*k})
}
module.exports={draw,project};
