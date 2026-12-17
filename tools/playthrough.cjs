'use strict';
// Play the shipped HTML at actual speed. The only control is a tap on the
// visible canvas. Reading the regular autosave is used to choose a move.
const {browser,view}=require('./browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await browser();let v;
 try{
  v=await view(b,844,390,undefined,true);
  let {p,click,snap,wait,zone}=v;
  await click('ai');await wait('port2');
  const began=Date.now(),now=()=>Date.now()-began;
  await click('port2');await click('port3');
  let phases=[],lastAction=-8,nextShot=24;
  let record=async()=>p.evaluate(()=>JSON.parse(localStorage.getItem('np.skirmish.v2')));
  for(let i=0;i<230;i++){
   if(await zone('again').count())break;
   let state=await record();
   if(!state){await p.waitForTimeout(250);continue}
   let {sim:g}=state,m=g.players[0];assert(g.quick&&g.ai>=0);
   if(i===6)assert(m.moves>=2);
   if(g.t>=nextShot){
    await snap('quick-t'+nextShot);
    const a={at:g.t,held:g.players.map(p=>p.hold),ships:g.ships.length,orders:m.moves};
    phases.push(a);console.log(a);nextShot+=34;
   }
   if(g.t>=lastAction+5){
    const group=g.ships.filter(s=>s.p===0&&s.at>=0&&!s.back);
    const ship=group.find(s=>s.at===0)||group.find(s=>s.hp>47&&g.ports[s.at].owner===0&&g.ports[s.at].force[1]<=0);
    const dest=[2,3,4].filter(j=>g.ports[j].owner!==0&&!g.ships.some(s=>s.p===0&&s.dest===j));
    if(ship&&dest.length&&(ship.at===0||g.ports.slice(2).filter(n=>n.owner===0).length<2)){
     await click('ship'+ship.k);await click('port'+dest[0]);lastAction=g.t;
    }
    if(g.t>=m.boostReady&&g.ships.some(s=>s.p===0&&s.hp<77&&!s.back))await click('boost');
   }
   await p.waitForTimeout(940);
  }
  await wait('again');const duration=now()/1000;assert(duration>=100&&duration<215);
  await snap('quick-complete');
  const profile=await p.evaluate(()=>JSON.parse(localStorage.getItem('np.course.v2')));assert.equal(profile.played,1);
  await click('advanced');await click('translate');await click('option2');await wait('next');await click('back');
  await click('again');await wait('port2');assert.equal((await record()).sim.tick,0);
  const summary={duration,played:profile.played,wins:profile.wins,phases};
  fs.writeFileSync('qa/quick.json',JSON.stringify(summary,null,2));console.log('Actual-time browser battle, post-round and rematch passed',duration);
  await v.close();
 }catch(e){if(v&&!v.p.isClosed()){await v.snap('quick-fail');console.error(await v.labels())}throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
