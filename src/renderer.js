'use strict';
const shaders=require('./tide-shaders'),{light,random,clamp}=require('./space');
let waveData;
function noise(){
 if(waveData)return waveData;
 const w=128,s=w*w,raw=new Float32Array(s),out=new Uint8Array(s*4),rnd=random(73657);
 // Periodic value noise and its gradients. The normal map is generated
 // once rather than recomputing all the octaves for every fragment.
 for(let n=4;n<=64;n*=2){
  const values=Float32Array.from({length:n*n},()=>rnd()-.5),weight=1.1*Math.pow(4/n,.49);
  const smooth=t=>t*t*(3-2*t);
  const pick=(x,y)=>values[(x%n)+(y%n)*n];
  for(let i=0;i<s;i++){
   const x=i%w*n/w,y=(i/w|0)*n/w,u=x|0,v=y|0,a=smooth(x-u),b=smooth(y-v);
   const q=(pick(u,v)*(1-a)+pick(u+1,v)*a)*(1-b)+(pick(u,v+1)*(1-a)+pick(u+1,v+1)*a)*b;
   raw[i]+=q*weight;if(n===8)out[i*4+3]=clamp(raw[i]*245+128,0,255)
  }
 }
 for(let j=0;j<s;j++){
  const dx=(raw[j%w===w-1?j-w+1:j+1]-raw[j%w===0?j+w-1:j-1]),dz=raw[(j+w)%s]-raw[(j+s-w)%s];
  out[j*4]=clamp(dx*427+128,0,255);out[j*4+1]=clamp(dz*427+128,0,255);
  out[j*4+2]=clamp(raw[j]*275+128,0,255)
 }
 waveData=out;return out
}
function compile(gl,v,f){
 const pg=gl.createProgram();
 for(let [code,type] of [[v,gl.VERTEX_SHADER],[f,gl.FRAGMENT_SHADER]]){
  const sh=gl.createShader(type);gl.shaderSource(sh,code);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error('3D shader '+gl.getShaderInfoLog(sh));
  gl.attachShader(pg,sh);gl.deleteShader(sh)
 }
 gl.linkProgram(pg);
 if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error('3D program '+gl.getProgramInfoLog(pg));
 const uniforms={},attributes={};
 for(let i=0;i<gl.getProgramParameter(pg,gl.ACTIVE_UNIFORMS);i++){
  const n=gl.getActiveUniform(pg,i).name;uniforms[n.replace(/\[0\]$/,'')]=gl.getUniformLocation(pg,n)
 }
 for(let i=0;i<gl.getProgramParameter(pg,gl.ACTIVE_ATTRIBUTES);i++){
  const n=gl.getActiveAttrib(pg,i).name;attributes[n]=gl.getAttribLocation(pg,n)
 }
 return {pg,u:uniforms,a:attributes}
}
function texture(gl,w,h,data,filter,repeat){
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
 return t
}
function frame(gl,w,h,filter){
 const tex=texture(gl,w,h,null,filter,false);
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
 const buf=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,buf);
 gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,buf);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('3D framebuffer');
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);return {fb,tex,w,h,buf}
}
class Renderer{
 constructor(canvas){
  this.canvas=canvas;const opt={alpha:true,premultipliedAlpha:true,antialias:true,depth:true,stencil:false,preserveDrawingBuffer:false};
  const gl=canvas.getContext('webgl',opt)||canvas.getContext('experimental-webgl',opt);
  if(!gl||!gl.createShader)throw Error('WebGL unavailable');
  this.gl=gl;this.init();
  if(canvas.addEventListener){
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true});
   canvas.addEventListener('webglcontextrestored',()=>{try{this.init();this.lost=false}catch(_){this.lost=true}})
  }
 }
 init(){
  const gl=this.gl;
  this.solid=compile(gl,shaders.solidVS,shaders.solidFS);
  this.depth=compile(gl,shaders.solidVS,shaders.shadowFS);
  this.ocean=compile(gl,shaders.oceanVS,shaders.oceanFS);
  this.wash=compile(gl,shaders.wakeVS,shaders.wakeFS);
  this.noise=texture(gl,128,128,noise(),gl.LINEAR,true);
  this.sun=frame(gl,1024,1024,gl.NEAREST);
  this.mirror=frame(gl,512,288,gl.LINEAR);
  this.quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  this.strip=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.strip);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,-1,0,1,1,-1,1,1]),gl.STATIC_DRAW);
  this.buffers=new Map();this.last=0;this.worldKey='';gl.disable(gl.CULL_FACE);
 }
 resize(w,h){
  const c=this.canvas;if(w!==c.width||h!==c.height){c.width=w;c.height=h;this.last=-2}
 }
 clearBuffers(){
  for(const {buffer} of this.buffers.values())this.gl.deleteBuffer(buffer);
  this.buffers.clear()
 }
 bindTexture(unit,tex,uniform){
  const g=this.gl;g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,tex);g.uniform1i(uniform,unit)
 }
 shade(u,studio=false){
  const g=this.gl;this.bindTexture(1,this.sun.tex,u.shade);g.uniform1f(u.shadowPixel,studio?0:1/this.sun.w)
 }
 target(fb,white=false){
  const gl=this.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb?.fb||null);
  gl.viewport(0,0,fb?.w||this.canvas.width,fb?.h||this.canvas.height);
  if(white)gl.clearColor(1,1,1,1);else gl.clearColor(0,0,0,0);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 }
 objects(scene,prog,pass){
  const g=this.gl,{pg,u,a}=prog,shadow=pass==='shadow',mirrored=pass==='mirror';
  g.enable(g.DEPTH_TEST);g.useProgram(pg);
  g.uniformMatrix4fv(u.view,false,shadow?scene.sun:scene.cam.matrix);
  g.uniform1f(u.time,scene.time);g.uniform1f(u.mirror,mirrored?-1:1);
  if(!shadow){
   g.uniformMatrix4fv(u.sunSpace,false,scene.sun);g.uniform3fv(u.lightDir,light);g.uniform1f(u.hero,+scene.hero);
   g.uniform3fv(u.eye,scene.cam.eye);this.shade(u,pass==='studio');
   g.uniform2f(u.twilight,scene.dusk||0,scene.night||0);g.uniform1f(u.opacity,1)
  }
  const attrs=[[a.position,3,0],[a.normal,3,12],[a.pigment,3,24],[a.cloth,2,36]].filter(v=>v[0]!==undefined);
  for(const [index] of attrs)g.enableVertexAttribArray(index);
  let prev=null;
  for(const row of scene.draw){
   if((shadow&&row.noShade)||(mirrored&&row.noMirror))continue;
   const key=row.key;
   let b=this.buffers.get(key);
   if(!b){
    const data=row.build();
    if(!data.length)continue;
    b={buffer:g.createBuffer(),count:data.length/11};
    g.bindBuffer(g.ARRAY_BUFFER,b.buffer);g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW);this.buffers.set(key,b)
   }
   if(prev!==b){
    g.bindBuffer(g.ARRAY_BUFFER,b.buffer);
    for(const [index,count,offset] of attrs)g.vertexAttribPointer(index,count,g.FLOAT,false,44,offset);
    prev=b
   }
   if(row.opacity!=null)g.uniform1f(u.opacity,row.opacity);
   g.uniformMatrix4fv(u.world,false,row.matrix);
   g.drawArrays(g.TRIANGLES,0,b.count)
  }
  for(const [index] of attrs)g.disableVertexAttribArray(index)
 }
 water(scene){
  const gl=this.gl,{pg,u,a}=this.ocean,cam=scene.cam;
  gl.disable(gl.DEPTH_TEST);gl.useProgram(pg);
  gl.uniform3fv(u.rayX,cam.rays[0]);gl.uniform3fv(u.rayY,cam.rays[1]);gl.uniform3fv(u.forward,cam.rays[2]);
  gl.uniform1f(u.time,scene.time);gl.uniform3fv(u.eye,cam.eye);
  gl.uniform2f(u.twilight,scene.dusk||0,scene.night||0);
  gl.uniformMatrix4fv(u.sunSpace,false,scene.sun);gl.uniform1f(u.hero,+scene.hero);
  const reefs=new Float32Array(27);reefs.fill(-1000);
  scene.reefs.forEach((v,i)=>reefs.set(v,i*3));gl.uniform3fv(u.reefs,reefs);
  this.bindTexture(0,this.noise,u.waves);this.shade(u);
  this.bindTexture(2,this.mirror.tex,u.reflection);gl.uniform1f(u.reflectOn,1);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);gl.enableVertexAttribArray(a.corner);
  gl.vertexAttribPointer(a.corner,2,gl.FLOAT,false,8,0);gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(a.corner)
 }
 wakes(scene){
  const gl=this.gl,{pg,u,a}=this.wash;
  gl.useProgram(pg);gl.uniformMatrix4fv(u.view,false,scene.cam.matrix);
  this.bindTexture(0,this.noise,u.waves);
  gl.bindBuffer(gl.ARRAY_BUFFER,this.strip);gl.enableVertexAttribArray(a.corner);
  gl.vertexAttribPointer(a.corner,2,gl.FLOAT,false,8,0);
  for(const b of scene.wakes){
   gl.uniformMatrix4fv(u.world,false,b.matrix);gl.uniform3f(u.drive,b.power,b.length,b.flow);
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
  }
  gl.disableVertexAttribArray(a.corner)
 }
 // The navigation instruments, models and trophies share the world's
 // mesh cache. One transparent pass per frame keeps WebGL context use low.
 inlays(scenes){
  if(this.lost||!scenes.length)return;
  this.target(null);
  for(const s of scenes)this.objects(s,this.solid,'studio')
 }
 render(scene){
  if(this.lost||this.gl.isContextLost?.())return false;
  if(this.worldKey!==scene.key){this.worldKey=scene.key;this.last=-2}
  if(scene.time-this.last>.08||this.last<0||scene.refresh){
   this.target(this.sun,true);this.objects(scene,this.depth,'shadow');this.last=scene.time
  }
  this.target(this.mirror);this.objects(scene,this.solid,'mirror');
  this.target(null);this.water(scene);this.objects(scene,this.solid,'normal');
  if(scene.motes?.length||scene.wakes?.length){
   const g=this.gl;
   g.enable(g.BLEND);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA);g.depthMask(false);
   try{
    if(scene.wakes?.length)this.wakes(scene);
    if(scene.motes?.length)this.objects({...scene,draw:scene.motes},this.solid,'glass')
   }
   finally{g.depthMask(true);g.disable(g.BLEND)}
  }
  return true
 }
}
module.exports={Renderer};
