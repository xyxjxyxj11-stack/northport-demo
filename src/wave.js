'use strict';
// Deadlines are in effective match seconds, on the simulation's 200 ms grid.
const DURATION=4,COOLDOWN=14,FACTOR=.6;
function remaining(g,until){
 return !g.end&&until>g.t?Math.round((until-g.t)*5)/5:0
}
function left(g,p){return remaining(g,g.players[p]?.waveUntil)}
function wait(g,p){return remaining(g,g.players[p]?.waveReady)}
function charged(g,p){return !g.end&&g.waveEnabled!==false&&g.players[p]?.waveCharge===1}
function opponent(g,p){
 if(g?.players.length!==3)return 1-p;
 const to=g.players[p].waveTarget;
 return g.players[to]?.waveBy===p?to:-1
}
function sent(g,p){return g?.players.length===3?g.players[p].casts||0:g?.players[1-p]?.waveId||0}
module.exports={opponent,sent,DURATION,COOLDOWN,FACTOR,left,wait,charged};
