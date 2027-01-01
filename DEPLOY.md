# 北港纪元 3D · 3.7 部署说明

[当前源码与运行包](https://github.com/xyxjxyxj11-stack/northport-demo/archive/refs/heads/source.zip) · [原试玩页](https://xyxjxyxj11-stack.github.io/northport-demo/) · [历史版本](https://xyxjxyxj11-stack.github.io/northport-demo/versions/)

下载后进入解压目录即可使用 `runtime/`。修改源码后可运行 `pnpm install --frozen-lockfile` 和 `pnpm run runtime` 重建联机包。原试玩页和自动更新网页包已内置双人、三人对战。教室服务使用单独的运行包。

## 一台电脑同时开三款游戏

[联机教室的构建与验收](https://github.com/xyxjxyxj11-stack/northport-demo/tree/v3.6.0/classroom) · [老师使用说明](https://github.com/xyxjxyxj11-stack/northport-demo/tree/v3.6.0/classroom/使用说明.txt)

课堂首页统一使用一个私网端口。可以直接投屏给全班，学生输入六位码或扫码进入游戏。北港的独立运行包和原有网页入口继续保留。

## 直接约战

现有的 HTTPS 自动更新入口会继续拉取正式版。无需另配对战服务器。若宿主设置了内容安全策略，请允许更新源及房间服务的 HTTPS 请求，保留备用的 `wss://0.peerjs.com`。下方独立 Node 服务适合需要自管对局的部署。

1. 打开 [双人对决](https://xyxjxyxj11-stack.github.io/northport-demo/?players=2) 或 [三人混战](https://xyxjxyxj11-stack.github.io/northport-demo/?players=3)。一人选快局或经典局并建房。
2. 其他人扫码、点房间邀请链接或在「好友约战」输入六位码。使用同一版本和同一入口。可以在房间右上角各自选科，所有人准备后同时开打。三人房需要三人到齐，不补人机。
3. 单人和双人快局累计控制至少两座岛 100 秒获胜。三人快局每座已控制的岛每秒积 1 分，180 分获胜，3 分钟到时比较分数。三人争夺时可以挑一个对手造浪，炮击警报对另外两人可见。
4. 网页房主负责判定。首次断线的客人有 30 秒停表保护，可在原标签页恢复。房主请保持页面在前台，撤离后需留在观战页。关闭或刷新房主页会结束这间房，已开始的对战没有迁移房主功能。
5. 房主设备处理当前对战的操作及作答。教室版继续连接自己的主机。

房间使用临时凭证。通过 HTTPS 传输时，游戏在两台设备上用 Web Crypto 的 ECDH（P-256）和 AES-GCM 加密消息，服务器保存短期密文队列。能在同一网络直连时自动尝试 WebRTC。建房服务不可达时，支持直连的浏览器还会尝试 PeerJS 公共配对。服务端会处理网络地址，直连也会向对方交换连接信息。房间码只分享给熟人。房主请保持前台，切换网络后稍等片刻。

[检查联机服务](https://al-study-rooms-xyxj.beautifullapis2.chatgpt.site/) · 自动更新入口需要能访问原来的 GitHub Pages 更新源和联机服务。网页嵌入微信时，优先在同一款游戏内使用六位码。扫码打开的是网页邀请。转发小程序卡片是否保留房间码，取决于外层页面的分享实现。
6. 自有站点使用 HTTPS 并允许页面访问 `wss://0.peerjs.com`。公共服务不可用时，可用同一浏览器的「新窗口加入」。在禁止直连的网络里，用下方教室版并让设备加入允许互访的同一 Wi-Fi。静态房与教室房相互独立。直接双击 HTML 可离线玩人机。

## 升级炮击对战

网页房主或教室版房间服务器负责判定连对、库存、固定落点和击沉。飞行中只向对手发送发射方、编号和起止时间。自建教室服务时，请让客户端和房间服务一起更新。

待在玩房间结束后，将旧版 `runtime/` 备份，整体替换程序和网页，保留原学习数据目录与环境变量，重启服务。所有人刷新网页再建房。两位玩家使用相同协议的旧版可以按原规则新建对局。新版与旧版无法混合进房。单机存档沿用，第一次炮弹从零累计。

验收时在两个窗口加入同一房间。蓝方连对 10 题，在橙方的预定航路上选点开炮。橙方只看到警报和 3 秒倒计时。再试一次中途改道，检查落点固定、命中至多一船、躲开无伤，以及整备后可以再次出港。

检查造浪时双方先派船。一方答对并点「立即造浪」，另一端打开题卡观察晃动和减速。4 秒后航速恢复，施放方在 14 秒内再答对只能储存。关闭画面晃动时仍要看到减速倒计时。三人时还要确认未被选中的对手不减速。

## Mac mini 上先试跑

电脑上安装 Node.js 20 或更高版本。附带的运行包已打包服务依赖，可以直接运行。

```sh
node -v
node runtime/server.cjs
```

打开 [本机游戏](http://127.0.0.1:8732/)。在「好友约战」创建房间，点「新窗口加入」测试双人对战，三人房可再开一个窗口。关闭服务按 Ctrl+C。只试玩人机可直接用浏览器打开 `runtime/public/index.html`。

两至三台设备在同一可信 Wi-Fi 下联机时，改用 `node runtime/server.cjs --lan`。在电脑打开 [手机扫码页](http://127.0.0.1:8733/phone)，用手机或平板扫码。若控制台提示仅本机可用，先确认电脑有局域网 IPv4 地址，设备之间允许互访。

## 在服务器上开放好友对战

1. 将整个 `runtime/` 目录拷到一处独立目录，保留 `public/index.html` 和依赖许可文件。只需将请求转发给 Node 进程。请勿将源码目录或学习数据目录挂成静态网站。
2. 将下方示例域名换成实际域名，在项目根目录启动一个常驻进程。服务默认只监听本机，公网由反向代理接入。域名要与浏览器访问时的协议和主机一致。

```sh
NORTHPORT_ORIGIN=https://game.example.com NORTHPORT_PORT=8732 node runtime/server.cjs
```

3. 让 HTTPS 反向代理将该域名根路径的全部请求转发到 `127.0.0.1:8732`，保留请求路径和 Origin，支持 `/match` 的 WebSocket 升级。已有 Caddy 环境可用下面的站点配置，再按实际环境处理域名解析和证书。

```caddyfile
game.example.com {
    reverse_proxy 127.0.0.1:8732
}
```

4. 访问 `https://game.example.com/health`，确认返回的 `service` 为 `northport`。从两个或三个浏览器分别创建和加入房间，检查各方都能派船、答题、重连。若建房失败，检查 `/match` 的升级响应、域名和 `NORTHPORT_ORIGIN`。
5. 房间存于单进程内存，重启会中断对局。当前适合小范围试玩。教室内所有玩家都应从同一个服务地址打开游戏。

## 修改源码并重建

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm test
pnpm start
```

`src/` 包含 3D 渲染、玩法、题库和两个客户端。六科练习由题库模块生成。原图在 `art/`，可用素材在 `game/assets/`。服务端入口为 `server/index.js`，构建脚本在 `tools/`，测试在 `tests/`。其余玩法和开发命令见包内 `README.md`。

修改后用 `pnpm run build` 生成 `public/index.html` 和 `game/game.js`，用 `pnpm start` 运行更新后的服务。可用 `pnpm run runtime` 重新生成 `runtime/` 下的服务、许可说明和客户端。用源码部署时请使用新的 `public/`，并保留安装好的服务依赖。

## 微信小游戏与学习记录

用微信开发者工具导入 `game/`。默认使用游客配置，云同步关闭。正式接入时，配置自己的小游戏 AppID、HTTPS 请求域名与 WSS 域名，在 `src/wx-env.js` 将 `SERVER` 设为公开的 HTTPS 服务根地址，再重新构建并真机验证。

如需启用微信学习记录同步，在服务端设置 `WECHAT_APP_ID`、`WECHAT_APP_SECRET`、`STUDY_PEPPER`（至少 24 位随机字符串）和 `STUDY_PATH`（受保护、可写的持久化目录），再将微信客户端的 `CLOUD` 改为 `true` 并重建。密钥和数据仅放在服务端。包内不含实际凭据或学生记录。

## 发布和历史版本

在有完整历史的源码仓库中，保留本地 `source` 和 `main` 两个分支。首次设置可运行 `git config core.hooksPath .hooks`。在 `source` 改好版本、测试并提交后，钩子会在独立目录用已提交源码重建静态页，核对旧清单与网页字节，再把新网页、更新清单和历史入口写到本地 `main`。只有推送后，线上版本才会变化。

发布前运行 `bash .hooks/post-commit check`。若上一次构建失败，修复后重新运行 `bash .hooks/post-commit`。核对两个分支后用 `git push --atomic origin source main` 一次推送。正式发布时，给源码提交创建相应的附注标签并一起推送。不要强制推送或移动已发布标签。

`versions/` 保存已有更新清单对应的历次原版网页。同域可能共用本机存档，试旧版建议用隐私窗口。独立部署的自动更新入口继续读取根目录的 `game-update.json`。
