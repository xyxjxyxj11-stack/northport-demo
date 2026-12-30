# 北港纪元 3D · 3.4 部署说明

[当前源码与运行包](https://github.com/xyxjxyxj11-stack/northport-demo/archive/refs/heads/source.zip) · [原试玩页](https://xyxjxyxj11-stack.github.io/northport-demo/) · [历史版本](https://xyxjxyxj11-stack.github.io/northport-demo/versions/)

下载后进入解压目录即可使用 `runtime/`。修改源码后可运行 `pnpm install --frozen-lockfile` 和 `pnpm run runtime` 重建联机包。GitHub Pages 原试玩地址使用独立单机网页。

## 升级炮击对战

3.4 的房间服务器负责判定连对、库存、固定落点和击沉。飞行中只向对手发送发射方、编号和起止时间。静态试玩页与自动更新网页包只更新人机版。要使用好友炮击，需同时更新房间服务。

待在玩房间结束后，将旧版 `runtime/` 备份，整体替换程序和网页，保留原学习数据目录与环境变量，重启服务。双方刷新网页再建房。两位玩家使用相同协议的旧版可以按原规则新建对局。新版与旧版无法混合进房。单机存档沿用，第一次炮弹从零累计。

验收时在两个窗口加入同一房间。蓝方连对 10 题，在橙方的预定航路上选点开炮。橙方只看到警报和 3 秒倒计时。再试一次中途改道，检查落点固定、命中至多一船、躲开无伤，以及整备后可以再次出港。

检查造浪时双方先派船。一方答对并点「立即造浪」，另一端打开题卡观察晃动和减速。4 秒后航速恢复，施放方在 14 秒内再答对只能储存。关闭画面晃动时仍要看到减速倒计时。原 GitHub Pages 试玩及自动更新网页包提供单机版，联机服务单独部署。

## Mac mini 上先试跑

电脑上安装 Node.js 20 或更高版本。附带的运行包已打包服务依赖，可以直接运行。

```sh
node -v
node runtime/server.cjs
```

打开 [本机游戏](http://127.0.0.1:8732/)。在「好友约战」创建房间，点「新窗口加入」测试双人对战。关闭服务按 Ctrl+C。只试玩人机可直接用浏览器打开 `runtime/public/index.html`。

两台设备在同一可信 Wi-Fi 下联机时，改用 `node runtime/server.cjs --lan`。在电脑打开 [手机扫码页](http://127.0.0.1:8733/phone)，用手机或平板扫码。若控制台提示仅本机可用，先确认电脑有局域网 IPv4 地址，设备之间允许互访。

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

4. 访问 `https://game.example.com/health`，确认返回的 `service` 为 `northport`。从两个浏览器分别创建和加入房间，检查双方都能派船、答题、重连。若建房失败，检查 `/match` 的升级响应、域名和 `NORTHPORT_ORIGIN`。
5. 房间存于单进程内存，重启会中断对局。当前适合小范围试玩。GitHub Pages 保持单人试玩模式，好友联机需使用上面部署的地址。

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
