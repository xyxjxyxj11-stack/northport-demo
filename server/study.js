'use strict';
// A separate, optional learning journal. The room server never needs a real
// name, a WeChat identifier or any login keys to run a match.
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const B=require('../src/bank'),{merge}=require('../src/learner');
function clean(log){
 if(!Array.isArray(log)||log.length>1600)throw Error('INVALID');
 const items=[];
 for(const r of log){
  if(!r||typeof r.key!=='string'||!/^[\w-]{1,90}$/.test(r.key)||!Number.isSafeInteger(r.ts)||r.ts<0||r.ts>Date.now()+86400000
   ||!Number.isInteger(r.id)||r.id<0||r.id>=1000||!Number.isInteger(r.pick)||r.pick<0||r.pick>=4||
   !['match','advanced','drill'].includes(r.mode)||r.v!==B.REV)throw Error('INVALID');
  let {key,ts,pick,id,mode,v}=r;items.push({key,ts,pick,id,mode,v})
 }
 return items
}
class Journal{
 constructor({directory=process.env.STUDY_PATH||path.join(process.cwd(),'.data'),
  app=process.env.WECHAT_APP_ID,secret=process.env.WECHAT_APP_SECRET,pepper=process.env.STUDY_PEPPER,api=fetch}={}){
  this.dir=directory;this.app=app;this.secret=secret;this.pepper=pepper;this.api=api;
  this.enabled=!!(app&&secret&&pepper&&pepper.length>=24)
 }
 async identity(code){
  if(typeof code!=='string'||!/^[a-zA-Z0-9_-]{6,180}$/.test(code))throw Error('AUTH');
  const params=new URLSearchParams({appid:this.app,secret:this.secret,js_code:code,grant_type:'authorization_code'});
  const res=await this.api('https://api.weixin.qq.com/sns/jscode2session?'+params,{signal:AbortSignal.timeout(8500),redirect:'error'});
  if(!res.ok)throw Error('AUTH');
  const data=await res.json();
  if(!data||data.errcode||typeof data.openid!=='string'||data.openid.length<5)throw Error('AUTH');
  return crypto.createHmac('sha256',this.pepper).update(this.app+'\0'+data.openid).digest('hex')
 }
 async sync(body){
  if(!this.enabled)throw Error('OFF');
  if(!body||!Number.isSafeInteger(body.epoch)||body.epoch<0||typeof body.clear!=='boolean')throw Error('INVALID');
  const log=clean(body.log),owner=await this.identity(body.code);
  // A single-process read/merge/atomic replace keeps two devices from
  // overwriting one another after login returns.
  fs.mkdirSync(this.dir,{recursive:true,mode:0o700});
  const scope=owner.slice(0,32),name=path.join(this.dir,owner+'.json');
  let current=fs.existsSync(name)?JSON.parse(fs.readFileSync(name,'utf8')):{epoch:0,log:[]};
  if(body.open===true)return {scope,...current};
  if(body.scope!==scope)throw Error('AUTH');
  if(body.epoch!==current.epoch)return {scope,...current};
  current=body.clear?{epoch:current.epoch+1,log:[]}:{epoch:current.epoch,log:merge(current.log,log)};
  const temp=name+'.part';fs.writeFileSync(temp,JSON.stringify(current),{mode:0o600});fs.renameSync(temp,name);
  return {scope,...current}
 }
}
module.exports={Journal,clean};
