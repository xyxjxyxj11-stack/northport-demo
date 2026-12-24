'use strict';
const B=require('./bank');
const PROFILE='np.course.v2',LOG='np.log.v3',GAME='np.skirmish.v2',RESUME='np.room.v2';
function save(kit,name,v){try{kit.save(name,v);return true}catch(_){return false}}
function load(kit,name,fallback){try{let v=kit.load(name);if(v!=null)return v}catch(_){}return fallback}
function merge(a,b){
 const m=new Map();
 for(let h of a.concat(b))if(h&&typeof h.key==='string'&&Number.isFinite(h.ts))m.set(h.key,h);
 return Array.from(m.values()).sort((x,y)=>x.ts-y.ts||x.key.localeCompare(y.key)).slice(-1600)
}
function stats(data){
 let byUnit=B.ALL.map(()=>({good:0,n:0,missed:[],ids:new Set()})),good=0;
 let total=0;
 const missed=new Map(),ids=new Set();
 for(let a of data){
  if(!B.has(a.id))continue;
  total++;let u=byUnit[B.unitOf(a.id)];u.n++;u.ids.add(a.id);ids.add(a.id);
  let ok=B.validAnswer(a.id,a.pick);
  if(ok){good++;u.good++;missed.delete(a.id)}else missed.set(a.id,a)
 }
 for(const e of missed.values())byUnit[B.unitOf(e.id)].missed.push(e);
 return {total,good,byUnit,seen:ids.size,missed:[...missed.values()].reverse()};
}
class Learner{
 constructor(kit){
  this.kit=kit;
  this.pref=Object.assign({units:B.ALL.slice(),difficulty:1,quick:true,sound:true,played:0,wins:0,tempo:1,seenTip:false},load(kit,PROFILE,{}));
  // A first-generation "all" preference includes new courses too. Resumed games
  // restore their own unit IDs, independent of this next-game preference.
  if(!this.pref.ial2&&this.pref.units?.length===10&&B.validUnits(this.pref.units)&&this.pref.units.every(id=>id<10))this.pref.units=B.ALL.slice();
  this.pref.ial2=true;
  this.pref.units=B.clean(this.pref.units);
  const saved=load(kit,LOG,{});
  this.log=Array.isArray(saved.log)?saved.log:[];
  this.epoch=saved.epoch||0;this.clearing=saved.clearing||false;
  this.localKey=saved.localKey||Math.random().toString(36).slice(2);
  this.summary=stats(this.log);this.synced=kit.sync?'待同步':kit.guest?'离线体验 · 本机保存':'本机保存';
  this.saved=load(kit,GAME,null);
  this.session=load(kit,RESUME,null);
  this.sync();
 }
 profile(){save(this.kit,PROFILE,this.pref)}
 store(){if(!save(this.kit,LOG,{log:this.log,epoch:this.epoch,clearing:this.clearing,localKey:this.localKey}))this.synced='本机空间不足'}
 local(obj){this.saved=obj;return save(this.kit,GAME,obj)}
 remote(obj){this.session=obj;return save(this.kit,RESUME,obj)}
 record(key,id,pick,mode){
  if(this.log.some(a=>a.key===key))return;
  const ts=Math.max(Date.now(),(this.log[this.log.length-1]?.ts||0)+1);
  this.log=merge(this.log,[{key,id,pick,mode,ts,v:B.REV}]);
  this.summary=stats(this.log);this.store();this.sync()
 }
 clear(){
  this.log=[];this.summary=stats([]);this.clearing=!!this.kit.sync;this.store();this.sync();
 }
 sync(){
  if(!this.kit.sync)return;
  if(this.busy){this.again=true;return}
  this.busy=true;this.synced='同步中';const clearing=this.clearing;
  this.kit.sync({epoch:this.epoch,clear:clearing,log:clearing?[]:this.log.slice()},(err,out)=>{
   this.busy=false;
   if(err||!out||!Array.isArray(out.log)){this.synced='待联网同步'}
   else if(clearing||!this.clearing){
    this.log=out.epoch!==this.epoch&&!clearing?out.log:merge(this.log,out.log);
    this.epoch=out.epoch;this.clearing=false;
    this.summary=stats(this.log);this.synced='微信已同步';this.store();
    if(clearing&&this.log.length)this.again=true;
   }
   if(this.again){this.again=false;this.sync()}
  })
 }
}
module.exports={Learner,merge,stats};
