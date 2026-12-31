# 联机教室

同一台教师电脑使用一个局域网端口，运行三个独立的游戏房间服务。学生用系统浏览器打开课堂首页，可以看游戏选项或输入六位码。教师在本机投屏全班入口、单款游戏或一间未满的房间。

[上课和排查说明](使用说明.txt)

## 从三个仓库构建

| 工程 | 已验证版本 | 需要的文件 |
| --- | --- | --- |
| [星轨全科塔](https://github.com/xyxjxyxj11-stack/alevel-physics-tower/tree/v5.3.0) | v5.3.0 | `dist/web`、`scripts/classroom.mjs`、封面和许可 |
| 北港纪元 | v3.6.0 | `runtime`、游戏封面、`classroom` |
| [鹅堡学院](https://github.com/xyxjxyxj11-stack/goosekeep-demo/tree/v0.7.0) | v0.7.0 | `dist`、美术文件及构建时的 sharp |

三个工程各自安装锁文件对应的依赖。如修改了游戏，先分别运行星轨的 `npm run build`、北港的 `pnpm run runtime` 和鹅堡的 `node tools/build.mjs`。在北港项目根目录执行以下命令，将两个源码路径换成本机实际路径，最后一个参数为新输出目录。

```sh
node classroom/build.cjs ../alevel-physics-tower ../goosekeep-demo build/room
node classroom/check.cjs build/room
node build/room/hub.cjs --lan --open
```

授课时只要复制完整的输出文件夹。启动需要 Node.js 22.13 或更高版本，不需要安装 npm 包。独立启动北港的方法仍见 [部署说明](../DEPLOY.md)。

## 运行范围

- 默认只在回环地址运行。双击启动文件或显式使用 `--lan` 后，在选中的私有 IPv4 地址和回环地址上监听同一端口，默认 8765。占用时依次尝试后续端口。
- 教师控制板和房间列表只允许本机回环地址。只把二维码、游戏类型、人数和房间状态用于投屏。学生查询需要完整六位码，重码时自行选择游戏。
- 局域网内使用 HTTP 和 WebSocket。仅供允许设备互访的受信任课堂网络使用。游戏不会回退到公网配对。不要做公网端口映射。
- 星轨和北港的房间随进程结束。鹅堡的存档目录默认是用户主目录内的 `.classroom-games/goosekeep`。可在开服前指定 `GOOSE_DATA`。该目录存有持久学习进度，不应随安装包转发。
- 运行包按白名单组装，不收集数据库、日志、密钥或浏览器存储。GitHub Pages 的更新与本地教室包独立，建议停服后换新目录，保留旧包。

## 复测

`check.cjs` 在回环地址和临时数据目录中运行 36 个协议客户端，覆盖静态资源压缩、缓存校验、传输重试、三种房间、消息隔离、端口冲突和关服恢复。该测试用于验证逻辑，不代表实际课堂的 Wi-Fi 吞吐量。

浏览器验收可分别执行星轨的 `node scripts/qa/run.mjs recovery`、北港的 `npm run test:browser` 和 `npm run test:friends`，以及鹅堡的 `npm run smoke`。
