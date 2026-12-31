'use strict';
// Run after build.cjs. Uses only known local game operations and scratch data.
const assert = require('node:assert/strict'),
  http = require('node:http');
const { once } = require('node:events'),
  { join, resolve } = require('node:path'),
  { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os'),
  { randomBytes } = require('node:crypto');
const { WebSocket } = require('ws'),
  { MATCH_VERSION } = require('../src/net'),
  bank = require('../src/bank');
const scratch = mkdtempSync(join(tmpdir(), 'classroom-qa-'));
const root = resolve(process.argv[2] || 'classroom-release');
const { boot, adapters, target } = require(join(root, 'hub.cjs'));
const any = () => randomBytes(16).toString('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const many = (n, job) => Promise.all(Array.from({ length: n }, (_, i) => job(i)));
const all = (list, job) => Promise.all(list.map(job));
async function main() {
  const ip = (address) => [{ address, internal: false }];
  assert.deepEqual(
    adapters({
      utun3: ip('10.0.0.5'),
      Ethernet: ip('172.21.0.5'),
      en0: ip('192.168.1.9'),
      WiFi: ip('169.254.1.5'),
      bridge0: ip('10.1.1.1'),
      en8: ip('127.0.0.1'),
    }).map((x) => x.ip),
    ['192.168.1.9', '172.21.0.5'],
  );
  const occupied = http.createServer();
  occupied.listen(0, '127.0.0.1');
  await once(occupied, 'listening');
  const port = occupied.address().port;
  let h;
  try {
    h = await boot({ root, port, data: scratch });
  } finally {
    occupied.close();
  }
  assert(h.port !== port);
  const origin = h.origin;
  const sockets = [];
  const headers = { 'content-type': 'application/json', origin };
  async function post(path, body, token, status = 200) {
    const r = await fetch(origin + path, {
      headers: { ...headers, ...(token ? { authorization: 'Bearer ' + token } : {}) },
      method: 'POST',
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    assert.equal(r.status, status, path);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    return r.json();
  }
  const tower = (act, fields, status) => post('/tower/desk/' + act, fields, '', status);
  const roomInfo = async () => (await (await fetch(origin + '/panel/state')).json()).rooms;
  let back;
  try {
    const blocked = await fetch(origin + '/resolve', {
      method: 'POST',
      headers: { ...headers, origin: 'https://example.invalid' },
      body: '{}',
    });
    assert.equal(blocked.status, 403);
    await post('/goose/events', { since: '' }, '', 401);
    assert.equal((await fetch(origin + '/goose/join')).status, 404);
    assert.equal((await fetch(origin + '/north/phone')).status, 404);
    assert.equal((await fetch(origin + '/panel/qr')).status, 409);
    const begin = performance.now();
    const loaded = await many(36, async (i) => {
      const path = i < 12 ? '/tower/app.js' : i < 24 ? '/north/' : '/goose/';
      const r = await fetch(origin + path);
      assert.equal(r.headers.get('content-encoding'), 'gzip');
      const bytes = (await r.arrayBuffer()).byteLength;
      assert(bytes > 1000000);
      const check = await fetch(origin + path, { headers: { 'if-none-match': r.headers.get('etag') } });
      assert.equal(check.status, 304);
      return Number(r.headers.get('content-length'));
    });
    const preload = Math.round(performance.now() - begin);
    const tickets = await many(3, async () => {
      const host = { ticket: any(), size: 4 },
        owner = await tower('create', host);
      assert.deepEqual(await tower('create', host), owner);
      const join = { ticket: any(), code: owner.code },
        first = await tower('join', join);
      assert.deepEqual(await tower('join', join), first);
      const guests = await many(2, () => tower('join', { ticket: any(), code: owner.code }));
      const members = [owner, first, ...guests];
      for (const m of members) {
        const batch = await tower('poll', { id: m.id, ack: 0 });
        assert.equal(batch.items.at(-1).ready, true);
        m.ack = batch.items.at(-1).seq;
      }
      return { members, code: owner.code };
    });
    function net(action, room) {
      const ws = new WebSocket(origin.replace('http:', 'ws:') + '/north/match', { origin });
      sockets.push(ws);
      const c = { ws, frame: 0, code: '', received: 0 };
      return new Promise((ok, no) => {
        let timeout = setTimeout(() => no(Error('north lobby timed out')), 4500);
        ws.on('error', no);
        ws.on('open', () =>
          ws.send(
            JSON.stringify({
              type: 'hello',
              action,
              room,
              delta: 1,
              v: MATCH_VERSION,
              size: 3,
              bank: bank.REV,
              units: [0],
            }),
          ),
        );
        ws.on('message', (buffer) => {
          const msg = JSON.parse(buffer.toString());
          if (msg.type === 'seat') {
            clearTimeout(timeout);
            c.code = msg.room;
            ok(c);
          }
          if (msg.type === 'frame' || msg.type === 'patch') {
            assert.equal(msg.number, c.frame + 1);
            c.frame = msg.number;
            c.received += buffer.length;
          }
        });
      });
    }
    const fleets = await many(4, async () => {
      const host = await net('host');
      const pair = await many(2, () => net('join', host.code));
      const members = [host, ...pair];
      for (const c of members) c.ws.send(JSON.stringify({ type: 'ready', ready: true, units: [0] }));
      return { code: host.code, members };
    });
    const goose = (cmd, serial = -1, token = '', receipt = any()) =>
      post('/goose/api', { cmd, serial, receipt }, token);
    const squads = await many(4, async () => {
      const [a, b, c] = await many(3, () => goose({ k: 'sync' }));
      const receipt = any();
      const create = () => goose({ k: 'createTeam', mode: 'split', bonus: '' }, 0, a.token, receipt);
      const group = await create();
      assert.deepEqual(await create(), group);
      const code = group.view.team.code;
      const watch = post('/goose/events', { since: group.cursor }, a.token);
      const join = { k: 'joinTeam', code };
      await goose(join, 0, b.token);
      assert.deepEqual(await watch, { changed: true });
      await goose(join, 0, c.token);
      const { view } = await goose({ k: 'sync' }, 1, a.token);
      assert.equal(view.team.members.filter(Boolean).length, 3);
      return { code, members: [a, b, c] };
    });
    const rooms = await roomInfo();
    const allRooms = Object.values(rooms).flat();
    assert.equal(allRooms.length, 11);
    assert.equal(
      allRooms.reduce((n, r) => n + r.online, 0),
      36,
    );
    for (const r of allRooms) {
      const { matches } = await post('/resolve', { code: r.code });
      assert(matches.some((entry) => entry.link === target(origin, entry.game, 0, r.code) && entry.full));
    }
    const durations = [];
    for (let seq = 1; seq <= 36; seq++) {
      await all(tickets, async ({ members }) => {
        const t = performance.now();
        const [a, ...guests] = members;
        const data = { type: 'test', seq };
        const send = { id: a.id, seq, data };
        await tower('send', send);
        if (seq % 9 === 0) await tower('send', send);
        await all(guests, async (g) => {
          const request = { id: g.id, ack: g.ack };
          const { items } = await tower('poll', request);
          assert.equal(items.length, 1);
          assert.deepEqual(items[0].data, data);
          assert.equal(items[0].seq, g.ack + 1);
          if (seq % 9 === 0) assert.deepEqual((await tower('poll', request)).items, items);
          g.ack++;
        });
        durations.push(performance.now() - t);
      });
      if (seq % 4 === 0)
        await all(squads, async (s) => all(s.members, (m) => goose({ k: 'sync' }, 1, m.token)));
      await sleep(55);
    }
    assert(fleets.every((r) => r.members.every((s) => s.frame >= 8)));
    assert.equal((await roomInfo()).tower.length, 3);
    assert(!JSON.stringify(rooms).match(/key|token|nickname|answers|units|players|members/));
    durations.sort((a, b) => a - b);
    console.log(
      JSON.stringify({
        clients: 36,
        rooms: allRooms.length,
        downloadBytes: loaded.reduce((a, b) => a + b, 0),
        preloadMs: preload,
        relayCycles: durations.length,
        p95Ms: Math.round(durations[Math.floor(0.95 * durations.length)] * 10) / 10,
        seaFrames: fleets[0].members[0].frame,
        memoryMiB: Math.round(process.memoryUsage().rss / 1048576),
      }),
    );
    const user = squads[0].members[1];
    for (const ws of sockets) ws.terminate();
    await h.stop();
    // Allow the Node client pool to retire its previous sockets, too.
    await new Promise((resolve) => setTimeout(resolve, 30));
    back = await boot({ root, port: h.port, data: scratch });
    assert.equal(back.origin, origin);
    const restored = await goose({ k: 'sync' }, -1, user.token);
    assert.equal(restored.view.team.code, squads[0].code);
    assert.equal((await roomInfo()).tower.length, 0);
    assert.equal((await roomInfo()).north.length, 0);
    console.log(
      'Room isolation, retransmission, private views, seat retention, restart and durable academy save OK',
    );
  } finally {
    for (const ws of sockets) ws.terminate();
    await h.stop();
    await back?.stop();
  }
}
main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => rmSync(scratch, { recursive: true, force: true }));
