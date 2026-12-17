# 北港纪元 3D

**部署与二次开发**　参见 [DEPLOY.md](DEPLOY.md)。完整源码包附有可直接运行的 Node.js 服务和网页。解压后在项目目录执行 `node runtime/server.cjs` 即可启动。

**[打开《北港纪元》](https://xyxjxyxj11-stack.github.io/northport-demo/)**　[下载试玩二维码](https://xyxjxyxj11-stack.github.io/northport-demo/northport-qr.png)　[公开仓库](https://github.com/xyxjxyxj11-stack/northport-demo)

手机、平板和电脑可玩的 Edexcel IAL 夺岛小游戏。网页打开就能和人机对战，点「分享试玩」可转发链接或出示二维码。分享只会打开首页，存档和学习记录留在各自浏览器里。

离线单机直接打开源码包中的 `runtime/public/index.html`，或构建后生成的 `北港纪元.html`。同一台电脑的两个窗口或同一 Wi-Fi 下的两台设备也能联机。

## 动态 3D 视角

首页拖动海面可以从不同方向看船，右上角的「日夜流转」可依次切换晴昼、落日、星夜和自动变化。选科、练习、学习日志、建设和战后结算都有可旋转的模型。答题时学科模型仅用来区分科目，题意以文字为准。

拖海面可以旋转视角和调节俯仰。双指捏合、鼠标滚轮或右侧放大镜都能缩放。放大后拖动平移。左侧罗盘可以一键返回全图。

先选底部队伍，点右侧帆船跟随它。跟船时点另一队可以切换，再碰一次右侧按键即可退出。想停在一片海域看近景，先选队伍再点放大镜。没有选队时，放大镜会对准上次派遣的目的地，尚未派船时对准主港。电脑版还可以用左右方向键旋转，按加减号缩放，按 0 复位。

3D 版沿用旧存档。不支持 WebGL 或图形上下文暂时丢失时会显示轻量海图，点岛派遣、建造和答题都可以继续使用。

## 30 秒上手

1. 点「快速开局」，点北港派一队，再点星盘岛派第二队。第三支队伍会自动造好。
2. 同时控制任意两座岛，累计 100 秒就赢。失去多数会停表，重新控制后接着累计。3 分钟到时累计时长多的一方获胜，相同就平局。
3. 点「顺风」临时加速并恢复士气。点「答题加速」可选做最多四道短题。答对推进造船或科研，升级完毕后可获得短时间顺风。跳过和答错都不扣资源。收起题卡还能回到原题。
4. 选科、难度和经典模式在「选科设置」里。选科后直接关闭也会记住偏好。点科目名可以只练这一科，点单元可以跨科组合。

想玩长局时，选择「经典 15 分」。占领对方主港、控制核心岛、贸易交货、星港启航均可取胜。「战况」列出具体条件。15 分钟后加时 3 分钟，仍未分胜负则双方各自按四项进度从高到低加权 40%、30%、20%、10%。

## Windows 试玩包（运行 `pnpm run package` 后生成）

- **离线**　直接打开 HTML。对局和学习记录保存在当前浏览器。清理浏览器数据会丢失本机记录。
- **本机双窗口**　运行「启动联机.cmd」，打开「好友约战」，创建房间后点「新窗口加入」。第二窗口使用独立的临时记录。
- **手机联机**　电脑和手机连接同一个可信 Wi-Fi，运行「局域网联机.cmd」并扫码。由一人建房，另一人可扫码或输入六位房间号。双方选科可以不同，模式随房主。每人首次断线暂停保护 30 秒，提前恢复就继续。再次掉线不再停表。手机页面也可以玩人机。
- **退出**　关掉联机服务窗口即可。联机需要 Node.js 20 或更高版本。脚本默认本机端口 8732，局域网端口 8733。局域网启动才允许其他机器接入。校园网设备隔离或系统防火墙可能阻止连接。

## 题库

原创程序化练习题，覆盖五科各两个单元，重点为基础计算和概念选择。每单元 80 道短题、20 道进阶题。合计 140 类题型和变式，800 道短题加 200 道进阶题。题干默认英文，译文可展开，解析使用中文。答错的题会进入错题本，重做正确后移出。战后进阶优先抽取本局答错的单元。

| 科目 | 范围 | 对照资料 |
| --- | --- | --- |
| 数学 | P1、P2 | [Pearson Edexcel IAL 2018 考纲](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Mathematics/2018/Specification-and-Sample-Assessment/international-a-level-maths-spec.pdf) |
| 物理 | Unit 1、Unit 2 | [Pearson Edexcel IAL 2018 考纲](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Physics/2018/Specification%20and%20Sample%20Assessment/9781446957783_IAL_Physics_Iss3.pdf) |
| 化学 | Unit 1、Unit 2 | [Pearson Edexcel IAL 2018 考纲](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Chemistry/2018/Specification-and-Sample-Assessment/International-A-Level-Chemistry-Spec.pdf) |
| 会计 | Unit 1、Unit 2 | [Pearson Edexcel IAL 2015 考纲](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Accounting/2015/specification-and-sample-assessments/pearson-edexcel-ial-accounting-specification.pdf) |
| 经济 | Unit 1、Unit 2 | [Pearson Edexcel IAL 2018 考纲](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Economics/2018/Specification-and-Sample-Assessment/International-A-Level-Economics-spec.pdf) |

题目编号、单元、考纲年份和内容版本位于 `src/bank.js`。当前题库为 IAL-NP-1。物理、化学使用 2018 版。今后更新时保留旧题号和版本，新增版本另设范围，联机端要使用相同版本。题目未经过教师校对，属于非官方练习，不能替代整套考卷和长答题训练。

## 微信工程与开发

海面、楼宇、舰队和界面中的模型由原生 WebGL 实时绘制。文字、题卡和触控区域使用 Canvas 2D，联机使用 Node.js WebSocket。网页与小游戏复用同一套游戏逻辑。微信开发者工具选择小游戏工程，导入 `game` 目录。体验工程以游客标识打包，正式接入时配置自己的小游戏 AppID。当前交付的微信包默认离线运行。

- 安装 Node.js 20+ 后运行 `pnpm install --frozen-lockfile`。执行 `pnpm build` 生成微信包和单文件 HTML。执行 `pnpm start` 运行本机联机服务。Windows 使用 `pnpm run package` 生成两个独立压缩包。
- 运行 `node --test tests/*.test.js` 进行离线测试。附加浏览器回归脚本 `pnpm run test:browser` 与实速试玩 `pnpm run test:play` 需要 Chrome、Playwright 和 sharp。可通过 CHROME_PATH 指定浏览器路径。
- 执行 `pnpm run pages` 后运行 `pnpm run test:3d`，可检查日夜切换、五科模型动画、跟船、触屏旋转、缩放、指挥、存档与 WebGL 不可用时的兼容模式。复测旧存档时，运行 `node tools/scene-check.cjs build/pages/index.html qa/pages-2-0/index.html`，第二个文件是更新前备份的 2.0 页面。
- 微信好友模式使用 [wx.connectSocket](https://developers.weixin.qq.com/minigame/dev/api/network/websocket/wx.connectSocket.html) 和 [wx.shareAppMessage](https://developers.weixin.qq.com/minigame/dev/api/share/wx.shareAppMessage.html)。接入时，将房间服务置于支持 HTTPS 和 WSS 的反向代理后面，配置小游戏域名，在 `src/wx-env.js` 设置公开的 HTTPS 服务根地址 SERVER，重新构建。演示服务是单进程内存房间，重启会清空未完成的联机房间。
- 跨设备学习记录仅在微信工程中启用。配好服务端环境变量 WECHAT_APP_ID、WECHAT_APP_SECRET、STUDY_PEPPER 和持久化目录 STUDY_PATH，客户端启用 CLOUD 后重新构建。STUDY_PEPPER 应由服务端随机产生并稳定保存，至少 24 个字符。服务端通过 [wx.login](https://developers.weixin.qq.com/minigame/dev/api/open-api/login/wx.login.html) 的凭证换取身份，按带密钥的摘要隔离账号，只保存最近 1,600 条作答和清除版本号。凭证、密钥、真实记录不进入安装包。
- 只有网页人机版已公开。好友房间和学习同步服务未部署到公网，微信工程尚未在真实微信账号或设备上验收，也未提交微信审核。

## 更新公开试玩版

运行 `pnpm run pages`，将 `build/pages/` 里的 `index.html`、`northport-qr.png`、`README.md`、`.nojekyll` 四个文件发布到独立仓库 `xyxjxyxj11-stack/northport-demo` 的 `main` 根目录。这个命令只构建文件。GitHub Pages 已配置为从该分支发布，提交后可在 [Actions](https://github.com/xyxjxyxj11-stack/northport-demo/actions) 查看部署结果。若更换地址，先在 `tools/pages.cjs` 更新网址，再重新生成网页和二维码。

港口、岛屿、船只、海鸟和风车以代码生成三维模型，海面着色、倒影和光影在设备上实时计算。二维图标、字标、兼容版素材和音效已包含在 `game/assets`。音乐和音效由 `tools/audio.cjs` 合成。联机服务的依赖许可随试玩包提供。
