'use strict';
// Render a Chinese word mark once, so it looks the same on small devices
// regardless of which Chinese fonts the host offers.
const {chromium}=require('playwright'), sharp=require('sharp');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
 const page=await b.newPage();
 const png=await page.evaluate(async()=>{
  let c=document.createElement('canvas');c.width=1460;c.height=450;let ctx=c.getContext('2d');
  const face=new FontFace('Headline','local("Source Han Serif SC Heavy"),local("SourceHanSerifSC-Heavy"),local("STKaiti")',{weight:'900'});
  try{await face.load();document.fonts.add(face)}catch(e){}
  ctx.translate(718,0);ctx.transform(1,0,-.055,1,12,0);
  ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.lineJoin='round';ctx.lineCap='round';
  const gold=ctx.createLinearGradient(0,55,0,318);
  for(let [v,color] of [[0,'#fffde8'],[.34,'#fff2c4'],[.61,'#ffdc87'],[.63,'#ffc65c'],[.82,'#fbd486'],[1,'#fff2ba']])gold.addColorStop(v,color);
  const text='北港纪元';
  for(let j=0;j<4;j++){
   const x=(j-1.5)*330,s=j===0||j===3?331:312;const y=296+(s-312)/2;
   ctx.font='900 '+s+'px Headline,"Source Han Serif SC","KaiTi",serif';
   ctx.shadowColor='#04182f';ctx.shadowOffsetY=15;ctx.shadowBlur=18;
   ctx.lineWidth=18;ctx.strokeStyle='#071c3c';ctx.strokeText(text[j],x,y+7);
   ctx.shadowColor='transparent';ctx.lineWidth=11;ctx.strokeStyle='#996023';ctx.strokeText(text[j],x,y+6);
   ctx.lineWidth=6;ctx.strokeStyle='#ffedb7';ctx.strokeText(text[j],x,y-1);
   ctx.fillStyle=gold;ctx.fillText(text[j],x,y)
  }
  return c.toDataURL();
 });
 await sharp(Buffer.from(png.split(',')[1],'base64')).trim({threshold:4}).resize({width:1100}).png({palette:true,colours:180}).toFile('game/assets/title.png');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
