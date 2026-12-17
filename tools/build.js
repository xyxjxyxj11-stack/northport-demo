'use strict';
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild');
const root=path.join(__dirname,'..');process.chdir(root);
const build=(name,opts={})=>esbuild.buildSync({entryPoints:['src/'+name+'.js'],format:'iife',platform:'browser',target:['es2018'],minify:true,charset:'utf8',write:false,bundle:true,legalComments:'none',...opts}).outputFiles[0].text;
fs.mkdirSync('public',{recursive:true});fs.mkdirSync('qa',{recursive:true});
const wx=build('wechat');fs.writeFileSync('game/game.js',wx);
const web=build('web');
const files={};
for(const name of fs.readdirSync('game/assets').sort()){
 const mime={png:'image/png',jpg:'image/jpeg',mp3:'audio/mpeg'}[name.split('.').pop()];
 if(!mime)continue;
 files[name]='data:'+mime+';base64,'+fs.readFileSync(path.join('game/assets',name)).toString('base64');
}
const html='<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"><meta name="theme-color" content="#092642"><meta name="apple-mobile-web-app-capable" content="yes"><title>北港纪元 3D · 日夜航行 · Edexcel IAL</title><link rel="icon" href="data:,"><style>'+
'*{box-sizing:border-box;touch-action:none;-webkit-tap-highlight-color:transparent}body,html,canvas{position:fixed;inset:0;margin:0;width:100%;height:100%;overflow:hidden;overscroll-behavior:none;background:#08253e;color:#ffe1a6;font-family:system-ui,sans-serif;user-select:none;-webkit-user-select:none}canvas{display:block}#wide{display:none}body.narrow:before{content:"";position:absolute;inset:-15%;background:linear-gradient(#071a3899,#061d35d9),var(--harbor) center/cover;filter:blur(17px)}.narrow canvas{box-shadow:0 1px 0 #e6c07866,0 -1px 0 #e6c07866,0 10px 55px #001a32de}.narrow #wide{display:block;position:fixed;left:50%;top:calc(75vh + 18vw);transform:translate(-50%,-50%);padding:9px 21px;border-radius:24px;border:1px solid #e9cd8b77;color:#ffe5ae;background:#0c2a42cc;cursor:pointer;font-weight:bold;letter-spacing:2px;font-size:14px}#nav{width:1px;height:1px;position:absolute;overflow:hidden;clip-path:inset(50%);white-space:nowrap}#loading{position:fixed;inset:0;display:grid;place-items:center;letter-spacing:4px;font-size:20px;text-align:center}'+
'</style></head><body><canvas aria-label="北港纪元，动态 3D 群岛"></canvas><div id="loading">北港纪元 · 正在升帆</div><nav id="nav" aria-label="游戏操作"></nav><script>globalThis.__NORTHPORT='+JSON.stringify(files)+';\n'+web.replace(/<\/script/gi,'<\\/script')+'</script></body></html>';
fs.writeFileSync('public/index.html',html);
fs.writeFileSync('北港纪元.html',html);
console.log('单文件试玩版',Buffer.byteLength(html),'字节。微信小游戏',Buffer.byteLength(wx)+fs.readdirSync('game/assets').reduce((s,c)=>s+fs.statSync('game/assets/'+c).size,0),'字节。');
