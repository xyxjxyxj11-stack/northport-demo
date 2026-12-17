# 北港纪元 3D · 3.0 部署说明

[下载完整源码包](https://xyxjxyxj11-stack.github.io/northport-demo/Northport-3.0-source.zip) · [公开试玩](https://xyxjxyxj11-stack.github.io/northport-demo/) · [GitHub 仓库](https://github.com/xyxjxyxj11-stack/northport-demo)

给部署同事转发 `Northport-3.0-source.zip` 即可。解压后进入 `Northport-3.0` 文件夹。下面的命令都在这个目录执行。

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

`src/` 包含 3D 渲染、玩法、题库和两个客户端。五科练习由 `src/bank.js` 生成。原图在 `art/`，可用素材在 `game/assets/`。服务端入口为 `server/index.js`，构建脚本在 `tools/`，测试在 `tests/`。其余玩法和开发命令见包内 `README.md`。

修改后用 `pnpm run build` 生成 `public/index.html` 和 `game/game.js`，用 `pnpm start` 运行更新后的服务。附带的 `runtime/` 是本次交付的快照，常规构建不会覆盖它。用源码部署时请使用新的 `public/`，并保留安装好的服务依赖。

## 微信小游戏与学习记录

用微信开发者工具导入 `game/`。默认使用游客配置，云同步关闭。正式接入时，配置自己的小游戏 AppID、HTTPS 请求域名与 WSS 域名，在 `src/wx-env.js` 将 `SERVER` 设为公开的 HTTPS 服务根地址，再重新构建并真机验证。

如需启用微信学习记录同步，在服务端设置 `WECHAT_APP_ID`、`WECHAT_APP_SECRET`、`STUDY_PEPPER`（至少 24 位随机字符串）和 `STUDY_PATH`（受保护、可写的持久化目录），再将微信客户端的 `CLOUD` 改为 `true` 并重建。密钥和数据仅放在服务端。包内不含实际凭据或学生记录。

## 可选校验

在 macOS 上，先把压缩包和同目录的 `Northport-3.0-source.zip.sha256` 放在一起，运行 `shasum -a 256 -c Northport-3.0-source.zip.sha256`。解压后也可在项目目录运行 `shasum -a 256 -c SHA256SUMS.txt` 逐个核对文件。请在修改和重新构建之前校验。
