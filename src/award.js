'use strict';
const M=require('./sim');

// Keep the forecast live until the answer is submitted. For local games the
// target can be saved on the question before resolving a repair or a build.
function forecast(g,p){
 const b=M.bonus(g,p),m=g.players[p];
 let target=b.name;
 if(b.ship)target='第 '+(b.ship.k+1)+' 队整备';
 else if(b.name==='造船')target='第 '+(M.mines(g,p).length+1)+' 队造船';
 else if(b.name==='建造')target=M.BUILDS[m.build.i].name+'建设';
 else if(b.name==='科研')target=g.quick?(m.tech===0?'风帆研究':'船体研究'):M.TECH[m.tech].name;
 else if(b.name==='顺风')target='全队顺风';
 const amount=b.coins?'+'+b.coins:b.seconds===0?'已满 20 秒':(b.work||b.ship?'−':'+')+Number(b.seconds.toFixed(1))+' 秒';
 return {name:b.name,target,label:target+' '+amount}
}
function submit(a,pick){
 const t=a.question;
 if(!a.netPlay&&!t.practice)t.forecast=forecast(a.sim,a.side);
 a.answer(pick)
}
function received(t){
 const r=t.result,f=t.forecast;
 // A remote reward can change between tapping and server confirmation.
 // Never infer a past ship from the current game or from an old forecast.
 if(!r?.reward)return '';
 return r.ok&&f?r.reward.replace(f.name,f.target):r.reward
}
module.exports={forecast,submit,received};
