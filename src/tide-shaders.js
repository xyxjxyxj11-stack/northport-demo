'use strict';
// GLSL ES 1.00 for phone browsers and WeChat. The mirrored scene is drawn
// below y=0 separately so ripples can refract it independently of the HUD.
const solidVS = 'precision highp float;\n' + [
 'attribute vec3 position,normal,pigment;',
 'attribute vec2 cloth;',
 'uniform mat4 world,view,sunSpace;',
 'uniform float time,mirror;',
 'varying vec3 P,N,C,S;',
 'varying float glow;',
 'void main(){',
 ' vec3 p=position;',
 ' if(cloth.x>0.0){',
 '  float t=time*4.1-p.x*8.0+1.5*p.y+world[3].x;',
 '  p.z+=cloth.x*(sin(t)*.052+cos(t*1.6)*.016);',
 '  p.y+=cloth.x*sin(t*1.12)*.023;',
 ' }',
 ' P=(world*vec4(p,1.)).xyz;',
 ' N=normalize(mat3(world)*normal);C=pigment;glow=cloth.y;',
 ' S=(sunSpace*vec4(P,1.)).xyz*.5+.5;',
 ' gl_Position=view*vec4(P.x,P.y*mirror,P.z,1.);',
 '}'
].join('\n');
const shadowFS = 'precision highp float;\n'+[
 'void main(){',
 ' float z=gl_FragCoord.z;',
 ' float lo=fract(z*255.);',
 ' gl_FragColor=vec4(z-lo/255.,lo,0.,1.);',
 '}'
].join('\n');
const shadowFn = [
 'uniform sampler2D shade;',
 'uniform float shadowPixel;',
 'float penumbra(vec3 p,float bias){',
 ' if(shadowPixel==0.||p.x<.002||p.y<.002||p.x>.998||p.y>.998)return 1.;',
 ' float value=0.;',
 ' for (int i=0;i<4;i++){',
 '   vec2 dir=vec2(mod(float(i),2.)-.5,floor(float(i)*.5)-.5);',
 '   float d=dot(texture2D(shade,p.xy+dir*shadowPixel).rg,vec2(1.,1./255.));',
 '   value+=smoothstep(-.00045,.00045,d-p.z+bias);',
 ' }',
 ' return value*.25;',
 '}'
].join('\n');
const solidFS = [
 'precision highp float;',
 'uniform vec3 eye,lightDir;',
 'uniform float hero,mirror,time,opacity;',
 'uniform vec2 twilight;',
 'varying vec3 P,N,C,S;',
 'varying float glow;',shadowFn,
 'void main(){',
 ' if(P.y<-.017)discard;',
 ' vec3 n=normalize(N);',
 ' if(gl_FrontFacing!=(mirror>0.))n=-n;',
 ' float nd=dot(n,lightDir);',
 ' float lit=penumbra(S,.0011+.0016*(1.-max(0.,nd)));',
 ' vec3 v=normalize(eye-P);',
 ' vec3 sky=vec3(.62,.71,.87)*(.86+.17*n.y);',
 ' vec3 sunlight=vec3(.58,.50,.37)*(.18+.82*max(0.,nd))*lit;',
 ' vec3 rgb=C*(sky+sunlight);',
 ' rgb+=vec3(.005,.055,.077)*max(0.,-n.y)*exp(-max(P.y,0.)*1.5);',
 ' rgb+=vec3(1.,.94,.73)*pow(max(dot(n,normalize(lightDir+v)),0.),20.)*.095*lit;',
 ' rgb+=vec3(.18,.15,.08)*pow(1.-clamp(abs(dot(v,n)),0.,1.),3.3)*max(0.,nd)*lit;',
 ' float eve=twilight.x,night=twilight.y;',
 ' rgb=rgb*(1.-eve*vec3(-.06,.18,.32)-night*vec3(.53,.418,.232));',
 ' rgb+=eve*vec3(.28,.09,.018)*max(0.,nd)*lit;',
 ' rgb+=night*vec3(.04,.135,.22)*pow(max(0.,1.-abs(dot(n,v))),2.);',
 ' if(glow<0.)rgb=mix(rgb,vec3(1.,.75,.28)*(.95+.05*sin(3.*time+P.x*8.)),.45*eve+night);',
 ' else rgb=mix(rgb,C*1.11,glow);',
 ' float haze=hero*max(0.,length(eye-P)-9.5)*.024;',
 ' vec3 mist=mix(mix(vec3(.68,.841,.912),vec3(.94,.52,.38),eve),vec3(.089,.165,.34),night);',
 ' rgb=mix(rgb,mist,clamp(haze*(1.-max(0.,glow)),0.,.77));',
 ' if(mirror<0.)rgb=mix(rgb,vec3(.075,.36,.46),.16);',
 ' gl_FragColor=vec4(rgb,opacity);',
 '}'
].join('\n');
const oceanVS = [
 'attribute vec2 corner;',
 'uniform vec3 rayX,rayY,forward;',
 'varying vec2 uv;',
 'varying vec3 ray;',
 'void main(){',
 ' uv=corner*.5+.5;',
 ' ray=forward+corner.x*rayX+corner.y*rayY;',
 ' gl_Position=vec4(corner,.999,1.);',
 '}'
].join('\n');
const oceanFS = [
 'precision highp float;',
 'uniform vec3 eye,reefs[9];',
 'uniform mat4 sunSpace;',
 'uniform sampler2D waves,reflection;',
 'uniform float time,hero,reflectOn;',
 'uniform vec2 twilight;',
 'varying vec2 uv;',
 'varying vec3 ray;',shadowFn,
 'vec3 skyColor(vec3 v){',
 ' float y=clamp(v.y*1.96,0.,1.);',
 ' vec3 sky=mix(vec3(.995,.876,.69),vec3(.365,.77,.94),smoothstep(.0,.36,y));',
 ' sky=mix(sky,vec3(.092,.4,.74),smoothstep(.33,1.,y));',
 ' float eve=twilight.x,night=twilight.y;',
 ' sky=mix(sky,mix(vec3(1.,.574,.285),vec3(.31,.245,.601),smoothstep(.0,.59,y)),eve);',
 ' sky=mix(sky,mix(vec3(.18,.36,.56),vec3(.012,.041,.174),smoothstep(.0,.46,y)),night);',
 ' if(night>.001){',
 '  vec2 grid=v.xy*112.;vec2 cell=floor(grid);',
 '  float hash=fract(sin(dot(cell,vec2(31.65,11.87)))*6351.643);',
 '  float stars=(1.-smoothstep(.012,.19,length(fract(grid)-.5)))*step(.965,hash);',
 '  sky+=night*stars*vec3(.82,.94,1.)*(.68+.32*sin(hash*514.+time*2.1));',
 ' }',
 ' vec3 sun=normalize(vec3(-.115,.12-.056*eve+.054*night,-1.));',
 ' float r=distance(v,sun);',
 ' sky+=mix(vec3(.87,.485,.144),vec3(.102,.245,.51),night)*exp(-7.8*r);',
 ' sky=mix(sky,mix(vec3(1.45,1.32,.83),vec3(.946,1.,1.),night),1.-smoothstep(.051,.054,r));',
 ' return sky;',
 '}',
 'void main(){',
 ' vec3 v=normalize(ray);',
 ' if(v.y>=-.0001){gl_FragColor=vec4(skyColor(v),1.);return;}',
 ' float dist=min(135.,-eye.y/v.y);',
 ' vec3 hit=eye+v*dist;vec2 q=hit.xz;',
 ' vec2 wind=vec2(.033,-.026)*time;',
 ' vec4 ripple=texture2D(waves,q*.247+wind*.49);',
 ' vec4 swell=texture2D(waves,q*.094-wind*.26);',
 ' vec4 wave=texture2D(waves,q*vec2(.46,.72)-wind);',
 ' vec2 slant=(ripple.rg-.5)*.6+(wave.rg-.5)*.35+(swell.rg-.5)*.8;',
 ' float coast=20.;',
 ' for(int i=0;i<9;i++){',
 '  coast=min(coast,length(q-reefs[i].xy)-reefs[i].z);',
 ' }',
 ' coast+=.135*(swell.b-.5)+.068*(ripple.b-.5);',
 ' float bank=1.-smoothstep(-.03,.81,coast);',
 ' float tide=.49*swell.b+.25*ripple.b+.26*wave.b;',
 ' vec3 navy=vec3(.028,.235,.409);vec3 bay=vec3(.027,.538,.707);',
 ' vec3 rgb=mix(navy,bay,.33+.41*swell.a+.21*tide+.10*(1.-uv.y));',
 ' rgb+=vec3(.014,.057,.068)*(smoothstep(.3,.87,tide)-.5);',
 ' rgb=mix(rgb,vec3(.082,.785,.758)+.135*wave.b,bank*.90);',
 ' float edges=smoothstep(.66,.8,wave.a*.56+.44*ripple.b);',
 ' rgb+=vec3(.067,.19,.13)*edges*bank;',
 ' float horizon=1.-smoothstep(.0,.28,-v.y);',
 ' rgb=mix(rgb,vec3(.29,.684,.78),horizon*.7);',
 ' float eve=twilight.x,night=twilight.y;',
 ' rgb=mix(rgb,rgb*vec3(.61,.44,.67)+vec3(.22,.063,.05)+horizon*vec3(.38,.09,.02),eve);',
 ' rgb=mix(rgb,rgb*vec3(.25,.39,.57)+vec3(.014,.013,.079),night);',
 ' vec3 sp=(sunSpace*vec4(hit,1.)).xyz*.5+.5;',
 ' float lit=penumbra(sp,.001);rgb*=mix(vec3(.47,.64,.78),vec3(1.),lit);',
 ' vec2 perturb=slant*vec2(.016,.038)+vec2(.0,.003)*sin(time*2.9+q.y*44.);',
 ' vec4 col=texture2D(reflection,clamp(uv+perturb,.001,.999));',
 ' float f=clamp(.21+.55*pow(1.-abs(v.y),3.)+.10*hero,0.,.7);',
 ' rgb=mix(rgb,col.rgb,(.6+.40*ripple.b)*reflectOn*f*col.a);',
 ' float band=coast+.039*sin(q.x*15.+q.y*3.+time*1.6)+.052*sin(time*2.1+4.*ripple.b);',
 ' float foam=(1.-smoothstep(.008,.08,abs(band-.04)))*(.36+.69*ripple.b);',
 ' foam+=.63*(1.-smoothstep(.009,.028,abs(band-.18)))*smoothstep(.29,.65,wave.b);',
 ' rgb=mix(rgb,vec3(.835,.994,.978),clamp(foam,0.,1.)*(1.-.46*night));',
 ' float glint=pow(max(0.,dot(normalize(vec3(slant.x*.58,1.,slant.y*.63)),normalize(vec3(-.24,.55,-.64)-v))),48.);',
 ' float sheen=smoothstep(.867,.994,ripple.b*.37+.63*wave.b);',
 ' float sunpath=exp(-8.*abs(v.x+.124));',
 ' vec3 glow=mix(mix(vec3(1.,.96,.79),vec3(1.,.45,.08),eve),vec3(.42,.79,1.),night);',
 ' rgb+=glow*lit*(.116*glint+.29*sheen+hero*sunpath*(wave.b*.24+1.3*sheen+.31*eve));',
 ' vec3 haze=mix(mix(vec3(.78,.874,.86),vec3(.97,.54,.33),eve),vec3(.12,.247,.441),night);',
 ' rgb=mix(rgb,haze,hero*smoothstep(20.,90.,dist)*.94);',
 ' rgb*=.96+.07*(1.-length(uv-.5));',
 ' if(hero>.1&&v.y>-.081)rgb=mix(rgb,skyColor(vec3(v.x,0.,v.z)),smoothstep(-.081,0.,v.y));',
 ' gl_FragColor=vec4(rgb,1.);',
 '}'
].join('\n');
// A small strip at the waterline of each sailing ship. Reuse the ocean's
// noise texture instead of running a fleet loop on every pixel of the sea.
const wakeVS=`
precision highp float;
attribute vec2 corner;
uniform mat4 view,world;
uniform vec3 drive;
varying vec2 q;
void main(){
 q=vec2(mix(-.14,drive.y,corner.x),corner.y*(1.09+.64*drive.x));
 gl_Position=view*world*vec4(.83-q.x,.016,q.y,1.);
}`;
const wakeFS=`
precision highp float;
uniform sampler2D waves;
uniform vec3 drive;
varying vec2 q;
void main(){
 float power=drive.x,t=drive.z;
 float d=max(.0,q.x),f=d/drive.y;
 vec2 travel=vec2(d-1.13*t,q.y);
 vec4 churn=texture2D(waves,travel*vec2(.34,.59));
 vec4 fleck=texture2D(waves,travel*.91+vec2(.21*t,-.07*t));
 float froth=.52*churn.b+.35*fleck.b+.13*churn.a;
 float z=abs(q.y+(.07+.085*power)*(froth-.5));
 float spread=.105+.27*sqrt(d)+(.068+.031*power)*d;
 float crest=z-spread+.041*sin(8.*d-4.3*t+churn.r*2.);
 float width=.071+.06*power+.043*f;
 float lip=1.-smoothstep(.015,width,abs(crest));
 float trough=1.-smoothstep(.01,.055+.035*power,abs(crest+.14));
 float wash=(1.-smoothstep(.06,.39+.145*d,z))*smoothstep(1.16,1.91,d);
 float ridge=.5+.5*sin(10.*d+z*5.5-8.*t+churn.g*3.4);
 float bubbles=smoothstep(.31,.79,froth+.13*ridge);
 float edge=lip*(.6+.64*bubbles)+trough*.7*bubbles;
 float spray=wash*(.15+.69*bubbles)*(.81+.19*ridge);
 float film=(1.-smoothstep(-.016,.24,crest))*(.106+.14*power);
 float fade=(1.-smoothstep(.48,1.,f))*smoothstep(-.12,.145,q.x);
 float opacity=clamp(edge+spray+film,.0,1.)*fade;
 vec3 color=mix(vec3(.09,.77,.85),vec3(.97,1.,.99),
                clamp(.41*lip+.74*bubbles+.2*ridge,.0,1.));
 gl_FragColor=vec4(color,opacity);
}`;
module.exports={solidVS,solidFS,shadowFS,oceanVS,oceanFS,wakeVS,wakeFS};
