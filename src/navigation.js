'use strict';
const M=require('./sim'),{clamp,TAU}=require('./space');
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
function berth(s,i,nodes,ships){
 const at=nodes[i],group=ships.filter(v=>v.p===s.p&&!v.back&&v.dest===i);
 const offset=group.findIndex(v=>v.k===s.k)-(group.length-1)*.5;
 if(nodes.length===6||nodes.length===9){
  // Separate mooring arcs keep three teams readable on the same coast.
  // Split the southern home into port and starboard berths: a northern
  // mooring would hide its entire fleet behind the two main towers.
  if(i===2&&s.p===2){
   const j=group.findIndex(v=>v.k===s.k),a=(j<2?-.17:.48),r=at.r+.51;
   return {x:at.x+(j%2?1:-1)*Math.cos(a)*r,z:at.z+Math.sin(a)*r}
  }
  const heading=[-2.55,-.59,Math.PI/2][s.p]+(i===s.p?Math.PI:0);
  const angle=heading+offset*(i===s.p?.586:.423),d=at.r+.46;
  return {x:at.x+Math.cos(angle)*d,z:at.z+Math.sin(angle)*d}
 }
 const dir=i===0?1:i===1?-1:s.p===0?-1:1;
 const angle=offset*(i<2?.761:.816),d=at.r+.47;
 return {x:at.x+dir*Math.cos(angle)*d,z:at.z+Math.sin(angle)*d-(i<2?.076:0)}
}
function distanceFromSegment(a,b,p){
 const dx=b.x-a.x,dz=b.z-a.z;
 const u=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
 return Math.hypot(a.x+dx*u-p.x,a.z+dz*u-p.z)
}
function clear(a,b,ports){
 return !ports.some(p=>distanceFromSegment(a,b,p)<p.r+.196)
}
// Sailing paths follow clear water. Only rendering uses this graph, the
// server still determines arrival, morale, captures and answer rewards.
function sailPath(a,b,ports){
 const candidates=[a,b];
 let chain;
 if(clear(a,b,ports))chain=[a,b];
 else{
  for(let p of ports)for(let n=0;n<16;n++){
   let ang=n*TAU/16;
   candidates.push({x:p.x+(p.r+.267)*Math.cos(ang),z:p.z+(p.r+.267)*Math.sin(ang)})
  }
  const cost=candidates.map(()=>Infinity),previous=[],used=[];cost[0]=0;
  for(let step=0;step<candidates.length;step++){
   let id=-1;
   for(let k=0;k<cost.length;k++)if(!used[k]&&cost[k]<(id<0?Infinity:cost[id]))id=k;
   if(id<0||id===1)break;
   used[id]=true;
   for(let k=1;k<candidates.length;k++){
    if(used[k])continue;
    const u=candidates[id],v=candidates[k],alt=cost[id]+distance(u,v);
    if(alt<cost[k]&&clear(u,v,ports)){cost[k]=alt;previous[k]=id}
   }
  }
  chain=[b];let id=1;
  while(previous[id]>0){id=previous[id];chain.unshift(candidates[id])}
  chain.unshift(a)
 }
 const cum=[0];for(let i=1;i<chain.length;i++)cum.push(cum[i-1]+distance(chain[i],chain[i-1]));
 const length=cum[cum.length-1]||.001;
 function sample(t){
  const q=length*clamp(t,0,1);
  let i=1;while(i<cum.length-1&&cum[i]<q)i++;
  return mix(chain[i-1],chain[i],(q-cum[i-1])/(cum[i]-cum[i-1]||.001))
 }
 return {sample,length,chain}
}
function legalWater(v,nodes){
 for(const n of nodes){
  const d=distance(n,v),t=n.r+.286;
  if(d<t){const dx=d>.001?(v.x-n.x)/d:1,dz=d>.001?(v.z-n.z)/d:0;v={x:n.x+t*dx,z:n.z+t*dz}}
 }
 return v
}
function heading(a,b){return Math.atan2(a.z-b.z,b.x-a.x)}
function interpolateAngle(a,b,t){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t}
function visualShips(a,nodes){
 const g=a.sim,ports=M.nodes(g),result=[];
 const memo=a.lens.fleet,prevTime=a.lens.stamp||a.time;
 const dt=clamp(a.time-prevTime,0,.35);a.lens.stamp=a.time;
 for(const s of g.ships){
  const id=s.p*4+s.k;
  if(s.back>0){delete memo[id];continue}
  const old=memo[id],isMoving=s.at<0,target=berth(s,s.dest,nodes,g.ships);
  const d=M.travel(g,s,ports[s.dest]);
  let yaw=s.p===0?-.33:s.p===2?Math.PI*.5:Math.PI+.33,pos=target,path,t=1,left=0;
  if(isMoving){
   if(old?.path&&old.dest===s.dest&&distance(old.target,target)<.08){path=old.path;left=old.left}
   else{
    const frac=(s.x-ports[0].x)/(ports[1].x-ports[0].x),dp=ports[4].y-ports[2].y;
    const actual=legalWater({x:nodes[0].x+(nodes[1].x-nodes[0].x)*frac,z:nodes[2].z+(nodes[4].z-nodes[2].z)*(s.y-ports[2].y)/dp},nodes);
    path=sailPath(old?.pos||actual,target,nodes);left=d||.0001;
   }
   // Interpolate the fixed 200 ms simulation steps for local and network play.
   const raw=clamp(1-d/left,0,1),last=old?.path===path?old.t:0;
   t=last+(raw-last)*(1-Math.exp(-dt*(a.netPlay?14:11*(a.speed||1))));
   pos=path.sample(t);
   if(path.length>.09)yaw=heading(path.sample(t-.042),path.sample(t+.047))
  }else if(old&&distance(old.pos,target)>.005){
   pos=legalWater(mix(old.pos,target,1-Math.exp(-dt*7)),nodes)
  }
  if(old)yaw=interpolateAngle(old.yaw,yaw,1-Math.exp(-dt*5.7));
  const ship={s,pos,yaw,target,path,t,left,dest:s.dest,scale:(g.quick?.356:.293)*(M.trio(g)?.911:1)*(s.k%2===1?1.112:.949)};
  memo[id]=ship;result.push(ship)
 }
 return result
}
module.exports={berth,sailPath,visualShips,distanceFromSegment,legalWater};
