'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict');
const { Arena } = require('../server/rooms'),
  B = require('../src/bank'),
  { MATCH_VERSION } = require('../src/net');
const { encoder, decoder } = require('../src/lan-frame');
for (const size of [2, 3])
  test(
    'LAN frame stream equals private seat snapshots, including reconnection and salvos / ' + size,
    () => {
      let now = 1,
        full = 0,
        patches = 0,
        frames = 0;
      const arena = new Arena({ now: () => now });
      arena.entropy = { ...arena.entropy, seed: () => 1729 };
      const hello = { type: 'hello', v: MATCH_VERSION, bank: B.REV, units: [0, 1, 2], quick: false, size };
      let room = '';
      const seats = [];
      function attach(p, key) {
        const encode = encoder(),
          decode = decoder();
        let seat, last;
        const c = arena.add(
          (m) => {
            if (m.type === 'seat') seat = m;
            const raw = JSON.stringify(m);
            const payload = JSON.stringify(encode(m));
            const got = decode(JSON.parse(payload));
            if (m.type === 'frame') {
              frames++;
              full += Buffer.byteLength(raw);
              patches += Buffer.byteLength(payload);
              const { number, ...view } = got;
              assert.deepEqual(view, JSON.parse(raw));
              if (p && view.state.players[0].shot) assert.equal('x' in view.state.players[0].shot, false);
              if (last)
                assert.equal(
                  JSON.stringify(last.value),
                  last.copy,
                  'mutated an earlier interpolation frame',
                );
              last = { value: got, copy: JSON.stringify(got) };
            }
          },
          () => {},
        );
        const send = (m) => arena.message(c, m);
        send({ ...hello, action: key ? 'resume' : p ? 'join' : 'host', room, key });
        room = seat.room;
        return { key: seat.key, send, c };
      }
      for (let p = 0; p < size; p++) seats.push(attach(p));
      for (const seat of seats) seat.send({ type: 'ready', units: hello.units, ready: true });
      const r = arena.rooms.get(room);
      let seq = 0;
      const command = (cmd) => seats[0].send({ type: 'cmd', seq: ++seq, cmd });
      for (let i = 0; i < 300; i++) {
        if (i % 6 === 0) {
          const slot = i / 6,
            id = r.seats[0].ids[slot];
          command({ kind: 'answer', slot, pick: B.get(id).correct });
          if (slot === 10) command({ kind: 'cannon', x: 0.41, y: 0.55 });
        }
        if (i === 90) {
          arena.leave(seats[1].c);
          now += 2350;
          arena.pulse();
          seats[1] = attach(1, seats[1].key);
        }
        now += 200;
        arena.pulse();
      }
      assert.equal(r.seats[0].answers.length, 50);
      assert(r.game.players[0].impact, 'the test must include a resolved shot');
      assert(patches < full * 0.33);
      console.log('LAN', size, JSON.stringify({ frames, full, patches, saved: 1 - patches / full }));
    },
  );
test('missing dependency requires a new snapshot', () => {
  const unpack = decoder();
  assert.throws(() => unpack({ type: 'patch', number: 2 }));
  unpack({ type: 'frame', number: 1, state: {} });
  assert.throws(() => unpack({ type: 'patch', number: 3 }));
});
