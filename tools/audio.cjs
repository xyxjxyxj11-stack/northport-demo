'use strict';
// Original 16-bar pentatonic harbour waltz. Synthesis is local, even for
// the plucked voices, surf noise, transition chimes and signal bell.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const hz=24000,tau=Math.PI*2,assets=path.join(__dirname,'../game/assets');
let buf,random=13789;
function rand(){random=Math.imul(48271,random)>>>0;return random/2147483648-1}
function begin(d){buf=new Float32Array(Math.round(d*hz))}
function voice(start,n,secs,amp,instrument=0){
 const freq=440*2**((n-69)/12),offset=Math.floor(start*hz);
 for(let i=0;i<secs*hz;i++){
  let t=i/hz,attack=[.009,.17,.003,.075][instrument],fall=[4.8,1.2,6,2.4][instrument];
  const theta=tau*freq*t+(instrument===1?.012*Math.sin(t*25)*Math.min(1,t*2):0);
  let tone=Math.sin(theta)+.22*Math.sin(theta*(instrument===2?2.03:2))*Math.exp(-2*t);
  if(instrument===0)tone+=.18*Math.sin(theta*3.001)*Math.exp(-5*t);
  if(instrument===2)tone+=.27*Math.sin(theta*4.12)*Math.exp(-4*t);
  if(instrument===3)tone+=.5*Math.sin(theta*.501);
  const env=Math.min(1,t/attack)*Math.exp(-fall*t/secs)*Math.min(1,(secs-t)/.16);
  buf[(offset+i)%buf.length]+=amp*tone*env
 }
}
function wind(start,secs,amp){
 let a=0,b=0;
 for(let i=0;i<secs*hz;i++){
  let v=rand();a+=.06*(v-a);b+=.009*(v-b);
  buf[(Math.floor(hz*start)+i)%buf.length]+=(a*.65+b*1.5)*amp*Math.sin(Math.PI*i/hz/secs)**2;
 }
}
function echo(lag,amount){let j=Math.round(lag*hz);const src=buf.slice();for(let i=0;i<buf.length;i++)buf[(i+j)%buf.length]+=src[i]*amount}
function save(name,bitrate='56k'){
 let data=Buffer.from(buf.buffer);
 const ff=spawnSync('ffmpeg.exe',['-hide_banner','-loglevel','error','-f','f32le','-ar',String(hz),'-ac','1','-i','pipe:0','-map_metadata','-1','-codec:a','libmp3lame','-b:a',bitrate,'-y',path.join(assets,name+'.mp3')],{input:data,windowsHide:true});
 if(ff.status!==0)throw ff.error||new Error(String(ff.stderr))
}
const beat=.75,bar=3*beat;
begin(bar*16);
let c=[[50,57,62,66],[45,52,57,64],[47,54,59,62],[43,50,55,59],[50,57,62,66],[52,59,64,67],[43,50,55,59],[45,52,57,64],[47,54,59,62],[43,50,55,59],[45,52,57,61],[50,57,62,66],[40,47,52,59],[43,50,55,59],[45,52,57,61],[50,57,62,66]];
let melody=[[74,76,78],[76,73],[71,74,76],[79,78],[74,69,74],[76,79,83],[81,79,76],[73,69],[71,74,78],[79,83],[81,76,73],[74,78],[76,74,71],[67,71,74],[73,76,69],[74]];
c.forEach((ch,b)=>{
 let at=bar*b;
 voice(at,ch[0],bar*1.3,.097,3);voice(at+.024,ch[2],bar,.057,1);
 for(let j=0;j<5;j++)voice(at+(j+.97)*beat/2,ch[[1,2,3,2,1][j]]+(b>7?12:0),.95,[.053,.043,.06,.034,.044][j],0);
 melody[b].forEach((note,i)=>voice(at+beat*i+.06,note,i===melody[b].length-1?1.65:1.09,.075,i===0&&b%3===0?1:0));
 if(b%4===0)voice(at+.17,ch[2]+24,3,.017,2);
 if(!(b%2))wind(at,6.4,.12);
});
echo(.245,.19);echo(.482,.09);save('tide','56k');
for(let [file,notes,step,tail] of [
 ['tap',[74],.04,.15],['coin',[83,90,95],.085,.6],['bell',[74,81],.085,.78],
 ['no',[62,57],.12,.45],['win',[62,66,69,74,78,81,86],.125,1.42],
 ['sail',[62,69,74],.09,.64]
]){
 begin(notes.length*step+tail+.05);
 notes.forEach((n,i)=>voice(.005+i*step,n,tail,file==='tap'?.28:.235,file==='coin'||file==='bell'?2:0));
 if(file==='sail')wind(0,.59,.5);
 if(file==='win')voice(.22,50,1.64,.18,1);
 save(file);
}
