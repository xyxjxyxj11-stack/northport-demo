'use strict';
// Build a portable teacher folder from three completed local game builds.
// Only this allowlist is included: never copy saved games, auth, or logs.
const path = require('node:path'),
  fs = require('node:fs'),
  { createRequire } = require('node:module');
const { resolve, join, dirname } = path;
async function build(towerPath, goosePath, outPath) {
  if (!towerPath || !goosePath || !outPath)
    throw Error('参数需要依次指定星轨目录、鹅堡目录和全新的输出目录');
  const north = resolve(__dirname, '..'),
    tower = resolve(towerPath),
    goose = resolve(goosePath),
    out = resolve(outPath);
  const sharp = createRequire(join(goose, 'package.json'))('sharp');
  fs.mkdirSync(out, { recursive: true });
  if (fs.readdirSync(out).length) throw Error('请用新的空目录打包');
  function put(file, bytes, mode = 0o644) {
    const name = join(out, file);
    fs.mkdirSync(dirname(name), { recursive: true });
    fs.writeFileSync(name, bytes, { mode });
  }
  function copy(root, from, to) {
    put(to, fs.readFileSync(join(root, from)));
  }
  for (const file of ['hub.cjs', 'web/desk.css', 'web/index.html', 'web/desk.js'])
    copy(__dirname, file, file);
  copy(__dirname, '使用说明.txt', '使用说明.txt');
  const versions = {};
  for (const [tag, folder] of Object.entries({ tower, north, goose }))
    versions[tag] = JSON.parse(fs.readFileSync(join(folder, 'package.json'), 'utf8')).version;
  put('versions.json', JSON.stringify(versions, null, 2) + '\n');
  for (const file of [
    'scripts/classroom.mjs',
    'dist/web/index.html',
    'dist/web/app.js',
    'THIRD_PARTY_LICENSES.md',
  ])
    copy(tower, file, 'games/tower/' + file);
  for (const file of ['public/index.html', 'server.cjs', 'THIRD-PARTY.txt'])
    copy(north, 'runtime/' + file, 'games/north/' + file);
  for (const file of ['index.html', 'server.cjs', 'NOTICE.txt'])
    copy(goose, 'dist/' + file, 'games/goose/' + file);
  // Use only the games' own title art and a single miniature sprite.
  for (const [name, src] of Object.entries({
    tower: join(tower, 'src/assets/cover.jpg'),
    north: join(north, 'game/assets/hero.jpg'),
    goose: join(goose, 'art/lake.png'),
  })) {
    await sharp(src)
      .resize({ width: 790, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile(join(out, 'web', name + '.webp'));
  }
  const atlas = sharp(join(goose, 'art/campus.png'));
  const { width, height } = await atlas.metadata();
  await atlas
    .extract({
      left: 2,
      top: Math.round(height / 4) + 2,
      width: Math.floor(width / 4) - 4,
      height: Math.floor(height / 4) - 4,
    })
    .resize(268)
    .webp({ quality: 85 })
    .toFile(join(out, 'web/duck.webp'));
  const mac = [
    '#!/bin/zsh',
    'cd "$(dirname "$0")" || exit 1',
    'export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"',
    'if ! command -v node >/dev/null; then',
    '  echo "需要安装 Node.js 24 LTS。仅教师电脑需要安装。"',
    '  read -r "?按回车退出"',
    '  exit 1',
    'fi',
    'node hub.cjs --lan --open || read -r "?启动失败，请查看上面的提示。按回车退出"',
    '',
  ];
  put('启动联机教室.command', mac.join('\n'), 0o755);
  const win = [
    '@echo off',
    'setlocal',
    'chcp 65001 >nul',
    'cd /d "%~dp0"',
    'where.exe node.exe >nul 2>nul',
    'if errorlevel 1 (',
    ' echo 需要安装 Node.js 24 LTS。仅教师电脑需要安装。',
    ' pause',
    ' exit /b 1',
    ')',
    'node.exe hub.cjs --lan --open',
    'if errorlevel 1 pause',
    'endlocal',
    '',
  ];
  put('启动联机教室.cmd', win.join('\r\n'));
  put(
    '启动联机教室.sh',
    '#!/bin/sh\ncd "$(dirname "$0")" || exit 1\nexec node hub.cjs --lan --open\n',
    0o755,
  );
  console.log('Classroom build:', out, versions);
}
if (require.main === module)
  build(...process.argv.slice(2)).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { build };
