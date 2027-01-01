'use strict';
// Exercise the actual public HTML with a pointer. Observe only on-screen
// text, action labels and the signaling message types, never save answers,
// raw SDP, room codes or session tokens to test logs.
const {browser}=require('./browser.cjs'),assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const remote=process.argv.find(v=>v.startsWith('https://')||v.startsWith('http://'));
const separate=process.argv.includes('--direct'),down=process.argv.includes('--offline'),flat=process.argv.includes('--flat');
const complete=process.argv.includes('--full');
const mode=separate?'direct':down?'local':flat?'flat':'tabs',dir=path.resolve('qa',(remote?'live-':'site-')+mode);
const sizes=process.argv.includes('--duel')?[2]:process.argv.includes('--trio')?[3]:[3,2];
const server=http.createServer((req,res)=>{
 res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync('build/pages/index.html'))
});
const pause=ms=>new Promise(done=>setTimeout(done,ms));
async function run(b,url,size){
 const contexts=[],pages=[],errors=[],signals=[],relay=new Set(),prefix=size+'-';
 const log=(...v)=>console.log(mode,size,...v);
 const ctx=async()=>{
  const c=await b.newContext({hasTouch:true,isMobile:true,deviceScaleFactor:1,viewport:{width:1000,height:540}});
  contexts.push(c);
  await c.addInitScript(({flat,down})=>{
   if(down){window.WebSocket=undefined;window.fetch=undefined}
   if(flat){const ctx=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes('webgl')?null:ctx.call(this,type,...args)}
   }
   const show=CanvasRenderingContext2D.prototype.fillText;
   const seen=window.screenLabels=[];
   CanvasRenderingContext2D.prototype.fillText=function(t,...args){
    if(this.canvas===document.querySelector('canvas')){
     seen.push(String(t));if(seen.length>320)seen.splice(0,100)
    }
    return show.call(this,t,...args)
   }
  },{flat,down});return c
 };
 const c=await ctx();
 const open=async(link,viewport,tab)=>{
  const page=tab||await (separate&&pages.length?await ctx():c).newPage();
  const n=pages.length;
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.ok()&&r.url().endsWith('/v1/room'))relay.add(n)});
  page.on('websocket',ws=>{
   const tag={open:0,offers:0,answers:0,bad:0};signals.push(tag);
   ws.on('framereceived',m=>{
    try{const v=JSON.parse(m.payload);
     if(v.type==='OPEN')tag.open++;
     if(v.type==='OFFER')tag.offers++;
     if(v.type==='ANSWER')tag.answers++
    }catch{}
   });
   ws.on('framesent',m=>{try{const v=JSON.parse(m.payload);if(!['HEARTBEAT','OFFER','ANSWER','CANDIDATE'].includes(v.type))tag.bad++}catch{tag.bad++}})
  });
  page.setDefaultTimeout(separate?32000:15000);
  await page.setViewportSize(viewport);
  const zone=k=>page.locator('[data-action="'+k+'"]');
  const wait=async k=>zone(k).waitFor({state:'attached'});
  const tap=async k=>{await wait(k);const [x,y]=await zone(k).evaluate(b=>[+b.dataset.x,+b.dataset.y]);await page.touchscreen.tap(x,y)};
  const snap=async k=>{
   let image=sharp(await page.screenshot());
   if(viewport.height>viewport.width)image=image.rotate(270);
   await image.png().toFile(path.join(dir,prefix+n+'-'+k+'.png'))
  };
  const read=()=>page.evaluate(()=>window.screenLabels.slice(-70));
  const client={page,zone,wait,tap,snap,read};pages.push(client);
  if(link)await page.goto(link);
  await page.locator('#nav button').first().waitFor({state:'attached'});
  return client
 };
 const all=fn=>Promise.all(pages.map(fn));
 try{
  const a=await open(url+'?players='+size,{width:1280,height:720});
  await a.wait('host');assert.equal(signals.length,0);assert.equal(relay.size,0);
  assert((await a.zone('host').textContent()).includes(size===3?'三':'双'));
  await a.snap('select');await a.tap('host');await a.wait('newTab');
  const getCode=async()=>a.page.evaluate(()=>window.screenLabels.slice().reverse().find(v=>/^房间号\s+\d{6}$/.test(v))?.match(/\d{6}/)?.[0]);
  const code=await getCode();assert(code&&code.length===6);
  await a.snap('room');log('room active, discovery',signals.map(s=>s.open));
  await a.tap('roomSubjects');await a.tap('subject1');await a.tap('unit2');await a.tap('roomBack');await a.wait('ready');
  assert((await a.zone('roomSubjects').textContent()).includes('1 单元'));
  const peer=await open(url+'?join='+code,{width:390,height:844});
  await peer.tap('joinRoom');await peer.wait('ready');
  log('link joined');await peer.snap('join');
  await a.tap('ready');await peer.tap('ready');
  if(size===3){
   const third=await open(url,{width:844,height:390});await third.snap('home');
   await third.tap('friends');await third.tap('join');for(const digit of code)await third.tap('digit'+digit);
   await third.tap('joinRoom');await third.wait('ready');await third.snap('roster');
   log('code joined');await third.tap('ready')
  }
  await all(s=>s.wait('challenge'));
  await all(s=>s.snap('battle'));
  const issued=Date.now();
  await all((s,i)=>s.tap('port'+(size+i)));
  if(separate&&relay.size){
   // Never treat an optimistic order as a confirmed departure. Observe the
   // authoritative ship label after it returns through the host.
   const samples=await all(async s=>{
    await s.page.waitForFunction(()=>document.querySelector('[data-action=ship0]')?.textContent.includes('→'),null,{timeout:4500});
    return Date.now()-issued
   });log('confirmed orders in ms',samples)
  }else await pause(550);
  for(const [i,s] of pages.entries()){
   const label=await s.zone('ship0').textContent();
   assert(label.includes('→'),[i,label].join(' '));
  }
  log('simultaneous orders');
  await all(s=>s.tap('boost'));await all(s=>s.tap('challenge'));await all(s=>s.wait('option0'));
  await all((s,i)=>s.tap('option'+(i+1)));
  await all(s=>s.wait('back'));await all(s=>s.tap('back'));
  // Reload one guest with the invitation intact, then reclaim the same seat.
  await peer.page.reload();await peer.wait('confirm');await peer.tap('confirm');
  await peer.wait('challenge');log('guest resumed');
  if(complete&&size===3){
   // Let real time elapse. No test clock, state write or forced winner.
   await a.page.waitForFunction(()=>window.screenLabels.some(t=>/^02:3[0-9]$/.test(t)),null,{timeout:50000});
   await all(s=>s.snap('score'));
   await all(s=>s.zone('again').waitFor({state:'attached',timeout:190000}));
   const results=await all(async s=>(await s.read()).filter(t=>/^\d+\.\d 分$/.test(t)).slice(-3));
   assert.equal(results[0].length,3);
   assert(results[0].every(v=>parseFloat(v)>0));
   assert.deepEqual(results[0],results[1]);assert.deepEqual(results[0],results[2]);
   log('full match, all screens agreed',results[0])
  }else if(size===3){
   await a.tap('pause');await a.tap('surrender');await a.tap('confirm');await pause(300);
   assert.equal(await a.zone('challenge').count(),0);
   await pages[2].tap('port5');await a.snap('watch');
   await pages[2].tap('pause');await pages[2].tap('surrender');await pages[2].tap('confirm');
  }else{
   await peer.tap('pause');await peer.tap('surrender');await peer.tap('confirm')
  }
  await all(s=>s.wait('again'));await all(s=>s.snap('result'));
  assert.equal(signals.some(x=>x.bad>0),false);
  if(separate)assert(relay.size===size||signals.some(x=>x.offers>0)&&signals.some(x=>x.answers>0));
  if(down)assert.equal(relay.size,0);
  if(relay.size)log('room service seats',relay.size);
  assert.deepEqual(errors,[]);log('PASS all scoreboards',signals)
 }catch(e){
  console.error('failed',errors,signals);
  for(const [i,s] of pages.entries()){
   console.error('seat',i,(await s.read()).slice(-22).join('|').replace(/\d{6}/g,'******').slice(0,200));
   await s.snap('error').catch(()=>{})
  }
  throw e
 }finally{for(const c of contexts)await c.close()}
}
(async()=>{
 fs.mkdirSync(dir,{recursive:true});
 if(!remote)await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const b=await browser();
 try{for(const size of sizes)await run(b,remote||'http://127.0.0.1:'+server.address().port+'/',size)}
 finally{await b.close();if(!remote)server.close()}
})().catch(e=>{console.error(e.message.replace(/\d{6}/g,'******'));process.exitCode=1;server.close()})
