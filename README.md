# 北港纪元 3D · 3.7.0

[历代试玩](https://xyxjxyxj11-stack.github.io/northport-demo/versions/) · [上一版 v3.6.0](https://xyxjxyxj11-stack.github.io/northport-demo/versions/v3.6.0/) · [部署与联机](DEPLOY.md)

**[双人对决](https://xyxjxyxj11-stack.github.io/northport-demo/?players=2)　[三人混战](https://xyxjxyxj11-stack.github.io/northport-demo/?players=3)**

**好友联机**　同一 Wi-Fi、不同 Wi-Fi 或手机流量都用六位码。小程序内可复制房间号，点二维码可放大。网页保留短时重连和原席位恢复，开局后按席位同步海图变化。

**局域网**　使用[联机教室](classroom/README.md)投屏，或单独启动北港。手机上点房间二维码可以放大。开局后只同步有变化的数据，掉线时会重试，刷新原标签页可直接恢复席位。

房主点「好友约战」，选人数、快局或经典局，创建房间。其余玩家扫码、打开邀请链接或输入六位房间号。准备前可点房间右上角的「选科」。各选各的题，全员准备后同时派船和答题。

| 模式 | 获胜方式 |
|---|---|
| 双人快局 | 同时控制至少两座岛，累计 100 秒。3 分钟到时比较累计时长 |
| 三人快局 | 蔚蓝、赤霞、紫岚各自为战。每座占领的岛每秒积 1 分，先到 180 分获胜。3 分钟到时比较积分，同分并列第一算平局 |
| 双人或三人经典局 | 争夺主港、领土、贸易或科技胜利。15 分钟后进入 3 分钟加时。三方交战时只有独占方可以夺岛 |

三人时，造浪可以单独指定仍在场的一方。炮击对两名对手都发出警报，游戏界面隐藏落点。先撤离的人转为观战，另外两人继续对抗。网页由房主运行，房主撤离后需留在观战页。

房主设备处理当前对战的计分、指令和答题选择。派船指令先标为待确认，收到房主回复再更新航线。

房间使用临时凭证。通过 HTTPS 传输时，游戏在两台设备上用 Web Crypto 的 ECDH（P-256）和 AES-GCM 加密消息，服务器保存短期密文队列。能在同一网络直连时自动尝试 WebRTC。建房服务不可达时，支持直连的浏览器还会尝试 PeerJS 公共配对。服务端会处理网络地址，直连也会向对方交换连接信息。房间码只分享给熟人。房主请保持前台，切换网络后稍等片刻。

[检查联机服务](https://al-study-rooms-xyxj.beautifullapis2.chatgpt.site/) · 自动更新入口需要能访问原来的 GitHub Pages 更新源和联机服务。网页嵌入微信时，优先在同一款游戏内使用六位码。扫码打开的是网页邀请。转发小程序卡片是否保留房间码，取决于外层页面的分享实现。

## 海战操作

- **预判炮击**　在快局或经典局里连续答对 10 题，获得 1 枚炮弹。每满 10 题再得一枚，答错或跳过只清空本轮未满的进度。练习、战后回顾和旧版存档的连对数不计入炮弹。
- 点「炮击」或按 C 进入瞄准，点海面、岛或船选一个固定落点，可改选。点「确认开炮」或按回车发射。按 Esc 或空格取消瞄准可以保留炮弹。3 个对局秒后按实际位置判定，击沉范围内最近的 1 艘敌舰，整备后可重新出航。前一发落弹后才能再开炮。
- 对手只收到开炮警报和倒计时。可以改道、开顺风或按兵不动。标准和挑战人机会尝试规避，还会在你第一次开炮 6 秒后尝试一次示范反炮。轻松人机不会反炮。
- 快局和经典局均可「造浪」。在对局里答对题，照常获得奖励，还能存 1 次造浪。点「立即造浪」或等对方冲岛再点底栏「造浪」，电脑也可按 W。
- 中招后全屏晃动，包括舰船、岛屿、指令和题卡。按住时选项可能移动，松手以指尖下实际命中的目标为准，误答照常结算。敌舰在 4 个对局秒内减速 40%，中途出航也生效。各方可以同时出招，冷却各 14 个对局秒，期间答对仍可储存。练习和战后回顾不蓄浪。
- 「标准」和「挑战」人机会在你先发浪至少 6 个对局秒后，趁你有船在航时反击。「轻松」人机不反击。在菜单关闭「画面晃动」或在系统中开启减弱动态效果，减速、计时与胜负规则不变。
- 从驻点出发时听锚链与破水声，点船跟随看激流。开「顺风」时水花、尾浪和风声一起增强。海上改道不会重新起锚。
- 两支敌对舰队都到岛上才触发局部短震和交战音。局部短震时岛名和点选位置保持固定。开启系统的减少动态效果后，岛体保持静止。
- 快局顶部能看出各方的累计进度。底部显示下一支要派的船，答题奖励跟着实际整备、造船或研究进度变化。

独立教室服务使用 source 分支的 runtime 目录。更改源码后，运行 `pnpm install --frozen-lockfile`、`pnpm run runtime` 更新联机运行包。仓库的 3.0 下载包保留作历史版本。

**[打开《北港纪元》](https://xyxjxyxj11-stack.github.io/northport-demo/)**　[下载试玩二维码](https://xyxjxyxj11-stack.github.io/northport-demo/northport-qr.png)　[公开仓库](https://github.com/xyxjxyxj11-stack/northport-demo)

手机、平板和电脑可玩的 Edexcel IAL 夺岛小游戏。网页支持单人、双人和三人对战。点「分享试玩」可转发链接或出示二维码。首页分享打开首页，房间邀请打开指定房间。存档和学习记录留在各自浏览器里。

离线单机直接打开构建后生成的 `北港纪元.html`。好友对战可直接打开上面的网页，或启动联机运行包使用本机多窗口或同一 Wi-Fi 下的两到三台设备。

## 动态 3D 视角

首页拖动海面可以从不同方向看船，右上角的「日夜流转」可依次切换晴昼、落日、星夜和自动变化。选科、练习、学习日志、建设和战后结算都有可旋转的模型。答题时学科模型仅用来区分科目，题意以文字为准。

拖海面可以旋转视角和调节俯仰。双指捏合、鼠标滚轮或右侧放大镜都能缩放。放大后拖动平移。左侧罗盘可以一键返回全图。

先选底部队伍，点右侧帆船跟随它。跟船时点另一队可以切换，再碰一次右侧按键即可退出。想停在一片海域看近景，先选队伍再点放大镜。没有选队时，放大镜会对准上次派遣的目的地，尚未派船时对准主港。电脑版还可以用左右方向键旋转，按加减号缩放，按 0 复位。

3D 版沿用旧存档。不支持 WebGL 或图形上下文暂时丢失时会显示轻量海图，点岛派遣、建造和答题都可以继续使用。

## 30 秒上手

1. 点「快速开局」，点北港派一队，再点星盘岛派第二队。第三支队伍会自动造好。
2. 同时控制任意两座岛，累计 100 秒就赢。失去多数会停表，重新控制后接着累计。3 分钟到时累计时长多的一方获胜，相同就平局。
3. 点「顺风」临时加速并恢复士气。可随时答题，题量不限。答对优先加速返港整备、造船或科研，空闲时获得顺风。首次加速 6 秒，连对两题、三题分别加速 7 秒、8 秒，之后封顶，不超过剩余时间。答错后 5 秒不能答题，仍可调度舰队。跳过和答错都会结束连对。收起题卡还能回到原题。
4. 选科、难度和经典模式在「选科设置」里。选科后直接关闭也会记住偏好。点学科名切换预览，选择该科的全部、AS 或 A2 单元。全选时点一个单元即可单练，再点其他单元可以跨科组合。

想玩长局时，选择「经典 15 分」。占领对方主港、控制核心岛、贸易交货、星港启航均可取胜。「战况」列出具体条件。15 分钟后加时 3 分钟，仍未分胜负则双方各自按四项进度从高到低加权 40%、30%、20%、10%。

## Windows 试玩包（运行 `pnpm run package` 后生成）

- **离线**　直接打开 HTML。对局和学习记录保存在当前浏览器。清理浏览器数据会丢失本机记录。
- **本机多窗口**　运行「启动联机.cmd」，打开「好友约战」，创建房间后点「新窗口加入」。新窗口使用独立的临时记录。三人房可再开一个窗口。
- **手机联机**　电脑和手机连接同一个可信 Wi-Fi，运行「局域网联机.cmd」并扫码。由一人建房，其他人可扫码或输入六位房间号。各人选科可以不同，模式随房主。每人首次断线暂停保护 30 秒，提前恢复就继续。再次掉线不再停表。手机页面也可以玩人机。
- **退出**　关掉联机服务窗口即可。教室版主机需要 Node.js 20 或更高版本。脚本默认本机端口 8732，局域网端口 8733。局域网启动才允许其他机器接入。校园网设备隔离或系统防火墙可能阻止连接。

## 题库

六科共 33 个单元。在原有 800 道短题和 200 道进阶题之外，加入 [共享题库](src/ial-extra.json) 的双语练习，扩充方法见[题库导入](tools/题库导入.md)。选科页显示当前范围的实际题数。题干默认英文，译文可展开，解析使用中文。答错的题会进入错题本，重做正确后移出。战后练习优先抽取本局答错的单元，缺少进阶题的单元用常规题练习。

| 科目 | 范围 | 对照资料 |
| --- | --- | --- |
| 数学 | P1–P4、M1–M2、S1–S2、D1 | [Pearson Edexcel IAL 2018 考纲](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Mathematics/2018/Specification-and-Sample-Assessment/international-a-level-maths-spec.pdf) |
| 物理 | Unit 1–6 | [Pearson Edexcel IAL 2018 考纲](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Physics/2018/Specification%20and%20Sample%20Assessment/9781446957783_IAL_Physics_Iss3.pdf) |
| 化学 | Unit 1–6 | [Pearson Edexcel IAL 2018 考纲](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Chemistry/2018/Specification-and-Sample-Assessment/International-A-Level-Chemistry-Spec.pdf) |
| 会计 | Unit 1、Unit 2 | [Pearson Edexcel IAL 2015 考纲](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Accounting/2015/specification-and-sample-assessments/pearson-edexcel-ial-accounting-specification.pdf) |
| 生物 | Unit 1–6 | 共享题库 |
| 经济 | Unit 1–4 | [Pearson Edexcel IAL 2018 考纲](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Economics/2018/Specification-and-Sample-Assessment/International-A-Level-Economics-spec.pdf) |

题目编号、单元、考纲年份和内容版本位于 `src/bank.js`。当前题库为 IAL-NP-2。物理、化学使用 2018 版。今后更新时保留旧题号和版本，新增版本另设范围，联机端要使用相同版本。题目未经过教师校对，属于非官方练习，不能替代整套考卷和长答题训练。

## 微信工程与开发

海面、楼宇、舰队和界面中的模型由原生 WebGL 实时绘制。文字、题卡和触控区域使用 Canvas 2D，静态网页约战使用 WebRTC，同一浏览器可走 BroadcastChannel，教室版使用 Node.js WebSocket。网页与小游戏复用同一套游戏逻辑。微信开发者工具选择小游戏工程，导入 `game` 目录。体验工程以游客标识打包，正式接入时配置自己的小游戏 AppID。当前交付的微信包默认离线运行。

- 安装 Node.js 20+ 后运行 `pnpm install --frozen-lockfile`。执行 `pnpm build` 生成微信包和单文件 HTML。执行 `pnpm start` 运行本机联机服务。Windows 使用 `pnpm run package` 生成两个独立压缩包。
- 运行 `node --test tests/*.test.js` 进行离线测试。附加浏览器回归脚本 `pnpm run test:browser` 与实速试玩 `pnpm run test:play` 需要 Chrome、Playwright 和 sharp。可通过 CHROME_PATH 指定浏览器路径。
- 执行 `node tools/cannon-check.cjs` 在构建的 HTML 里连答 10 题、取消并重新瞄准，验证开炮和结算。可加试玩页 URL 作为参数。
- 执行 `node tools/wave-check.cjs` 在构建的 HTML 里验证造浪、全屏移动、误答与恢复。测试用指尖停在 A、C 两行交界处的同一坐标，按下后等待 200 毫秒才松开。另有平面海图和减弱动态效果对照。
- 执行 `pnpm run pages` 后运行 `pnpm run test:3d`，可检查日夜切换、六科模型动画、跟船、触屏旋转、缩放、指挥、存档与 WebGL 不可用时的兼容模式。复测旧存档时，运行 `node tools/scene-check.cjs build/pages/index.html qa/pages-2-0/index.html`，第二个文件是更新前备份的 2.0 页面。
- 微信好友模式使用 [wx.connectSocket](https://developers.weixin.qq.com/minigame/dev/api/network/websocket/wx.connectSocket.html) 和 [wx.shareAppMessage](https://developers.weixin.qq.com/minigame/dev/api/share/wx.shareAppMessage.html)。接入时，将房间服务置于支持 HTTPS 和 WSS 的反向代理后面，配置小游戏域名，在 `src/wx-env.js` 设置公开的 HTTPS 服务根地址 SERVER，重新构建。演示服务是单进程内存房间，重启会清空未完成的联机房间。
- 跨设备学习记录仅在微信工程中启用。配好服务端环境变量 WECHAT_APP_ID、WECHAT_APP_SECRET、STUDY_PEPPER 和持久化目录 STUDY_PATH，客户端启用 CLOUD 后重新构建。STUDY_PEPPER 应由服务端随机产生并稳定保存，至少 24 个字符。服务端通过 [wx.login](https://developers.weixin.qq.com/minigame/dev/api/open-api/login/wx.login.html) 的凭证换取身份，按带密钥的摘要隔离账号，只保存最近 1,600 条作答和清除版本号。凭证、密钥、真实记录不进入安装包。
- 公开网页支持房主托管的好友对战。教室版 WebSocket 和学习同步服务另行部署，微信工程尚未在真实微信账号或设备上验收，也未提交微信审核。

## 更新公开试玩版

请按 [自动更新说明](AUTO-UPDATE.md) 在 source 分支发布，确保网页和更新清单同步更新。仅运行 `pnpm run pages` 可以本地预览。GitHub Pages 从 main 根目录发布，推送后可在 [Actions](https://github.com/xyxjxyxj11-stack/northport-demo/actions) 查看部署结果。若更换地址，先在 `tools/pages.cjs` 更新网址，再重新生成网页和二维码。

港口、岛屿、船只、海鸟和风车以代码生成三维模型，海面着色、倒影和光影在设备上实时计算。二维图标、字标、兼容版素材和音效已包含在 `game/assets`。基础声音由 `tools/audio.cjs` 合成，航行音效在 `src/sea-audio.js` 中生成。联机服务的依赖许可随试玩包提供。
