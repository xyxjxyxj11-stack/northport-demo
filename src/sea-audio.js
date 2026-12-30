'use strict';
// Mono one-shots. Mix the layers into one reusable buffer per cue so
// individual chain links, droplets and hull knocks never cost extra voices.
const RATE=22050,TAU=2*Math.PI,QUIET=.4;
const length={anchor:.79,wake:.68,gust:.56,impact:.43,surge:.58,breaker:.66};
const frames=name=>Math.round(RATE*length[name]);
function render(context,name){
 const out=context.createBuffer(1,frames(name),RATE),samples=out.getChannelData(0);
 let seed=42073;
 const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
 function layer(start,duration,fn){
  const first=Math.round(start*RATE),count=Math.min(samples.length-first,Math.round(duration*RATE));
  for(let j=0;j<count;j++){
   const t=j/RATE;
   samples[first+j]+=fn(t,j/count)*Math.min(1,j/12,(count-j-1)/140)
  }
 }
 // An impact excites several irregular metal or timber resonances. The
 // optional sweep also makes the short rising gurgles in the bow wave.
 function ring(start,duration,level,hz,sweep=0){
  layer(start,duration,(t,f)=>level*Math.exp(-6*f)*Math.sin(TAU*t*(hz+.5*sweep*f)))
 }
 function wash(start,duration,level,attack,cut,sweep=0){
  let high=0,low=0;
  layer(start,duration,(t,f)=>{
   const noise=rand()*2-1;
   high+=(noise-high)*(cut+sweep*f);
   low+=(noise-low)*.026;
   return (high-low)*level*Math.min(1,t/attack)*Math.exp(-3.4*f)
  })
 }
 function spray(start,duration,level){
  wash(start,duration,level,.053,.342,-.203);
  wash(start+.067,duration*.82,level*.69,.085,.19,-.11);
  for(let i=0;i<27;i++){
   const p=rand();
   ring(start+p*duration*.78,.046+rand()*.076,level*(1-p)*.292,265+rand()**2*1250,650+rand()*1450)
  }
 }
 if(name==='anchor'){
  // Tightening windlass, pawl locking and the first crest at ~150 ms.
  for(const [at,hz,g] of [[0,694,.083],[.057,1210,.064],[.096,842,.07],[.125,1572,.054],[.152,577,.106]]){
   wash(at,.026,g*2.1,.001,.77);
   ring(at,.143,g,hz);
   ring(at+.002,.119,g*.69,hz*2.287);
   ring(at,.083,g*.39,hz*3.66)
  }
  ring(.14,.19,.122,224,-194);
  ring(.151,.352,.064,1743);
  ring(.215,.187,.036,2184);
  wash(.206,.056,.098,.003,.56);
  spray(.096,.694,.229)
 }else if(name==='wake'){
  spray(0,.581,.103);
  wash(.21,.47,.066,.083,.22,-.12)
 }else if(name==='gust'){
  // A sail snapping taut above a moving band of wind and spray.
  let low=0,band=0;
  layer(0,.56,(t,f)=>{
   const sweep=Math.sin(Math.PI*f),cut=.061+.211*sweep;
   low+=cut*band;band+=cut*((rand()*2-1)-low-.433*band);
   return .119*band*sweep*sweep
  });
  wash(0,.51,.21,.107,.044,.235);
  wash(.063,.497,.122,.09,.39,-.29);
  ring(.083,.113,.076,288,-213);
  spray(.124,.389,.088)
 }else if(name==='impact'){
  ring(0,.321,.202,159,-308);
  ring(.009,.164,.089,384,-172);
  wash(0,.132,.27,.002,.62,-.37);
  ring(.057,.134,.084,217);
  spray(.025,.405,.173)
 }else if(name==='surge'){
  // A rising sheet of water curls over and breaks into receding droplets.
  wash(0,.49,.42,.184,.08,.39);
  wash(.115,.39,.24,.096,.14,.41);
  for(let i=0;i<34;i++){
   const p=rand();
   ring(p*.34,.076+rand()*.078,.049,153+730*p*p+rand()*139,765+rand()*850)
  }
  spray(.237,.343,.147)
 }else if(name==='breaker'){
  // A hollow slap against the hull, then a lower, slower backwash.
  wash(0,.46,.32,.044,.209,-.15);
  ring(.016,.36,.109,112,-98);
  ring(.025,.183,.047,208,-136);
  wash(.096,.47,.28,.047,.198,-.147);
  ring(.127,.426,.081,86,-53);
  spray(.136,.524,.118);
  for(let i=0;i<30;i++){
   const p=rand();
   ring(.077+p*.398,.075+rand()*.1,.044*(1-p*.61),145+359*p+rand()*392,780+rand()*420)
  }
 }
 return out
}

// Web and WeChat share the same voice budget and lifecycle. On a runtime
// without Web Audio, keep the bundled UI cues, never request missing MP3s.
const fallback={anchor:'sail',gust:'bell',impact:'bell'};
function audioKit(open,make,hidden){
 const clips={},voices=new Map();
 let ctx,unavailable=false,buffers={},last={},unlocked=false,enabled=false,held=false,tail;
 let waveGain,quiet=false;
 const active=()=>enabled&&unlocked&&!held&&!hidden();
 const play=a=>{try{a.play()?.catch(()=>{})}catch(_){}};
 const clip=name=>clips[name]||(clips[name]=make(name));
 function end(name,source){
  if(voices.get(name)!==source)return;
  voices.delete(name);
  try{source.onended=null;source.disconnect()}catch(_){}
 }
 function stop(name){
  const s=voices.get(name);
  if(s){end(name,s);try{s.stop()}catch(_){}}
 }
 function clearSea(){
  for(const name of voices.keys())stop(name);
  if(waveGain){try{waveGain.disconnect()}catch(_){}waveGain=null}
  buffers={};last={};
  if(ctx){try{ctx.close()?.catch(()=>{})}catch(_){}ctx=null}
 }
 function update(){
  if(!active()){
   for(const a of Object.values(clips))try{a.pause()}catch(_){}
   clearSea();return
  }
  try{const a=clip('tide');if(a.paused!==false)play(a)}catch(_){}
 }
 function prepare(){
  if(unavailable||!active())return;
  try{
   if(!ctx){ctx=open();if(!ctx){unavailable=true;return}}
   if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume()?.catch(()=>{})
  }catch(_){clearSea();unavailable=true}
 }
 function waveOutput(){
  if(!waveGain&&ctx.createGain)try{
   const gain=ctx.createGain();
   gain.gain.value=quiet?QUIET:1;gain.connect(ctx.destination);waveGain=gain
  }catch(_){}
  return waveGain||ctx.destination
 }
 function bufferFor(name,wave){
  if(buffers[name])return buffers[name];
  // Keep the original 220 KiB PCM budget. Drop only idle buffers, oldest first.
  const keys=Object.keys(buffers).sort((a,b)=>last[a]-last[b]);
  let count=frames(name);
  for(const k of keys)count+=frames(k);
  for(const k of keys){
   if(count*4<=220*1024)break;
   if(!voices.has(k)){delete buffers[k];count-=frames(k)}
  }
  const buffer=render(ctx,name);
  // Some WeChat hosts expose buffers but no gain node. Keep water quiet there.
  if(wave&&!waveGain){
   const data=buffer.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]*=QUIET
  }
  return buffers[name]=buffer
 }
 function effect(name){
  if(!ctx)prepare();
  if(!unavailable&&(!ctx||ctx.state&&ctx.state!=='running'))return;
  const now=ctx?.currentTime??Date.now()/1000;
  if(now-last[name]<length[name])return;
  last[name]=now;
  if(unavailable)return fallback[name];
  // A missed ended callback on an older host must not consume a voice forever.
  for(const k of voices.keys())if(k===name||now-last[k]>=length[k])stop(k);
  const wave=name==='breaker'||name==='surge';
  if(wave)stop(name==='breaker'?'surge':'breaker');
  if(voices.size>=3){
   if(voices.has('wake'))stop('wake');
   else if(wave&&voices.has('gust'))stop('gust');
   else return
  }
  try{
   const output=wave?waveOutput():ctx.destination,buffer=bufferFor(name,wave);
   const s=ctx.createBufferSource();s.buffer=buffer;
   voices.set(name,s);s.onended=()=>end(name,s);
   s.connect(output);s.start(0)
  }catch(_){clearSea();unavailable=true;return fallback[name]}
 }
 return {
  unlock(battle){
   if(hidden())return;
   if(!unlocked||active()&&clips.tide?.paused){unlocked=true;update()}
   if(battle)prepare()
  },
  sound(yes){enabled=yes;update()},
  holdSound(yes){held=yes;update()},
  quietWaves(yes){
   if(quiet===yes)return;
   quiet=yes;
   if(!waveGain)return;
   const gain=waveGain.gain,level=quiet?QUIET:1;
   try{
    if(gain.setTargetAtTime)gain.setTargetAtTime(level,ctx.currentTime,.009);
    else gain.value=level
   }catch(_){
    try{gain.value=level}catch(_){stop('surge');stop('breaker')}
   }
  },
  clearSea,
  sfx(name){
   if(!active())return;
   try{
    if(length[name]){
     if(name==='anchor'&&clips.sail)clips.sail.pause();
     name=effect(name);if(!name)return
    }
    const a=clip(name);
    if(name!=='tap'){if(tail&&tail!==a)tail.pause();tail=a}
    if(a.stop)a.stop();else try{a.currentTime=0}catch(_){}
    play(a)
   }catch(_){}
  }
 }
}

// Observe authoritative state, including accepted online moves. Only compare
// snapshots in one uninterrupted round. A rejoin/resume seeds a silent baseline.
function syncAudio(a,fresh=false){
 const g=a.sim,battle=a.view==='battle'&&g&&!g.end;
 const held=!!(a.hidden||battle&&(a.paused()||a.overlay==='pause'||a.overlay==='quit'||a.overlay==='help'));
 if(a.audioHeld!==held){a.audioHeld=held;a.kit.holdSound?.(held)}
 if(!battle){
  if(a.seaSound){a.seaSound=null;if(!held)a.kit.clearSea?.()}
  return
 }
 const side=a.side,mine=g.players[side],other=g.players[1-side];
 let prev=a.seaSound;
 const sameRound=prev&&prev.side===side&&prev.round===a.roundId;
 if(!sameRound||fresh){
  if(prev&&!prev.silent&&!held)a.kit.clearSea?.();
  // A reconnect may first deliver a pre-cast frame of the same round.
  if(!sameRound||!a.netPlay)prev=a.seaSound={side,round:a.roundId};
  prev.silent=true
 }
 // A network seat can be restored before its first authoritative frame.
 if(a.netPlay&&(a.offline||a.hidden))a.waitSeaFrame=true;
 const silent=held||!a.pref.sound||a.netPlay&&a.waitSeaFrame;
 if(silent&&!prev.silent){
  prev.silent=true;if(!held)a.kit.clearSea?.()
 }
 // Each counter belongs to the struck side. Never let an old frame rewind
 // either counter, even if several accepted commands share a simulation tick.
 const hits=mine.waveId||0,sent=other.waveId||0,until=mine.boostUntil;
 if(g.tick<prev.tick||g.serial<prev.serial||hits<prev.hits||sent<prev.sent)return;
 const hit=hits>prev.hits&&mine.waveUntil>g.t,cast=sent>prev.sent&&other.waveUntil>g.t;
 prev.tick=g.tick;prev.serial=g.serial;prev.hits=hits;prev.sent=sent;
 if(silent)return;
 a.kit.quietWaves?.(a.overlay==='quiz');
 let docked=0,moving=0,contest=0;
 for(const s of g.ships){
  if(s.p!==side||s.back)continue;
  if(s.at>=0)docked|=1<<s.k;
  if(s.at===-1)moving|=1<<s.k
 }
 for(let i=0;i<g.ports.length;i++){
  const f=g.ports[i].force;
  if(f[0]>0&&f[1]>0)contest|=1<<i
 }
 if(prev.silent){
  Object.assign(prev,{silent:false,docked,moving,contest,until,next:a.time+1.9});return
 }
 const launch=moving&prev.docked,boost=until>prev.until&&until>g.t,clash=contest&~prev.contest;
 // Opposing casts may arrive in one server snapshot. Give the hit priority.
 if(g.waveEnabled!==false&&(hit||cast))a.kit.sfx(hit?'breaker':'surge');
 if(launch)a.kit.sfx('anchor');
 if(boost)a.kit.sfx('gust');
 if(clash)a.kit.sfx('impact');
 // Use wall time so an 8x battle and four sailing ships still share one wake.
 if(!moving||!prev.moving||launch||boost||clash||hit||cast||a.overlay)prev.next=a.time+1.9;
 else if(a.time>=prev.next){
  a.kit.sfx('wake');prev.next=a.time+3.1+(g.tick%7)*.17
 }
 prev.docked=docked;prev.moving=moving;prev.contest=contest;prev.until=until
}
module.exports={audioKit,syncAudio};
