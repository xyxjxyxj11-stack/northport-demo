'use strict';
// Deadlines are in effective match seconds, on the simulation's 200 ms grid.
const DURATION=4,COOLDOWN=14,FACTOR=.6;
function remaining(g,until){
 return !g.end&&until>g.t?Math.round((until-g.t)*5)/5:0
}
function left(g,p){return remaining(g,g.players[p]?.waveUntil)}
function wait(g,p){return remaining(g,g.players[p]?.waveReady)}
function charged(g,p){return !g.end&&g.waveEnabled!==false&&g.players[p]?.waveCharge===1}
module.exports={DURATION,COOLDOWN,FACTOR,left,wait,charged};
