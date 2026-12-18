'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),http=require('node:http'),{browser,view}=require('../tools/browser.cjs');
const sharp=require('sharp'),qr=require('./qrcheck/node_modules/jsqr'),crypto=require('node:crypto');
const base='https://xyxjxyxj11-stack.github.io/northport-demo/';
const sources=['index.html','.nojekyll','README.md','northport-qr.png'];
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const directory=process.argv[2]||'build/pages';
async function test(){
 const page=fs.readFileSync(directory+'/index.html'),out=[];
 for(const f of sources){
  const data=fs.readFileSync(directory+'/'+f);
  assert.equal(sha(data),sha(fs.readFileSync('build/pages/'+f)));
  out.push({name:f,size:data.length,sha:sha(data)})
 }
 assert(!/C:[\\\/]Users|E:[\\\/]IAL|ghp_[a-zA-Z0-9]{20,}|github_pat_|BEGIN (?:RSA |OPENSSH )?PRIVATE KEY|WECHAT_APP_SECRET|api\.weixin\.qq\.com/i.test(page.toString()));
 for(let size of [148,234,624]){
  const {data,info}=await sharp(directory+'/northport-qr.png').resize(size,size).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(qr(new Uint8ClampedArray(data),info.width,info.height)?.data,base);
 }
 let requests=[];
 const server=http.createServer((req,res)=>{
  const path=req.url.split('?')[0];requests.push(path);
  if(path!=='/northport-demo/'){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(page)
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 const url='http://127.0.0.1:'+server.address().port+'/northport-demo/';
 const b=await browser();try{
  for(const [w,h] of [[844,390],[1024,768],[390,844],[1280,720]]){
   let v=await view(b,w,h,url+'?join=123456',w!==1280);let outbound=[];
   v.p.on('websocket',()=>outbound.push('socket'));v.p.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('data:'))outbound.push(r.url().split('/')[2])});
   await v.wait('shareDemo');assert.equal(await v.zone('friends').count(),0);await v.click('shareDemo');await v.wait('copyDemo');
   if(w===844||w===1280)await v.snap('pages-share-'+w);
   if(w===1280){await v.p.context().grantPermissions(['clipboard-read','clipboard-write']);await v.click('copyDemo');assert.equal(await v.p.evaluate(()=>navigator.clipboard.readText()),base)}
   await v.click('returnGame');await v.click('settings');await v.click('subject1');await v.click('start');await v.click('port2');await v.click('port3');await v.click('challenge');await v.click('translate');await v.click('option2');await v.click('back');
   await v.click('pause');await v.click('save');await v.p.reload();await v.click('ai');await v.wait('port2');
   const rec=await v.p.evaluate(()=>JSON.parse(localStorage.getItem('np.skirmish.v2')));
   assert.deepEqual(rec.units,[2,3]);assert.equal(rec.answers.length,1);assert.equal(rec.sim.players[0].moves,2);assert.deepEqual(outbound,[]);
   await v.close();console.log('OK',w,h)
  }
  assert(requests.every(n=>n==='/northport-demo/'));
  fs.writeFileSync('qa/pages-hashes.json',JSON.stringify(out,null,2));console.log('Verified 4 files, 3 QR sizes, sharing, persistence, touch and zero requests outside the preview.');
 }finally{await b.close();server.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
