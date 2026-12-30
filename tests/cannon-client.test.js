'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {Client} = require('../src/client'), M = require('../src/sim'), {lens} = require('../src/lens');

function client(netPlay = false) {
 const sim = M.create(812, -1, true);
 for(let i=0;i<10;i++) M.challenge(sim,0,i,true);
 const a = Object.assign(Object.create(Client.prototype), {
  view:'battle', sim, lens:lens(), side:0, netPlay, kit:{sfx(){}}, pref:{sound:false},
  room:'test', roundId:'same', answers:[], latest:0, indicators:[], time:0, speed:1, saves:[], sent:[],
  learn:{local(save){a.saves.push(structuredClone(save))}},
  net:{seq:6,cmd(value){a.sent.push(value);this.seq++;return true}},
  paint(){}, ui:{zones:[]}, overlay:''
 });
 a.ui.zones.push({id:'cannon',fn:()=>a.startAim()},{id:'cannonFire',fn:()=>a.fireCannon(a.aim.x,a.aim.y)});
 return a
}
test('aim is private and cancel restores the previous camera without spending anything',()=>{
 for(const key of ['Escape',' ']){
  const a=client(true);
  Object.assign(a.lens,{yaw:.5,tilt:.2,zoom:1.9,follow:1,heading:-2,x:.03,z:.12,height:.24,level:2});
  const old=structuredClone(a.lens);
  a.key('C');assert.deepEqual(a.aim,{});assert.equal(a.lens.follow,null);
  a.key('Enter');assert.equal(a.sent.length,0);
  a.aim={x:.3,y:.6};a.key('w');a.key('q');a.key('1');a.key(key);
  assert.deepEqual(a.lens,old);assert(!a.aim);assert.equal(a.sent.length,0);
  assert.equal(a.sim.players[0].shells,1);
 }
});
test('stale, invalid, modal and disconnected inputs never authorize a strike',()=>{
 const a=client(true);
 for(const state of [{hidden:true},{offline:true},{pending:'join'},{pendingAnswer:true},
  {status:{paused:true}},{waitSeaFrame:true},{pendingCannon:1},{overlay:'quiz'},{view:'home'}]){
  const b=client(true);Object.assign(b,state);b.startAim();assert(!b.aim);
  b.aim={x:.2,y:.8};b.fireCannon(.2,.8);assert.equal(b.sent.length,0)
 }
 a.startAim();a.aim={x:.5,y:.4};a.fireCannon(.3,.4);
 for(const x of [Infinity, NaN, -.1,1.1,'1',null,undefined]){a.aim={x,y:.4};a.fireCannon(x,.4)}
 assert.equal(a.sent.length,0);
 a.sim.players[0].shells=0;a.aim={x:.5,y:.4};a.fireCannon(.5,.4);assert.equal(a.sent.length,0);
});
test('the acknowledgement is needed before rearming and a resume discards stale previews',()=>{
 const a=client(true);
 a.key('c');a.aim={x:.15,y:.7};a.key('Enter');
 assert.deepEqual(a.sent,[{kind:'cannon',x:.15,y:.7}]);assert.equal(a.pendingCannon,7);
 a.key('Enter');a.startAim();assert(!a.aim);
 const frame=ack=>a.remoteFrame({id:a.roundId, state:structuredClone(a.sim),net:{},ack,answers:[]});
 frame(6);a.startAim();assert(!a.aim);assert.equal(a.pendingCannon,7);
 frame(7);a.startAim();assert(a.aim);assert.equal(a.pendingCannon,0);
 a.waitSeaFrame=true;frame(7);assert(!a.aim);assert(!a.aimView);assert.equal(a.sent.length,1)
});
test('solo confirmation checkpoints only the committed shot and never repeats on resume',()=>{
 const a=client(),goal=M.nodes(a.sim)[1];a.startAim();a.aim={x:goal.x,y:goal.y};
 a.key('Enter');a.key('Enter');
 assert.equal(a.saves.length,1);assert.equal(a.sim.players[0].shells,0);assert(!a.aim);
 const saved=a.saves[0];assert(!('aim' in saved));assert.equal(saved.sim.players[0].shot.until,3);
 for(let i=0;i<15;i++)M.step(saved.sim);
 const impact=saved.sim.players[0].impact;assert(impact.k>=0);assert.equal(impact.at,3);
 for(let i=0;i<20;i++)M.step(saved.sim);
 assert.deepEqual(saved.sim.players[0].impact,impact);assert(!saved.sim.players[0].shot);
});
