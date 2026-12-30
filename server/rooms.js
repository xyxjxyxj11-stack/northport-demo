'use strict';
const crypto=require('node:crypto');
const {Arena:RoomEngine,netInfo,PROTECT}=require('../src/arena');
// Only the hosted classroom uses the Node implementation. Local browser
// rooms share the simulation, roster, redaction and command checks.
const entropy={
 room:()=>String(crypto.randomInt(100000,1000000)),
 key:n=>crypto.randomBytes(n).toString('hex'),
 seed:()=>crypto.randomInt(0x100000000),
 matches:(key,v)=>typeof v==='string'&&/^[a-f0-9]{48}$/.test(v)&&crypto.timingSafeEqual(Buffer.from(key),Buffer.from(v))
};
class Arena extends RoomEngine{
 constructor(options){super({...options,entropy})}
}
module.exports={Arena,netInfo,PROTECT};
