'use strict';
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),sharp=require('sharp');
const root=path.resolve(__dirname,'..');
const url=pathToFileURL(path.join(root,'public/index.html')).href;
async function browser(){
 const exe=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
 const b=await chromium.launch({executablePath:fs.existsSync(exe)?exe:undefined,headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--no-default-browser-check']});
 return b;
}
async function view(b,w=1220,h=690,site=url,touch=false){
 const p=await b.newPage({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
 const errors=[];p.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack)});
 p.on('console',msg=>{if(['error','warning'].includes(msg.type())&&!msg.text().includes('favicon.ico'))console.warn(msg.text().slice(0,200))});
 p.setDefaultTimeout(4000);
 const zone=id=>p.locator('[data-action="'+id+'"]');
 const wait=async id=>zone(id).waitFor({state:'attached'});
 const click=async id=>{
  await wait(id);
  const [x,y]=await zone(id).evaluate(el=>[+el.dataset.x,+el.dataset.y]);
  if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
 };
 const labels=()=>p.locator('#nav button').evaluateAll(btns=>btns.map(v=>v.dataset.action+' '+v.textContent));
 const snap=async(name,size=1070)=>{
  await p.waitForTimeout(100);
  const bytes=await p.screenshot({type:'png'});
  const {width,height}=p.viewportSize();
  let pipeline=sharp(bytes);if(height>width)pipeline=pipeline.rotate(270);
  await pipeline.resize({width:size,withoutEnlargement:true}).jpeg({quality:92}).toFile(path.join(root,'qa',name+'.jpg'));
 };
 const close=async()=>{await p.close();assert.deepEqual(errors,[])};
 await p.goto(site);await p.waitForSelector('#nav button',{state:'attached'});
 return {p,zone,wait,click,labels,snap,close,errors};
}
module.exports={view,browser,root,url};
