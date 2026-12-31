'use strict';
// One listener per selected interface, one port. Game requests are dispatched
// directly in process. Nothing is proxied to another host or a public service.
const http = require('node:http');
const { isIPv4 } = require('node:net');
const { networkInterfaces, homedir } = require('node:os');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { readFileSync, writeFileSync, mkdirSync, unlinkSync } = require('node:fs');
const { createHash, randomBytes } = require('node:crypto');
const { gzipSync } = require('node:zlib');
const { spawn } = require('node:child_process');
const LOOP = '127.0.0.1',
  DEFAULT = 8765;
const games = ['tower', 'north', 'goose'];
const privateIP = (ip) => isIPv4(ip) && /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip);
function adapters(table = networkInterfaces()) {
  const seen = new Set(),
    list = [];
  for (const [name, entries] of Object.entries(table)) {
    if (
      /^(?:utun|tun|tap|awdl|llw|wg|zt|veth|vmnet|docker|lo\d|br-|bridge)|virtual|wsl|hyper-v|vmware|tailscale|vpn|bluetooth|loopback|虚拟/i.test(
        name,
      )
    )
      continue;
    for (const item of entries || []) {
      if (item.internal || !privateIP(item.address) || seen.has(item.address)) continue;
      seen.add(item.address);
      const rank = /wi-?fi|wlan|无线|^wl|^en0$/i.test(name)
        ? 0
        : /^en|^eth|ethernet|以太网/i.test(name)
          ? 1
          : 2;
      list.push({ name, ip: item.address, rank });
    }
  }
  return list.sort((a, b) => a.rank - b.rank);
}
function target(origin, id, size, code) {
  if (!id) return origin + '/';
  if (!games.includes(id)) throw Error('未知游戏');
  const path = origin + '/' + id + '/';
  if (code) {
    if (!/^\d{6}$/.test(code)) throw Error('房间号格式不正确');
    return path + { tower: '#desk=', north: '?join=', goose: '#team=' }[id] + code;
  }
  if (id === 'goose') return path + '#squad';
  return (
    path +
    '?players=' +
    (Number.isInteger(size) && size >= 2 && size <= (id === 'tower' ? 4 : 3) ? size : 2)
  );
}
function response(res, status, value) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}
function headers(res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  );
}
async function input(req) {
  if (!/^application\/json(?:;|$)/.test(req.headers['content-type'] || '')) throw Error('请求格式错误');
  const parts = [];
  let n = 0;
  for await (const b of req) {
    n += b.length;
    if (n > 512) throw Error('请求过长');
    parts.push(b);
  }
  const result = JSON.parse(Buffer.concat(parts).toString());
  if (!result || typeof result !== 'object') throw Error('请求格式错误');
  return result;
}
function assets(root) {
  const map = new Map();
  for (const [name, type] of Object.entries({
    'index.html': 'text/html',
    'desk.css': 'text/css',
    'desk.js': 'text/javascript',
    'tower.webp': 'image/webp',
    'north.webp': 'image/webp',
    'goose.webp': 'image/webp',
    'duck.webp': 'image/webp',
  })) {
    const data = readFileSync(join(root, 'web', name));
    const zip = type.startsWith('text/') ? gzipSync(data) : null;
    const tag = 'W/"' + createHash('sha256').update(data).digest('hex').slice(0, 20) + '"';
    map.set('/' + name, (req, res) => {
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('ETag', tag);
      res.setHeader('Cache-Control', 'private, no-cache');
      if (req.headers['if-none-match'] === tag) return res.writeHead(304).end();
      const compress = zip && /(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding'] || '');
      const bytes = compress ? zip : data;
      if (compress) res.setHeader('Content-Encoding', 'gzip');
      res.writeHead(200, {
        'Content-Type': type + (zip ? '; charset=utf-8' : ''),
        'Content-Length': bytes.length,
      });
      res.end(bytes);
    });
  }
  return map;
}
function openBrowser(link) {
  const [cmd, args] =
    process.platform === 'darwin'
      ? ['/usr/bin/open', [link]]
      : process.platform === 'win32'
        ? ['rundll32.exe', ['url.dll,FileProtocolHandler', link]]
        : ['xdg-open', [link]];
  const child = spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true });
  child.on('error', () => console.info('请用浏览器打开 ' + link));
  child.unref();
}
async function boot({
  root = __dirname,
  port = DEFAULT,
  lan = false,
  ip = '',
  data = process.env.GOOSE_DATA || join(homedir(), '.classroom-games', 'goosekeep'),
} = {}) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('端口无效');
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 13))
    throw Error('请在教师电脑安装 Node.js 22.13 以上版本，推荐 24 LTS。');
  const list = () => (lan ? adapters() : []);
  if (ip && !list().some((item) => item.ip === ip)) throw Error('指定的网卡不在可用的局域网中');
  const web = assets(root);
  const versions = JSON.parse(readFileSync(join(root, 'versions.json'), 'utf8'));
  const { classroom } = await import(pathToFileURL(join(root, 'games/tower/scripts/classroom.mjs')).href);
  const { makeServer } = require(join(root, 'games/north/server.cjs'));
  const { school } = require(join(root, 'games/goose/server.cjs'));
  let host = ip || list()[0]?.ip || LOOP,
    admin,
    student,
    local,
    origin,
    active,
    switching = false,
    stopped = false;
  const nonce = randomBytes(18).toString('hex');
  const attempts = new Map();
  const teacher = (req) =>
    req.socket.localAddress === LOOP &&
    req.socket.remoteAddress === LOOP &&
    req.headers.host === LOOP + ':' + port;
  function admitted(req) {
    const remote = req.socket.remoteAddress;
    return (
      req.socket.localAddress === host &&
      req.headers.host === host + ':' + port &&
      (remote === LOOP || privateIP(remote))
    );
  }
  function mount(addr) {
    const site = 'http://' + addr + ':' + port;
    const goose = school(site + '/goose', data);
    const tower = classroom(addr, port, true);
    const north = makeServer({
      lan: addr !== LOOP,
      interfaceIP: addr,
      mount: site + '/north',
      journal: { enabled: false },
      dir: join(root, 'games/north/public'),
    });
    return {
      servers: { tower, north: north.server, goose: goose.server },
      rooms: () => ({ tower: tower.classrooms(), north: north.classrooms(), goose: goose.classrooms() }),
      occupied: () => tower.classrooms().length || north.classrooms().length || goose.occupied(),
      qr: north.projector,
      stop() {
        tower.emit('close');
        void north.stop();
        goose.stop();
      },
    };
  }
  function listen(addr, num) {
    return new Promise((resolve, reject) => {
      const server = http.createServer((req, res) => {
        route(req, res).catch(() => {
          if (!res.headersSent) response(res, 400, { error: '暂时无法处理，请重试' });
          else res.destroy();
        });
      });
      server.on('upgrade', (req, socket, head) => {
        if (!active || !admitted(req) || req.url !== '/north/match' || req.headers.origin !== origin) {
          socket.destroy();
          return;
        }
        req.url = '/match';
        active.servers.north.emit('upgrade', req, socket, head);
      });
      server.once('error', reject);
      server.listen(num, addr, () => {
        server.off('error', reject);
        server.on('error', (e) => console.error('教室网络中断', e.code));
        resolve(server);
      });
    });
  }
  function release(server) {
    if (!server) return Promise.resolve();
    return new Promise((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  }
  for (let attempt = 0; ; attempt++) {
    try {
      admin = await listen(LOOP, port);
      port = admin.address().port;
      if (host !== LOOP) student = await listen(host, port);
      break;
    } catch (e) {
      release(admin);
      if (e.code === 'EADDRNOTAVAIL' && !ip) {
        host = LOOP;
        continue;
      }
      if (e.code !== 'EADDRINUSE' || attempt >= 15 || port >= 65535) throw e;
      port++;
    }
  }
  try {
    active = mount(host);
  } catch (e) {
    release(admin);
    release(student);
    throw e;
  }
  local = 'http://' + LOOP + ':' + port;
  origin = 'http://' + host + ':' + port;
  async function change(next) {
    if (next === host) return;
    if (switching || !list().some((entry) => entry.ip === next) || active.occupied())
      throw Error('无法更换');
    switching = true;
    let fresh;
    try {
      fresh = await listen(next, port);
      if (stopped || active.occupied()) throw Error('正在上课');
      const freshGames = mount(next);
      active.stop();
      release(student);
      active = freshGames;
      host = next;
      student = fresh;
      fresh = null;
      origin = 'http://' + host + ':' + port;
    } finally {
      release(fresh);
      switching = false;
    }
  }
  async function route(req, res) {
    headers(res);
    const adminHere = teacher(req);
    const guest = admitted(req);
    const deny = () => response(res, 403, { error: '请使用教室入口' });
    if (
      !active ||
      (!adminHere && !guest) ||
      (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)
    )
      return deny();
    const route = req.url.split('?')[0];
    if (!route.startsWith('/') || route.includes('\\') || route.includes('..') || route.includes('//'))
      return deny();
    if (req.method === 'POST' && req.headers.origin !== 'http://' + req.headers.host) return deny();
    if (route === '/teacher' || route.startsWith('/panel/')) {
      if (!adminHere) return deny();
      if (route === '/teacher' && req.method === 'GET') return web.get('/index.html')(req, res);
      if (route === '/panel/state' && req.method === 'GET') {
        const rooms = active.rooms();
        rooms.goose = rooms.goose.filter((r) => r.online);
        return response(res, 200, {
          origin,
          mode: host === LOOP ? 'demo' : 'lan',
          host,
          adapters: list(),
          versions,
          rooms,
          nonce,
          occupied: !!active.occupied(),
        });
      }
      if (route === '/panel/network' && req.method === 'POST') {
        const body = await input(req);
        if (body.nonce !== nonce) return deny();
        try {
          await change(body.ip);
          return response(res, 200, { ok: true });
        } catch {
          return response(res, 409, { error: '有同学在线或网卡不可用，请在开课前切换' });
        }
      }
      if (route === '/panel/qr' && req.method === 'GET') {
        if (host === LOOP) return response(res, 409, { error: '本机演练无法用其他设备扫码' });
        const q = new URL(req.url, local).searchParams;
        const id = q.get('game') || '',
          code = q.get('code') || '';
        const link = target(origin, id, Number(q.get('size')), code);
        if (code && !active.rooms()[id]?.some((r) => r.code === code && !r.playing && r.count < r.size))
          return response(res, 409, { error: '房间已满或已结束' });
        return response(res, 200, { link, src: await active.qr(link) });
      }
      return deny();
    }
    if (req.method === 'GET' && web.has(route)) return web.get(route)(req, res);
    if (!guest) return deny();
    if (req.method === 'GET' && route === '/') return web.get('/index.html')(req, res);
    if (route === '/resolve' && req.method === 'POST') {
      const { code } = await input(req);
      if (typeof code !== 'string' || !/^\d{6}$/.test(code))
        return response(res, 400, { error: '请输入六位数字' });
      const addr = req.socket.remoteAddress,
        now = Date.now();
      for (const [key, item] of attempts) if (item.until < now) attempts.delete(key);
      const meter = attempts.get(addr) || { failed: 0, until: now + 20000 };
      if (meter.failed >= 10) return response(res, 429, { error: '尝试次数较多，稍等 20 秒再试' });
      const entries = active.rooms();
      const matches = games.flatMap((id) => {
        const room = entries[id].find((r) => r.code === code);
        return room
          ? [{ game: id, full: room.playing || room.count >= room.size, link: target(origin, id, 0, code) }]
          : [];
      });
      if (!matches.length) {
        meter.failed++;
        attempts.set(addr, meter);
        return response(res, 404, { error: '没找到房间，请和队友核对六位码' });
      }
      return response(res, 200, { matches });
    }
    const match = /^\/(tower|north|goose)\//.exec(route);
    if (!match) return response(res, 404, { error: '请重新扫码' });
    if (match[1] === 'tower')
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; media-src data:; frame-ancestors 'none'; base-uri 'none'",
      );
    req.url = req.url.slice(match[0].length - 1);
    active.servers[match[1]].emit('request', req, res);
  }
  return {
    port,
    nonce,
    teacher: local + '/teacher',
    get origin() {
      return origin;
    },
    stop() {
      if (stopped) return;
      stopped = true;
      active.stop();
      active = null;
      return Promise.all([release(student), release(admin)]);
    },
  };
}
// A second double-click should open the same board. Never start a second
// writer against the same student database or terminate a different program.
async function launch(args) {
  const flag = (k) => args.find((s) => s.startsWith('--' + k + '='))?.split('=')[1];
  const data = resolve(process.env.GOOSE_DATA || join(homedir(), '.classroom-games', 'goosekeep'));
  const marker = join(data, '.teacher.json');
  const open = (url) => {
    if (args.includes('--open')) openBrowser(url);
  };
  mkdirSync(data, { recursive: true, mode: 0o700 });
  for (let retry = 0; ; retry++) {
    try {
      writeFileSync(marker, JSON.stringify({ pid: process.pid }), { mode: 0o600, flag: 'wx' });
      break;
    } catch (e) {
      if (e.code !== 'EEXIST' || retry > 4) throw e;
      let prior;
      try {
        prior = JSON.parse(readFileSync(marker, 'utf8'));
      } catch {
        throw Error('联机教室可能正在启动，请稍后重试。');
      }
      if (!Number.isSafeInteger(prior.pid) || prior.pid < 1)
        throw Error('启动记录不完整，请检查 ' + marker);
      try {
        process.kill(prior.pid, 0);
      } catch (error) {
        if (error.code !== 'ESRCH') throw error;
        unlinkSync(marker);
        continue;
      }
      if (prior.port && prior.nonce) {
        const base = 'http://' + LOOP + ':' + Number(prior.port);
        try {
          const check = await fetch(base + '/panel/state', {
            signal: AbortSignal.timeout(1200),
            redirect: 'error',
          });
          if (check.ok && (await check.json()).nonce === prior.nonce) {
            console.log('教室已经开启，继续使用 ' + base + '/teacher');
            open(base + '/teacher');
            return;
          }
        } catch {}
        throw Error('已有教室正在使用这个存档目录，请先在原窗口结束联机。');
      }
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }
  function release() {
    try {
      if (JSON.parse(readFileSync(marker, 'utf8')).pid === process.pid) unlinkSync(marker);
    } catch {}
  }
  process.once('exit', release);
  const hub = await boot({
    data,
    lan: args.includes('--lan'),
    ip: flag('ip'),
    port: Number(flag('port') || DEFAULT),
  });
  try {
    writeFileSync(marker, JSON.stringify({ pid: process.pid, port: hub.port, nonce: hub.nonce }), {
      mode: 0o600,
    });
  } catch (error) {
    await hub.stop();
    throw error;
  }
  console.log('\n  课堂联机   请保持此窗口开启\n  教师端    ' + hub.teacher);
  console.log(
    hub.origin.includes(LOOP)
      ? '  仅限本机演练。学生扫码需连接教室 Wi-Fi 并使用局域网启动器。'
      : '  学生端    ' + hub.origin + '/',
  );
  console.log('  下课后按 Ctrl+C 关闭。仅供可信教室网络使用。\n');
  open(hub.teacher);
  process.once('SIGINT', hub.stop);
  process.once('SIGTERM', hub.stop);
}
if (require.main === module)
  launch(process.argv.slice(2)).catch((e) => {
    console.error('启动失败', e.message);
    process.exitCode = 1;
  });
module.exports = { boot, adapters, target };
