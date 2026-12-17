'use strict';
const M=require('../src/sim'),fs=require('node:fs'),path=require('node:path');
function play(seed,player,bot,style){
 const g=M.create(seed,bot),mind={next:player===0?10:4,order:0,style};
 while(!g.end){
  if(player>=0&&g.t>=mind.next)M.aiAct(g,0,player,mind);
  M.step(g)
 }
 return {level:bot,player,style,seed,w:g.end.w,r:g.end.route,t:g.t,moves:g.players.map(p=>p.moves),scores:g.end.score.map(n=>+n.toFixed(1)),progress:g.end.parts.map(z=>z.map(Math.round))}
}
function series(n,a,b){
 const games=Array.from({length:n},(_,i)=>play(i+941,a,b,Math.floor(i/3)%3));
 const by=f=>games.filter(f).length;
 const dur=games.map(g=>g.t).sort((a,b)=>a-b);
 return {opponent:b,player:a,games:n,victories:by(g=>g.w===0),draws:by(g=>g.w<0),defeats:by(g=>g.w===1),mean:Math.round(dur.reduce((s,t)=>s+t,0)/n),quartiles:[.1,.5,.9].map(m=>dur[Math.floor(n*m)]),routes:['主港','领土','贸易','科技','加时与同时达标'].map((v,i)=>[v,by(g=>g.r===(i===4?-1:i))]),duration: [by(g=>g.t<720),by(g=>g.t>=720&&g.t<=900),by(g=>g.t>900)]};
}
if(require.main===module){
 const samples=+(process.argv[2]||45),summary=[];
 for(const [a,b] of [[1,1],[1,0],[1,2],[-1,0],[2,2]]){
  const out=series(samples,a,b);console.log(JSON.stringify(out));summary.push(out)
 }
 fs.mkdirSync('qa',{recursive:true});fs.writeFileSync(path.join('qa','balance-'+(process.argv[3]||'test')+'.json'),JSON.stringify(summary,null,2));
}
module.exports={play,series};
