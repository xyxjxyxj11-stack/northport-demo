'use strict';
const M=require('../src/sim'),assert=require('node:assert/strict'),test=require('node:test');
const run=(g,n)=>{for(let j=0;j<Math.round(n*5);j++)M.step(g);return g};
test('classic construction, production and research work without a question',()=>{
 const g=M.create(89,-1),a=g.players[0];
 assert.equal(M.issue(g,0,{kind:'build',i:3}),'');
 const gold=a.gold;
 assert.ok(M.issue(g,0,{kind:'build',i:0}));assert.equal(a.gold,gold);
 run(g,22);assert(a.res);
 run(g,80);assert.equal(a.tech,1);
 assert.equal(M.issue(g,0,{kind:'build',i:0}),'');
 run(g,22);assert.equal(M.mines(g,0).length,3);
 assert.equal(M.issue(g,0,{kind:'research'}),'');
 assert(M.issue(g,0,{kind:'research'}));
 assert(M.issue(g,0,{kind:'build',i:5}));
 assert.equal(M.issue(g,0,{kind:'move',to:2,k:2}),'');
 run(g,38);assert.equal(g.ports[2].owner,0)
});
test('no slot cap, streak bonus caps after the third answer; no duplicate rewards',()=>{
 const g=M.create(111,-1);M.issue(g,0,{kind:'build',i:3});run(g,23);
 const a=g.players[0];
 for(let i=0;i<7;i++){
  const left=a.res.left;
  const result=M.challenge(g,0,i,true);
  assert.ok(result.reward.includes('科研'));
  assert.equal(left-a.res.left,Math.min(i+6,8));
  assert.equal(M.challenge(g,0,i,true),null)
 }
 assert.equal(a.challenges,7);assert.equal(a.correct,7)
});
test('wrong answer blocks only questions for five seconds, even at x8 speed',()=>{
 const g=M.create(32,-1),m=g.players[0],gold=m.gold;
 M.challenge(g,0,0,false);
 assert.equal(m.quizWait,5);assert.equal(m.gold,gold);
 assert.equal(M.issue(g,0,{kind:'move',k:1,to:2}),'');
 for(let i=0;i<199;i++)M.step(g,8);
 assert.equal(M.challenge(g,0,1,true),null);assert.equal(m.challenges,1);
 M.step(g,8);assert.equal(m.quizWait,0);
 assert.ok(M.challenge(g,0,1,true));assert.equal(m.streak,1);
 M.challenge(g,0,2,false,true);assert.equal(m.streak,0);assert.equal(m.quizWait,0);
});
test('repair takes precedence over shipbuilding; restored ships can sail immediately',()=>{
 const g=M.create(7,-1,true),s=g.ships[0],m=g.players[0];
 Object.assign(s,{back:10,hp:0,at:-2});
 assert.match(M.challenge(g,0,0,true).reward,/整备/);assert.equal(s.back,4);
 assert.equal(m.build.left,36);M.challenge(g,0,1,true);assert.equal(s.at,0);assert.equal(s.hp,100);
 assert.equal(M.issue(g,0,{kind:'move',k:0,to:2}),'');
 assert.match(M.challenge(g,0,2,true).reward,/造船/);assert.equal(m.build.left,28);
 run(g,150);assert.equal(m.res,null);
 for(let i=3;i<10;i++)M.challenge(g,0,i,true);
 assert.equal(m.boostUntil,g.t+20);
});
test('autopilot dispatch, manual override, return and wind cooldown',()=>{
 const g=M.create(11,-1);assert.equal(M.issue(g,0,{kind:'move',k:-1,to:3}),'');
 assert.equal(M.issue(g,0,{kind:'move',k:-1,to:2}),'');
 assert.equal(M.closest(g,0,5),-1);
 assert.equal(M.issue(g,0,{kind:'move',k:1,to:4}),'');assert.equal(g.ships[1].dest,4);
 assert.equal(M.issue(g,0,{kind:'boost'}),'');assert.ok(M.issue(g,0,{kind:'boost'}));
 run(g,40);assert.equal(M.count(g,0),2);
 assert.equal(M.issue(g,0,{kind:'move',k:1,to:0}),'');
 run(g,30);assert.equal(g.ships[1].at,0);assert.equal(M.issue(g,0,{kind:'boost'}),'')
});
test('four classic wins can be reached by real commands without quizzes',()=>{
 for(let route=0;route<4;route++){
  const g=M.create(123,-1),a=g.players[0];
  const act=(cmd)=>assert.equal(M.issue(g,0,cmd),'');
  if(route===0){
   for(let k=0;k<2;k++){M.issue(g,1,{kind:'move',k,to:6});act({kind:'move',k,to:1})}
   run(g,600);assert.equal(a.siege,0);run(g,29.8);assert(!g.end);
  }
  if(route===1){act({kind:'move',k:0,to:3});act({kind:'move',k:1,to:2});run(g,480);assert.equal(a.hold,0)}
  if(route===2){act({kind:'build',i:2});run(g,719.8);assert(!g.end)}
  if(route===3){
   act({kind:'build',i:3});act({kind:'move',k:0,to:3});act({kind:'move',k:1,to:5});
   for(let t=0;t<1079&&!g.end;t++){
    if(!M.canStudy(g,0))act({kind:'research'});
    if(!M.canBuild(g,0,5))act({kind:'build',i:5});
    run(g,1)
   }
  }else run(g,1080);
  assert.equal(g.end?.w,0);assert.equal(g.end?.route,route);assert.equal(a.challenges,0)
 }
});
test('blocked merchant cannot bank a delivery, changing ports restores income',()=>{
 const g=M.create(3,-1),m=g.players[0];
 M.issue(g,0,{kind:'build',i:2});run(g,74);const before=m.trade;
 g.ports[5].owner=1;run(g,3);assert(m.trade<before);
 const blocked=m.trade;M.issue(g,0,{kind:'route',to:6});assert(Math.abs(m.trade-blocked+.15)<1e-6);
 run(g,110);assert.equal(m.delivered,100);assert.equal(m.deliveryValue,85)
});
test('15:00 goes to overtime, scores at 18:00. Direct win comes first',()=>{
 assert.equal(M.weighted([40,80,90,30]),71);assert.equal(M.weighted([60,60,70,70]),67);
 for(let n of [899,900,1079,1080]){
  const g=M.create(n,-1);run(g,n-.2);assert(!g.end);g.players[0].hold=240;M.step(g);
  assert.equal(g.end.at,n);assert.equal(g.end.route,1);assert.equal(g.end.w,0)
 }
 const g=run(M.create(12,-1),900);assert(!g.end);
 run(g,179.8);assert(!g.end);g.players[1].delivered=300;M.step(g);assert.equal(g.end.w,1);assert.equal(g.end.at,1080);
 assert.equal(run(M.create(34,-1),1080).end.w,-1);
 const z=M.create(11,-1);z.players[0].hold=240;z.players[1].delivered=600;M.step(z);assert.equal(z.end.w,-1)
});
test('quick: only three islands, automatic ship and research, 100 seconds wins, 180 seconds hard cap',()=>{
 const g=M.create(11,-1,true),m=g.players[0];
 assert.equal(g.ports.length,5);assert.ok(M.issue(g,0,{kind:'move',k:1,to:1}));assert.ok(M.issue(g,0,{kind:'build',i:1}));
 for(let to=2;to<4;to++)assert.equal(M.issue(g,0,{kind:'move',k:-1,to}),'');
 run(g,36);assert.equal(M.mines(g,0).length,3);assert(m.res);assert(m.hold>0);
 run(g,150);assert.equal(g.end.w,0);assert(g.t<=180&&g.t>=100);assert(m.tech>=1);assert.equal(m.challenges,0);
 const q=M.create(12,-1,true);run(q,180);assert.equal(q.end.at,180);assert.equal(q.end.w,-1);
 const s=M.create(77,-1,true),before=s.players[0].build.left;
 const win=M.challenge(s,0,0,true);assert.equal(s.players[0].build.left,before-6);assert.ok(win.reward);
 const saved=JSON.parse(JSON.stringify(s));assert.deepEqual(run(s,40),run(saved,40))
});
test('500 seeded lightweight bot games reach a finite result with legal actions',()=>{
 for(let i=1;i<=500;i++){
  const g=M.create(i,i%3,true);
  M.issue(g,0,{kind:'move',k:-1,to:2});M.issue(g,0,{kind:'move',k:-1,to:i%2?3:4});
  run(g,180);assert(g.end&&g.t<=180);assert(g.players[1].moves>0);
  assert(g.ships.every(s=>s.dest>=0&&s.dest<5&&s.hp>=0&&s.hp<=100));
 }
});
