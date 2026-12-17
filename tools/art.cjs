'use strict';
// The two source sheets are laid out on a 512px grid. Pack sprites with a
// little padding so their edges never bleed across cells at small scales.
const sharp = require('sharp');
const fs = require('node:fs/promises');
async function pack(name,cell,crops) {
 const out=[];
 for(let i=0;i<6;i++) {
  const [left,top,width,height]=crops[i];
  const buf=await sharp('art/'+name+'.png').extract({left,top,width,height})
   .resize({width:cell-4,height:cell-4,fit:'contain',background:{r:0,g:0,b:0,alpha:0}})
   .png().toBuffer();
  out.push({input:buf,left:(i%3)*cell+2,top:Math.floor(i/3)*cell+2});
 }
 await sharp({create:{width:3*cell,height:2*cell,channels:4,background:'#00000000'}})
  .composite(out).png({palette:true,colours:256,compressionLevel:9,effort:8,dither:0.5}).toFile('game/assets/'+name+'.png');
}
(async()=>{
 await Promise.all([
  sharp('art/hero.png').resize(1672).jpeg({quality:90,mozjpeg:true}).toFile('game/assets/hero.jpg'),
  sharp('art/sea.png').resize(1504).jpeg({quality:89,mozjpeg:true}).toFile('game/assets/sea.jpg'),
  pack('isles',390,[[0,0,509,474],[516,0,505,474],[1027,0,509,474],[12,503,474,478],[502,522,505,461],[1025,555,509,423]]),
  sharp('art/icons.png').resize(768,576).png({palette:true,colours:256,compressionLevel:9,effort:7}).toFile('game/assets/icons.png'),
  pack('ships',236,[[51,62,408,397],[505,4,520,482],[1050,42,463,443],[51,580,408,392],[505,514,520,487],[1050,556,465,448]])
 ]);
 for(let n of await fs.readdir('game/assets')) console.log(n,(await fs.stat('game/assets/'+n)).size)
})().catch(e=>{console.error(e);process.exitCode=1});
