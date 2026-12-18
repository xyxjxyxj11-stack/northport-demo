const {browser}=require('../tools/browser.cjs'),esbuild=require('esbuild');
(async()=>{const b=await browser();try{const p=await b.newPage({viewport:{width:1138,height:640}});
p.on('console',m=>console.log(m.text().slice(0,500)));
const js=esbuild.buildSync({stdin:{contents:"window.Lib=Object.assign({},require('./src/archipelago'),require('./src/space'),require('./src/renderer'),require('./src/sim'))",resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text;
await p.addScriptTag({content:js});await p.evaluate(()=>{const c=document.body.appendChild(document.createElement('canvas'));document.body.style.margin=0;c.width=1138;c.height=640;window.r=new Lib.Renderer(c)});
for(const page of ['home','map','zoom','long']){
 console.log(await p.evaluate(page=>{
 const {model,scene,harborView,mapCamera,board,create,port,craft,fringe}=Lib;
 const a={ui:{w:1138,h:640,t:2},top:0,bottom:0,safe:0,lens:{yaw:0,tilt:0,x:0,z:0,zoom:1},sim:create(317,1,page!=='long')};
 if(page==='zoom')a.lens={yaw:.73,tilt:-.29,x:-4.206,z:0,zoom:2.43};
 const pts=board(a),cam=mapCamera(a,pts);
 const m=page==='home'?harborView(a):scene(cam,1,'quick');
 if(page!=='home'){
 m.put('fringe',fringe,model());
 pts.forEach(({x,z,r},i)=>port(m,i,x,z,r,i===3?0:i===4?1:-1));
 for(let p=0;p<2;p++)for(let i=0;i<2;i++)craft(m,p,i,pts[p].x+(p===0?1.467:-1.467),pts[p].z+(i-.5)*.924,i===1?.392:.342,p===0?-.425:2.761,false);
 }
 r.render(m);return [page,r.gl.getError(),pts.map(v=>{const q=cam.project(v.x,0,v.z);return [+q.x.toFixed(0),+q.y.toFixed(0)]})]
 },page));
 await p.screenshot({path:'qa/arch-'+page+'.jpg',quality:95})}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
