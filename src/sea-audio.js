'use strict';
// Mono one-shots. Mix the layers into one reusable buffer per cue so
// individual chain links, droplets and hull knocks never cost extra voices.
const Wave=require('./wave');
const RATE=22050,TAU=2*Math.PI,QUIET=.4;
const length={anchor:.79,wake:.68,gust:.56,impact:.43,surge:.58,breaker:.66,
 cannon:.68,incoming:.46,sinking:.78,splash:.62};
const priority={splash:1,cannon:2,sinking:3,incoming:4};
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
 }else if(name==='cannon'){
  // Powder crack, barrel resonance and a low rolling echo off the water.
  wash(0,.086,.14,.001,.85,-.76);
  wash(.004,.54,.322,.009,.177,-.142);
  layer(.004,.582,(t,f)=>{
   const phase=TAU*(74*t+4.7*(1-Math.exp(-32*t)));
   return .121*Math.exp(-4.6*f)*(Math.sin(phase)+.28*Math.sin(phase*2.01))
  });
  ring(.014,.287,.043,231,-127);
  wash(.113,.521,.33,.008,.151,-.113);
  ring(.123,.51,.063,122,-77);
  wash(.236,.444,.212,.019,.13,-.087)
 }else if(name==='incoming'){
  // Identical mono signal for every bearing. Two short rising siren pulses.
  for(const at of [0,.239]){
   layer(at,.192,(t,f)=>{
    const phase=TAU*t*(565+175*f),env=Math.min(1,t/.017,(1-f)*3);
    return env*(.068*Math.sin(phase)+.023*Math.sin(phase*2.014))
   });
   wash(at+.013,.208,.057,.026,.305,-.194)
  }
 }else if(name==='sinking'){
  // Splintering planks give way in steps, followed by a descending hull groan.
  for(const [at,hz] of [[0,428],[.041,253],[.119,191]]){
   wash(at,.088,.164,.002,.64,-.57);
   ring(at,.24,.069,hz,-.71*hz);
   ring(at+.003,.137,.036,hz*2.71,-hz)
  }
  ring(.006,.436,.111,127,-93);
  layer(.101,.53,(t,f)=>.069*Math.sin(Math.PI*f)**2*Math.sin(TAU*t*(216-92*f)+.53*Math.sin(48*t)));
  spray(.174,.606,.164);
  wash(.216,.563,.263,.055,.143,-.105)
 }else if(name==='splash'){
  // A single tall plume, with lighter droplets pattering back into the sea.
  ring(0,.226,.107,411,-335);
  ring(.032,.25,.097,212,446);
  wash(.018,.33,.205,.043,.282,-.197);
  spray(.074,.546,.205);
  wash(.09,.51,.255,.097,.345,-.184);
  ring(.116,.144,.059,439,1190);
  ring(.226,.176,.049,616,1437)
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
 function bufferFor(name,duck){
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
  // Some WeChat hosts expose buffers but no gain node. Protect quiz audio there.
  if(duck&&!waveGain){
   const data=buffer.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]*=QUIET
  }
  return buffers[name]=buffer
 }
 function effect(name){
  if(!ctx)prepare();
  if(!unavailable&&(!ctx||ctx.state&&ctx.state!=='running'))return;
  const now=ctx?.currentTime??Date.now()/1000;
  // Shells are already deduplicated by id. At 8x the next shell can land
  // before the preceding tail decays, so replace it rather than miss a cue.
  if(!priority[name]&&now-last[name]<length[name])return;
  last[name]=now;
  if(unavailable)return fallback[name];
  // A missed ended callback on an older host must not consume a voice forever.
  for(const k of voices.keys())if(k===name||now-last[k]>=length[k])stop(k);
  const wave=name==='breaker'||name==='surge';
  if(wave)stop(name==='breaker'?'surge':'breaker');
  if(voices.size>=3){
   if(voices.has('wake'))stop('wake');
   else if(wave&&voices.has('gust'))stop('gust');
   else if(priority[name]){
    let drop=name;
    for(const k of voices.keys())if((priority[k]||0)<(priority[drop]||0))drop=k;
    if(drop===name)return;
    stop(drop)
   }
   else return
  }
  try{
   const duck=wave||!!priority[name];
   const output=duck?waveOutput():ctx.destination,buffer=bufferFor(name,duck);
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
    try{gain.value=level}catch(_){
     for(const k of voices.keys())if(k==='surge'||k==='breaker'||priority[k])stop(k)
    }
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

// Each player owns a sequence. A merged frame may contain the last impact
// and the next launch, or skip flight entirely. Never infer a target from it.
function cannonAudio(a,prev,silent){
 const g=a.sim;
 if(g.cannonEnabled===false)return false;
 let fire=false,warning=false,sink=false,splash=false;
 for(let i=0;i<g.players.length;i++){
  const {shot,impact}=g.players[i];
  if(impact&&impact.by===i&&impact.id>prev.landed[i]&&impact.at<=g.t){
   prev.landed[i]=impact.id;
   prev.fired[i]=Math.max(prev.fired[i],impact.id);
   // The last impact persists in saves. Age out old reports but allow one
   // slow frame at the fastest local simulation speed.
   if(g.t-impact.at<Math.max(1,.5*(a.speed||1))){
    if(impact.k>=0)sink=true;else splash=true
   }
  }
  if(shot&&shot.by===i&&shot.id>prev.fired[i]&&shot.fired<=g.t){
   prev.fired[i]=shot.id;
   if(shot.until>g.t){
    if(i===a.side)fire=true;else warning=true
   }
  }
 }
 if(silent)return false;
 if(warning)a.kit.sfx('incoming');
 if(fire)a.kit.sfx('cannon');
 if(sink)a.kit.sfx('sinking');
 if(splash)a.kit.sfx('splash');
 return warning||fire||sink||splash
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
 const side=a.side,mine=g.players[side],other=g.players[Wave.opponent(g,side)];
 let prev=a.seaSound;
 const sameRound=prev&&prev.side===side&&prev.round===a.roundId;
 if(!sameRound||fresh){
  if(prev&&!prev.silent&&!held)a.kit.clearSea?.();
  // A reconnect may first deliver a pre-cast frame of the same round.
  if(!sameRound||!a.netPlay)prev=a.seaSound={side,round:a.roundId,fired:g.players.map(()=>0),landed:g.players.map(()=>0)};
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
 const hits=mine.waveId||0,sent=Wave.sent(g,side),until=mine.boostUntil;
 if(g.tick<prev.tick||g.serial<prev.serial||hits<prev.hits||sent<prev.sent)return;
 const hit=hits>prev.hits&&mine.waveUntil>g.t,cast=sent>prev.sent&&other?.waveUntil>g.t;
 prev.tick=g.tick;prev.serial=g.serial;prev.hits=hits;prev.sent=sent;
 if(!silent)a.kit.quietWaves?.(a.overlay==='quiz');
 const cannon=cannonAudio(a,prev,silent||prev.silent);
 if(silent)return;
 let docked=0,moving=0,contest=0;
 for(const s of g.ships){
  if(s.p!==side||s.back)continue;
  if(s.at>=0)docked|=1<<s.k;
  if(s.at===-1)moving|=1<<s.k
 }
 for(let i=0;i<g.ports.length;i++){
  const f=g.ports[i].force;
  if(f[0]>0&&f[1]>0||f[2]>0&&(f[0]>0||f[1]>0))contest|=1<<i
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
 if(!moving||!prev.moving||launch||boost||clash||hit||cast||cannon||a.overlay)prev.next=a.time+1.9;
 else if(a.time>=prev.next){
  a.kit.sfx('wake');prev.next=a.time+3.1+(g.tick%7)*.17
 }
 prev.docked=docked;prev.moving=moving;prev.contest=contest;prev.until=until
}
module.exports={audioKit,syncAudio};
