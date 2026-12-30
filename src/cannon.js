'use strict';
// Distances use the same chart scale as sim.dist. The host advances the
// countdown in match seconds, even when the client changes playback speed.
const REQUIRED=10,FLIGHT=3,RADIUS=.048;
const coordinate=x=>Number.isFinite(x)&&x>=0&&x<=1;
function validAim(x,y){return coordinate(x)&&coordinate(y)}
function launchText(name,counter=false){return name+(counter?'示范反炮':'开炮')+' · '+FLIGHT+' 秒后落弹'}
function left(g,p){
 const until=g.players[p]?.shot?.until;
 return !g.end&&g.cannonEnabled!==false&&until>g.t?Math.round((until-g.t)*5)/5:0
}
function progress(g,p){
 const n=g.players[p]?.cannonProgress;
 return g.cannonEnabled!==false&&Number.isInteger(n)&&n>=0&&n<REQUIRED?n:0
}
function stock(g,p){
 const n=g.players[p]?.shells;
 return g.cannonEnabled!==false&&Number.isSafeInteger(n)&&n>0?n:0
}
module.exports={REQUIRED,FLIGHT,RADIUS,validAim,launchText,left,progress,stock};
