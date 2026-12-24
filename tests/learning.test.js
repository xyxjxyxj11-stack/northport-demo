'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Journal}=require('../server/study'),{Learner,merge,stats}=require('../src/learner'),B=require('../src/bank');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function platform(){
 const records=new Map();
 return {load:n=>records.get(n),save:(n,v)=>records.set(n,structuredClone(v))};
}
test('duplicate answers do not increase counts. Re-answering a missed question clears the review flag',()=>{
 const k=platform(),z=new Learner(k),q=B.get(191);
 z.record('q-1',191,(q.correct+1)%4,'advanced');z.record('q-1',191,q.correct,'advanced');
 assert.equal(z.summary.total,1);assert.equal(z.summary.missed.length,1);
 z.record('q-2',191,q.correct,'advanced');assert.equal(z.summary.total,2);assert.equal(z.summary.missed.length,0);
 assert.equal(z.summary.byUnit[1].ids.size,1);
 const v=new Learner(k);assert.equal(v.summary.good,1);assert.equal(v.summary.seen,1);
 v.clear();assert.equal((new Learner(k)).summary.total,0)
});
test('two devices merge correctly and two simulated identities stay apart. Older logs cannot undo deletion',async()=>{
 const root=path.resolve(__dirname,'../qa');fs.mkdirSync(root,{recursive:true});
 const directory=fs.mkdtempSync(path.join(root,'test-'));
 const api=async target=>{
  const url=new URL(target);
  assert.equal(url.origin,'https://api.weixin.qq.com');assert.equal(url.pathname,'/sns/jscode2session');
  const code=url.searchParams.get('js_code');
  return {ok:true,json:async()=>code==='bad-code'?{errcode:1}:{openid:code==='test-c'?'mock-user-y':'mock-user-x'}}
 };
 const j=new Journal({directory,api,app:'dummy',secret:'fake',pepper:crypto.randomBytes(30).toString('hex')});
 const v={log:[],clear:false,epoch:0};
 const open=code=>j.sync({...v,open:true,code});
 const a=await open('test-a'),b=await open('test-b'),c=await open('test-c');
 assert.equal(a.scope,b.scope);assert.notEqual(a.scope,c.scope);
 const q=B.get(501),wrong={key:'attempt001',v:B.REV,id:q.id,ts:100,pick:(q.correct+1)%4,mode:'match'};
 const solved={...wrong,ts:200,key:'attempt002',pick:q.correct,mode:'drill'};
 let one=await j.sync({...v,scope:a.scope,log:[wrong],code:'test-a'});
 let two=await j.sync({...v,scope:b.scope,code:'test-b'});assert.equal(stats(two.log).missed[0].id,501);
 assert.equal((await open('test-c')).log.length,0);
 await assert.rejects(j.sync({...v,code:'test-c',scope:a.scope,log:one.log}),/AUTH/);
 let three=await j.sync({...v,scope:b.scope,code:'test-b',log:[wrong,solved]});
 assert.equal(three.log.length,2);assert.equal(stats(three.log).missed.length,0);
 assert.equal((await open('test-a')).log.length,2);
 assert.equal((await j.sync({...v,code:'test-a',scope:a.scope,clear:true})).epoch,1);
 assert.equal((await j.sync({...v,code:'test-b',scope:b.scope,log:[solved]})).log.length,0);
 await assert.rejects(open('bad-code'),/AUTH/);
 await assert.rejects(j.sync({...v,scope:a.scope,log:[{...wrong,pick:4}],code:'test-a'}),/INVALID/);
 for(let f of fs.readdirSync(directory)){
  assert.match(f,/^[0-9a-f]{64}\.json$/);const src=fs.readFileSync(path.join(directory,f),'utf8');
  assert(!/mock-user|test-[abc]|openid|secret/.test(src))
 }
});
test('log merge remains idempotent and bounded for years of practice',()=>{
 let l=Array.from({length:1910},(_,i)=>({key:'T'+i,id:i%1000,ts:i}));
 const first=merge(l,l);assert.equal(first.length,1600);assert.deepEqual(first,merge(first,l.slice(-120)));
});
test('legacy selection, current selection and exhausted 3.0 saves migrate independently',()=>{
 const kit=platform(),all10=Array.from({length:10},(_,id)=>id);
 kit.save('np.course.v2',{units:all10});
 const z=new Learner(kit);assert.deepEqual(z.pref.units,B.ALL);
 z.pref.units=all10;z.profile();assert.deepEqual(new Learner(kit).pref.units,all10);
 const {Client}=require('../src/client'),M=require('../src/sim');
 const sim=M.create(241,1,true),ids=[0,10,20,30];
 sim.players[0].challenges=4;delete sim.players[0].quizWait;delete sim.players[0].streak;
 const answers=ids.map((id,slot)=>({id,slot,pick:1,ok:B.validAnswer(id,1)}));
 z.local({sim,ids,units:[0],answers,roundId:'from3.0',speed:1});
 const c=Object.create(Client.prototype);
 Object.assign(c,{learn:z,pref:z.pref,kit:{sfx(){}}});
 c.startAI(true);
 assert.equal(c.sim.players[0].challenges,4);
 assert.equal(c.ids.length,5);assert.equal(B.unitOf(c.ids[4]),0);
 assert.deepEqual(c.answers,answers);assert.equal(c.roundId,'from3.0');
 assert.ok(M.challenge(c.sim,0,4,true));assert.equal(c.sim.players[0].streak,1);
});
test('stable imported ID persists next to legacy numeric IDs, with a working mistake review',()=>{
 const kit=platform(),z=new Learner(kit),q=B.get(B.UNITS[27].normal[0]);
 z.record('old',31,B.get(31).correct,'match');
 z.record('wrong',q.id,(q.correct+1)%4,'match');
 const resumed=new Learner(kit);
 assert.equal(resumed.summary.missed[0].id,q.id);
 resumed.record('retry',q.id,q.correct,'drill');
 assert.equal(resumed.summary.missed.length,0);
 assert.equal(resumed.summary.byUnit[27].ids.size,1);
 assert.equal(resumed.summary.byUnit[0].ids.size,1);
});
