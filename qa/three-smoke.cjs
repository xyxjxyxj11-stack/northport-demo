const {browser}=require('../tools/browser.cjs'),esbuild=require('esbuild');
(async()=>{const b=await browser();try{const p=await b.newPage({viewport:{width:960,height:540}});
p.on('console',m=>console.log(m.text().slice(0,500)));
const js=esbuild.buildSync({stdin:{contents:"window.Lib=Object.assign({},require('./src/mesh'),require('./src/space'),require('./src/renderer'))",resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text;
await p.addScriptTag({content:js});console.log(await p.evaluate(()=>{
const {Mesh,Renderer,model,camera,lightSpace}=Lib;
const c=document.body.appendChild(document.createElement('canvas'));c.width=960;c.height=540;
let r=new Renderer(c),draw=[];
for(let i=0;i<3;i++)draw.push({key:'a',matrix:model(-3+i*3,0,i%2,1,.23*i),build:()=>{let m=new Mesh();m.tube(0,-.1,0,1,.78,.45,'#eec36b');m.box(0,.56,0,.8,.8,.8,'#fffbe0');m.tube(0,.95,0,.69,.0,.74,'#2073bc',4,undefined,.785);return m.bake()}});
const scene={cam:camera(960,540,480,270,[0,0,0],13,0,.52,1320),sun:lightSpace(7),time:2,hero:false,reefs:[[-3,0,1],[0,1,1],[3,0,1]],draw,key:'qa'};
r.render(scene);return {gl:r.gl.getError(),count:r.buffers.size}}));await p.screenshot({path:'qa/first-gl.jpg'})}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
