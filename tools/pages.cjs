'use strict';
// Standalone GitHub Pages client. Friend rooms run in the host tab.
// Keep the classroom service, tests and any local records off the site.
const fs=require('node:fs'),path=require('node:path'),QR=require('qrcode');
const root=path.resolve(__dirname,'..'),out=path.join(root,'build','pages');
const url='https://xyxjxyxj11-stack.github.io/northport-demo/';
async function build(){
 fs.mkdirSync(out,{recursive:true});
 const image=await QR.toBuffer(url,{margin:4,scale:16,errorCorrectionLevel:'Q',color:{dark:'#082942',light:'#FFFFFF'}});
 const data={url,qr:'data:image/png;base64,'+image.toString('base64')};
 const meta='<meta name="description" content="好友双人对决、三人混战，也能单人夺岛。答对题就能造浪。连对 10 题装填炮弹，预判 3 秒后的敌船位置。随时选做数学、物理、化学、会计、经济、生物的 Edexcel IAL 小挑战。"><meta property="og:title" content="北港纪元 3D · 三分钟夺岛"><meta property="og:type" content="website"><meta property="og:url" content="'+url+'"><meta property="og:description" content="创建双人或三人房间，扫码或用六位房间号加入。各自选科，同时出航。">';
 const page=fs.readFileSync(path.join(root,'public/index.html'),'utf8')
  .replace('<title>',meta+'<title>')
  .replace('<script>globalThis.__NORTHPORT=',()=>'<script>globalThis.__NORTHPORT_PREVIEW__='+JSON.stringify(data)+';globalThis.__NORTHPORT=');
 if(!page.includes('globalThis.__NORTHPORT_PREVIEW__=')||!page.includes('分享试玩'))throw Error('Build the web game before packaging Pages.');
 fs.writeFileSync(path.join(out,'index.html'),page);
 fs.writeFileSync(path.join(out,'.nojekyll'),'');
 fs.writeFileSync(path.join(out,'northport-qr.png'),image);
 const intro=[
  '# 北港纪元 3D · '+require('../package.json').version,
  '',
  '[可玩版本档案]('+url+'versions/) · [联机运行说明](https://github.com/xyxjxyxj11-stack/northport-demo/blob/source/DEPLOY.md)',
  '',
  '**[双人对决]('+url+'?players=2)**　**[三人混战]('+url+'?players=3)**',
  '',
  '一人建房，好友扫码、点邀请链接或输入六位房间号。各自选科，全部准备好就能同时派船、答题。三人快局每控制一座岛每秒得 1 分，先到 180 分获胜。到时比较总分。造浪时可指定一位对手。',
  '',
  '网页房主请保持页面打开。房主设备负责计分，能处理本局指令和答题选择。同网或跨网都用一个六位码。房间服务临时转发加密消息，能直连时自动提速，备用直连通过 PeerJS 配对。设备直连会交换网络地址，请只邀请认识的人。',
  '',
  '连对 10 题得 1 枚炮弹。点「炮击」瞄准敌船 3 秒后的位置，再确认开炮。命中会击沉一艘敌舰。对手只收到开炮警报，看不到落点，能改道或开顺风避开。',
  '',
  '答对存 1 次造浪，点「立即造浪」或等对方冲岛再用。中招后屏幕和题卡一起晃，舰队减速 40%，持续 4 秒。想体验反击，选标准或挑战难度，先造浪，再派船出港。',
  '',
  '派船时能听到起锚声。开启顺风后，跟船看尾浪和船头水花。双方在同一座岛上交战时，岛体会短暂震动。',
  '',
  '**[点这里开始游戏]('+url+')**　横屏体验更好，手机、平板和电脑都能玩。',
  '',
  '[旧版 3.0 运行包]('+url+'Northport-3.0-source.zip)　[部署说明](./DEPLOY.md)　[SHA-256 校验值](./Northport-3.0-source.zip.sha256)',
  '',
  '<img src="./northport-qr.png" width="196" alt="扫码试玩北港纪元">',
  '',
  '[最新源码及使用说明](https://github.com/xyxjxyxj11-stack/northport-demo/tree/source) · [题库导入](https://github.com/xyxjxyxj11-stack/northport-demo/blob/source/tools/题库导入.md)',
  '',
  '## 快速上手',
  '',
  '1. 点「快速开局」，再点两座不同的岛。每点一次，港口就会派出一支空闲船队。',
  '2. 单人或双人快局同时控制两座岛，累计 100 秒就赢。3 分钟到时，累计时长多的一方获胜。',
  '3. 点「顺风」给船队提速。答题不限量，连对三题加成封顶，答错冷却 5 秒，不影响调度。',
  '',
  '## 3D 视角',
  '',
  '- 首页可以拖动海面看船，点右上角的「日夜流转」可依次切换晴昼、落日、星夜和自动变化。',
  '',
  '- 拖动海面旋转或调整俯仰，双指捏合或用鼠标滚轮缩放。放大后拖动海面可以平移。',
  '- 先选船队，点右侧帆船跟随它航行。再点一次或点左侧罗盘回到全图。右侧放大镜可以查看指定海域。',
  '- 造船、争夺海岛和升级会改变港口外观。设备不支持 WebGL 时，游戏会自动使用轻量海图。旧版存档可以在同一浏览器继续玩。',
  '',
  '## 学习挑战',
  '',
  '在「选科设置」可选择数学、物理、化学、会计、经济、生物的 Edexcel IAL 单元。拖动学科模型可以旋转查看，模型用来区分科目。题目默认英文，点「中文翻译」可以切换，答完可看中文解析。原创练习题由题型和参数变式生成，未经教师校对，供练习参考。',
  '',
  '人机进度和学习记录保存在本机浏览器。「分享试玩」打开首页，「复制邀请链接」进入指定房间。'
 ].join('\n')+'\n';
 fs.writeFileSync(path.join(out,'README.md'),intro);
 const files=fs.readdirSync(out).sort();
 if(files.join(',')!=='.nojekyll,README.md,index.html,northport-qr.png')throw Error('Unexpected file in public directory');
 console.log('Pages files',files,'HTML bytes',Buffer.byteLength(page));
}
build().catch(e=>{console.error(e);process.exitCode=1});
