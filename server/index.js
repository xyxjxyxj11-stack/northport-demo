'use strict';
const http=require('node:http'),os=require('node:os'),path=require('node:path'),fs=require('node:fs');
const {WebSocketServer}=require('ws'),QR=require('qrcode');
const {Arena}=require('./rooms'),{Journal}=require('./study'),M=require('../src/sim');
const {encoder}=require('../src/lan-frame');
const {gzipSync}=require('node:zlib'),{createHash}=require('node:crypto');
function lanIP(){
 const all=[];
 for(const [name,net] of Object.entries(os.networkInterfaces()))for(const a of net||[]){
  if(a.family!=='IPv4'||a.internal||! /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2[0-9]|3[01])\.)/.test(a.address))continue;
  const priority=/virtual|wsl|hyper|veth|loopback|vmware|vpn|tunnel|bluetooth|虚拟/i.test(name)?0:/Wi-?Fi|无线|WLAN/i.test(name)?3:2;
  all.push({priority,ip:a.address});
 }
 return all.sort((a,b)=>b.priority-a.priority)[0]?.ip||''
}
function json(res,n,obj){if(!res.headersSent)res.writeHead(n,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))}
async function parseBody(req){
 if(!String(req.headers['content-type']).toLowerCase().startsWith('application/json'))throw Error('INVALID');
 let array=[],length=0;
 for await(const bytes of req){
  length+=bytes.length;if(length>420000)throw Error('SIZE');array.push(bytes)
 }
 return JSON.parse(Buffer.concat(array).toString('utf8'))
}
function makeServer({lan=false,external='',arena=new Arena(),journal=new Journal(),dir,interfaceIP='',mount=''}={}){
 const web=dir||[path.join(__dirname,'../public'),path.join(__dirname,'public')].find(d=>fs.existsSync(path.join(d,'index.html')));
 const webHTML=fs.readFileSync(path.join(web,'index.html'));
 const zipped=gzipSync(webHTML,{level:5});
 const tag='W/"'+createHash('sha256').update(webHTML).digest('hex').slice(0,24)+'"';
 const advertised=mount?new URL(mount).origin:external?new URL(external).origin:'';
 const local=lan?(interfaceIP||lanIP()):'';
 const host=local||'127.0.0.1';
 const base=()=>mount||advertised||'http://'+host+':'+server.address().port;
 const allowedOrigin=req=>{
  if(mount)return req.headers.origin===advertised;
  if(!req.headers.origin)return true;
  try{
   let x=new URL(req.headers.origin),s=x.hostname;
   if(x.origin===advertised||x.origin===base()||s==='servicewechat.com'&&x.protocol==='https:')return true;
   return ['localhost','127.0.0.1',local].includes(s)&&x.protocol==='http:'&&x.port===String(server.address().port)
  }catch{return false}
 };
 const mainQR=async url=>QR.toDataURL(url,{width:380,margin:2,errorCorrectionLevel:'M',color:{dark:'#07263B',light:'#FFFFFF'}});
 const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Frame-Options','SAMEORIGIN');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; media-src data:; connect-src 'self' ws://127.0.0.1:* ws://localhost:* "+(advertised||base()).replace(/^http/,'ws')+"; base-uri 'none'; form-action 'none';");
  try{
   const url=new URL(req.url,'http://local.invalid'),r=url.pathname;
   if(req.method==='GET'&&(r==='/'||r==='/index.html')){
    res.setHeader('Vary','Accept-Encoding');res.setHeader('Cache-Control','private, no-cache');res.setHeader('ETag',tag);
    if(req.headers['if-none-match']===tag){res.writeHead(304);res.end();return}
    const compress=/(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding']||'');
    const bytes=compress?zipped:webHTML;
    if(compress)res.setHeader('Content-Encoding','gzip');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':bytes.length});res.end(bytes);return
   }
   if(req.method==='GET'&&r==='/health')return json(res,200,{service:'northport',version:M.VERSION,lan:!!local,cloud:journal.enabled});
   if(req.method==='GET'&&!mount&&r==='/phone'){
    const link=base()+'/',qr=await mainQR(link);
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    res.end('<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>北港纪元 · 手机试玩</title><style>body{text-align:center;background:#08223c;color:#d8f2fa;font:18px system-ui;line-height:1.7;margin:6vh 3vw}h1{color:#ffdd9b;margin-bottom:0}img{width:min(63vw,310px);border-radius:10px}a{display:inline-block;text-decoration:none;border:1px solid #ffe8a0;border-radius:10px;color:#30210c;background:#ffc66a;font-weight:bold;padding:12px 36px}</style><h1>北港纪元</h1><p>'+(local||advertised?'手机和平板连同一 Wi-Fi，扫码打开游戏':'这是本机模式。如需手机扫码，请启动局域网联机。')+'</p>'+(local||advertised?'<img alt="游戏入口二维码" src="'+qr+'"><p>'+link+'</p>':'')+'<p><a href="/">在本机开始</a></p><p>一人创建双人或三人房，其他人扫码或输入六位房间号。各自选科，全部准备后同时出航。</p></html>');return
   }
   if(req.method==='GET'&&/^\/invite\/\d{6}$/.test(r)){
    const code=r.slice(8);if(!arena.has(code))return json(res,404,{error:'ROOM'});
    const link=base()+'/?join='+code;
    return json(res,200,{link,qr:await mainQR(link),lan:mount?!!local:!!(local||advertised)})
   }
   if(req.method==='POST'&&!mount&&r==='/study'){
    if(!journal.enabled)return json(res,503,{error:'OFF'});
    if(!allowedOrigin(req))return json(res,403,{error:'FORBIDDEN'});
    const out=await journal.sync(await parseBody(req));return json(res,200,out)
   }
   json(res,404,{error:'NOT_FOUND'})
  }catch(e){
   const status=e.message==='SIZE'?413:e.message==='AUTH'?401:e.message==='INVALID'||e.name==='SyntaxError'?400:500;
   json(res,status,{error:'REQUEST'})
  }
 });
 const wss=new WebSocketServer({noServer:true,perMessageDeflate:false,maxPayload:4096});
 server.on('upgrade',(req,socket,head)=>{
  if(req.url!=='/match'||!allowedOrigin(req)||wss.clients.size>=230){socket.destroy();return}
  wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws))
 });
 wss.on('connection',ws=>{
  ws.lastSeen=Date.now();
  let encode=null;
  const client=arena.add(m=>{
   if(ws.readyState!==1)return;
   // A stalled consumer must resynchronise from a fresh full frame. Never
   // silently skip a patch or strand a final score in the outbound queue.
   if(ws.bufferedAmount>=300000){ws.terminate();return}
   ws.send(JSON.stringify(encode?encode(m):m))
  },()=>ws.close());
  ws.northport=client;
  ws.on('message',(buf,binary)=>{
   if(binary)return;
   ws.lastSeen=Date.now();
   try{
    const message=JSON.parse(buf.toString('utf8'));
    if(!client.r&&message?.type==='hello'&&message.delta===1)encode=encoder();
    arena.message(client,message)
   }
   catch{if(ws.readyState===1)ws.send(JSON.stringify({type:'denied',msg:'消息无效'}))}
  });
  ws.on('error',()=>ws.terminate());
  ws.on('pong',()=>{ws.lastSeen=Date.now()});
  ws.on('close',()=>arena.leave(client));
 });
 let interval=null,ping=null;
 const start=()=>{
  if(interval)return;
  interval=setInterval(()=>arena.pulse(),50);
  ping=setInterval(()=>{
   for(const ws of wss.clients){
    if(Date.now()-ws.lastSeen>7000||!ws.northport.r&&Date.now()-ws.northport.since>15000){ws.terminate();continue}
    if(ws.readyState===1)ws.ping()
   }
  },2000)
 };
 if(mount)start();else server.on('listening',start);
 server.on('close',()=>{clearInterval(interval);clearInterval(ping)});
 const stop=async()=>{
  for(const ws of wss.clients)ws.terminate();
  if(mount)server.emit('close');else await new Promise(resolve=>server.close(resolve))
 };
 const classrooms=()=>Array.from(arena.rooms.values()).filter(r=>!r.ended).map(r=>({
  code:r.room,count:r.seats.filter(Boolean).length,size:r.seats.length,
  online:r.seats.filter(s=>s?.c).length,ready:r.seats.filter(s=>s?.ready).length,
  playing:!!r.game,quick:r.quick
 }));
 return {server,wss,arena,stop,base,local,host,classrooms,
  projector:url=>QR.toDataURL(url,{width:800,margin:4,errorCorrectionLevel:'Q',color:{dark:'#092338',light:'#FFFFFF'}})
 }
}
function run(){
 const args=process.argv.slice(2);const lan=args.includes('--lan'),portIdx=args.indexOf('--port');
 const port=Number(portIdx!==-1?args[portIdx+1]:process.env.NORTHPORT_PORT||(lan?8733:8732));
 const app=makeServer({lan,external:process.env.NORTHPORT_ORIGIN||'',interfaceIP:process.env.NORTHPORT_LAN_IP||''});
 app.server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port already in use. Close the previous instance or choose another port.':'Cannot start local preview. '+e.code);process.exitCode=1});
 app.server.listen(port,lan&&app.local?'0.0.0.0':'127.0.0.1',()=>{
  const home='http://127.0.0.1:'+app.server.address().port;
  console.log('Northport IAL   '+home+'/');
  if(lan)console.log(app.local?'LAN   '+app.base()+'/     QR   '+home+'/phone':'No private IPv4 interface found. Local access only.');
  if(args.includes('--open'))require('node:child_process').spawn('rundll32.exe',['url.dll,FileProtocolHandler',home+(lan?'/phone':'/')],{windowsHide:true,stdio:'ignore'}).unref();
 })
}
if(require.main===module)run();
module.exports={makeServer,lanIP,run};
