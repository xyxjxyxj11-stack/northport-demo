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
test('classic: four correct answers save 24 seconds. Wrong and skipped answers cost nothing',()=>{
 const games=[0,1,2].map(x=>M.create(111,-1));
 for(const [j,g] of games.entries()){
  M.issue(g,0,{kind:'build',i:3});run(g,23);
  if(j===0)continue;
  for(let i=0;i<4;i++){
   assert.ok(M.challenge(g,0,i,j===2));
   assert.equal(M.challenge(g,0,i,true),null)
  }
  assert.equal(M.challenge(g,0,4,true),null)
 }
 const [first,second,third]=games.map(g=>g.players[0]);
 assert.equal(first.gold,second.gold);assert.equal(first.res.left,second.res.left);
 assert.equal(first.gold,third.gold);assert(Math.abs(first.res.left-third.res.left-24)<.00001);
 for(let g of games)run(g,56);
 assert.equal(first.tech,0);assert.equal(second.tech,0);assert.equal(third.tech,1)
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
 const win=M.challenge(s,0,0,true);assert.equal(s.players[0].build.left,before-3);assert.ok(win.reward);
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
