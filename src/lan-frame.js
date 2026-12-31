'use strict';
// Only run AFTER the arena has filtered the frame for this one seat. WebSocket
// is ordered. The first frame on every new connection is self-contained.
const rows = ['players', 'ports', 'ships'];
function same(a, b) {
  return a === b || (a && typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b));
}
function diff(prev, next) {
  const changed = {};
  for (const k of Object.keys(next)) if (!same(prev[k], next[k])) changed[k] = next[k];
  return changed;
}
function lostKeys(prev, next) {
  return Object.keys(prev).some((k) => !Object.hasOwn(next, k));
}
function encoder() {
  let last = null,
    n = 0;
  return (frame) => {
    if (frame.type !== 'frame') return frame;
    // Arena mutates its own world in place. Keep a detached snapshot of ONLY
    // the previously visible world. Both question lists are append-only.
    const world = JSON.parse(JSON.stringify(frame.state));
    const before = last;
    last = {
      world,
      id: frame.id,
      answers: frame.answers.length,
      ids: frame.ids.length,
      net: JSON.stringify(frame.net),
      units: JSON.stringify(frame.units),
    };
    if (
      !before ||
      frame.id !== before.id ||
      last.ids < before.ids ||
      last.answers < before.answers ||
      lostKeys(before.world, world)
    )
      return { ...frame, number: ++n };
    const out = { type: 'patch', number: ++n, ack: frame.ack, state: {} };
    if (last.answers > before.answers) out.answers = frame.answers.slice(before.answers);
    if (last.ids > before.ids) out.ids = frame.ids.slice(before.ids);
    if (last.net !== before.net) out.net = frame.net;
    if (last.units !== before.units) out.units = frame.units;
    for (const k of Object.keys(world)) {
      const prev = before.world[k],
        next = world[k];
      if (
        rows.includes(k) &&
        prev?.length === next.length &&
        next.every((v, i) => v && prev[i] && !lostKeys(prev[i], v))
      ) {
        for (let i = 0; i < next.length; i++) {
          const delta = diff(prev[i], next[i]);
          if (Object.keys(delta).length) (out[k] ??= []).push([i, delta]);
        }
      } else if (!same(prev, next)) out.state[k] = next;
    }
    return out;
  };
}
function decoder() {
  let previous = null;
  return (m) => {
    if (m.type === 'frame') {
      previous = m;
      return m;
    }
    if (m.type !== 'patch') return m;
    if (!previous || previous.number + 1 !== m.number) throw Error('需要重同步');
    // Never edit a previous frame: the renderer is still interpolating from it.
    const state = { ...previous.state, ...m.state };
    for (const k of rows)
      if (m[k]) {
        const list = state[k].slice();
        for (const [i, fields] of m[k]) {
          if (!Number.isInteger(i) || i < 0 || i >= list.length) throw Error('无效画面');
          list[i] = { ...list[i], ...fields };
        }
        state[k] = list;
      }
    const next = { ...previous, state, number: m.number, ack: m.ack };
    if (m.ids) next.ids = next.ids.concat(m.ids);
    if (m.answers) next.answers = next.answers.concat(m.answers);
    if (m.units) next.units = m.units;
    if (m.net) next.net = m.net;
    previous = next;
    return next;
  };
}
module.exports = { encoder, decoder };
