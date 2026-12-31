'use strict';
const $ = (id) => document.getElementById(id);
const catalog = {
  tower: { name: '星轨全科塔', players: '2–4 人', mode: '组队闯关', sizes: [2, 3, 4] },
  north: { name: '北港纪元', players: '2–3 人', mode: '海岛对战', sizes: [2, 3] },
  goose: { name: '鹅堡学院', players: '3 人', mode: '小队协作', sizes: [] },
};
const sizes = { tower: 4, north: 3 };
function el(tag, label, cls) {
  const dom = document.createElement(tag);
  if (label) dom.textContent = label;
  if (cls) dom.className = cls;
  return dom;
}
function urlFor(origin, id, code) {
  if (!id) return origin + '/';
  const suffix = code
    ? { tower: '#desk=', north: '?join=', goose: '#team=' }[id] + code
    : id === 'goose'
      ? '#squad'
      : '?players=' + sizes[id];
  return origin + '/' + id + '/' + suffix;
}
function icon(kind) {
  const root = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(root, 'svg'),
    use = document.createElementNS(root, 'use');
  use.setAttribute('href', '#' + kind);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}
function card(id, teacher) {
  const game = catalog[id],
    b = el(teacher ? 'button' : 'a', '', 'card ' + id);
  const art = el('img', '', 'art');
  art.alt = '';
  art.src = '/' + id + '.webp';
  b.append(art);
  if (id === 'goose') {
    const duck = el('img', '', 'duck');
    duck.alt = '';
    duck.src = '/duck.webp';
    b.append(duck);
  }
  b.append(el('strong', game.name), el('small', game.players + ' · ' + game.mode), el('span', '', 'mark'));
  b.lastChild.append(icon('right'));
  return b;
}
async function api(path, fields) {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 4800);
  try {
    const res = await fetch(path, {
      signal: controller.signal,
      cache: 'no-store',
      ...(fields
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields) }
        : {}),
    });
    const json = await res.json();
    if (!res.ok) throw Error(json.error);
    return json;
  } catch (e) {
    throw Error(
      /[\u3400-\u9fff]/.test(e.message) && e.name === 'Error'
        ? e.message
        : '连不上教室，请检查 Wi-Fi 后再试',
    );
  } finally {
    clearTimeout(timer);
  }
}
function student() {
  $('role').textContent = '学生端';
  $('student').hidden = $('local').hidden = false;
  document.body.className = 'student';
  if (location.hostname === '127.0.0.1') $('local').textContent = '本机演练';
  for (const id of Object.keys(catalog)) {
    const link = card(id, false);
    link.href = urlFor(location.origin, id);
    $('games').append(link);
  }
  const digits = $('digits'),
    message = $('feedback'),
    matches = $('matches');
  let busy = false,
    turn = 0;
  function reset() {
    busy = false;
    turn++;
    $('join').disabled = false;
    digits.readOnly = false;
    matches.replaceChildren();
    message.textContent = '';
  }
  window.addEventListener('pageshow', reset);
  digits.addEventListener('input', () => {
    if (busy) return;
    reset();
    const value = digits.value.trim().normalize('NFKC');
    const fragment = value.match(/(?:#desk=|#team=|[?&]join=)(\d{6})(?:&guest=1)?$/);
    const next = fragment?.[1] || value.replace(/[\s-]/g, '');
    if (/^\d{0,6}$/.test(next)) digits.value = next;
    else {
      digits.value = '';
      message.textContent = '请输入六位数字，也可以粘贴队友的邀请链接';
    }
  });
  $('lookup').onsubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const code = digits.value;
    if (!/^\d{6}$/.test(code)) {
      message.textContent = '请输入完整的六位房间码';
      digits.focus();
      return;
    }
    reset();
    busy = true;
    digits.blur();
    digits.readOnly = true;
    message.textContent = '正在找房间…';
    $('join').disabled = true;
    const request = turn;
    try {
      const data = await api('/resolve', { code });
      if (request !== turn) return;
      const items = data.matches;
      if (items.length === 1 && !items[0].full) {
        location.assign(items[0].link);
        return;
      }
      message.textContent =
        items.length > 1
          ? '有两个游戏使用了同一个码，请选择游戏。'
          : '房间已满或已开局。原成员可用之前的浏览器返回。';
      for (const entry of items) {
        const link = el('a', catalog[entry.game].name + (entry.full ? ' · 返回' : ' · 加入'));
        link.href = entry.link;
        matches.append(link);
      }
    } catch (err) {
      if (turn === request) {
        message.textContent = err.message;
        digits.select();
      }
    } finally {
      if (turn === request) {
        busy = false;
        digits.readOnly = false;
        $('join').disabled = false;
      }
    }
  };
}
function teacher() {
  $('role').textContent = '教师端';
  $('teacher').hidden = $('network').hidden = false;
  const cards = {},
    screen = $('screen'),
    settings = $('settings');
  let state = null,
    id = '',
    code = '',
    target = '',
    shown = '',
    sequence = 0,
    ready = false;
  let lastRooms = '',
    lastAdapters = '',
    polling = false,
    toasting = 0;
  function toast(message) {
    $('toast').textContent = message;
    $('toast').hidden = false;
    clearTimeout(toasting);
    toasting = setTimeout(() => {
      $('toast').hidden = true;
    }, 3200);
  }
  function closeScreen() {
    screen.close();
    if (document.fullscreenElement === screen) document.exitFullscreen().catch(() => {});
  }
  function project() {
    if (!ready) return;
    if (!screen.open) {
      screen.showModal();
      if (screen.requestFullscreen) screen.requestFullscreen().catch(() => {});
    }
  }
  screen.querySelector('.x').onclick = closeScreen;
  screen.oncancel = (e) => {
    e.preventDefault();
    closeScreen();
  };
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && screen.open) screen.close();
  });
  $('project').onclick = project;
  function setView(a = '', b = '') {
    if (!state) return;
    id = a;
    code = b;
    for (const btn of document.querySelectorAll('#rooms button'))
      btn.textContent = btn.dataset.game === id && btn.dataset.code === code ? '已选此房' : '显示邀请码';
    $('all').setAttribute('aria-pressed', String(!id));
    for (const k of Object.keys(cards)) {
      cards[k].setAttribute('aria-pressed', String(k === id));
      cards[k].lastChild.replaceChildren(icon(k === id ? 'check' : 'right'));
    }
    const hint = $('hint');
    hint.replaceChildren();
    if (code) hint.textContent = '房间 ' + code + ' · 仅邀请这一组。满员后自动切回游戏入口。';
    else if (!id) hint.textContent = '学生连接同一 Wi-Fi，扫码后选游戏或输入六位码。';
    else if (id === 'goose') hint.textContent = '扫码直达三人小队，队长可创建分工或接力任务。';
    else {
      hint.append(el('span', '默认人数'));
      for (const n of catalog[id].sizes) {
        const chip = el('button', n + ' 人', 'chip');
        chip.setAttribute('aria-pressed', String(n === sizes[id]));
        chip.onclick = () => {
          sizes[id] = n;
          setView(id);
        };
        hint.append(chip);
      }
    }
    const label = id ? catalog[id].name : '扫码选游戏';
    const role = code ? '小组邀请' : id ? '游戏入口 · ' + (sizes[id] || 3) + ' 人' : '全班入口';
    $('scope').textContent = role;
    $('posterTitle').textContent = code ? '房间 ' + code : label;
    $('screenTitle').textContent = label;
    $('bigCode').textContent = code;
    $('screenScope').textContent = role;
    showLink();
  }
  async function showLink() {
    const ticket = ++sequence;
    ready = false;
    $('project').disabled = true;
    target = urlFor(state.origin, id, code);
    const local = state.mode !== 'lan';
    $('demo').querySelector('strong').textContent =
      state.mode === 'lost' ? '教室网络已改变' : '仅限本机体验';
    $('copyLink').hidden = state.mode === 'lost';
    $('destination').hidden = state.mode === 'lost';
    $('enter').hidden = state.mode === 'lost';
    $('enter').href = $('destination').href = target;
    $('bigLink').textContent = $('destination').textContent = target.replace(/^http:\/\//, '');
    $('demo').hidden = !local;
    $('qr').hidden = true;
    $('bigQr').hidden = true;
    if (local) {
      if (screen.open) closeScreen();
      return;
    }
    const q = new URLSearchParams({ game: id, size: sizes[id] || '', code });
    try {
      const data = await api('/panel/qr?' + q);
      if (ticket !== sequence || data.link !== target) return;
      const pre = new Image();
      pre.src = data.src;
      await pre.decode();
      if (ticket !== sequence) return;
      $('qr').src = $('bigQr').src = data.src;
      $('qr').hidden = $('bigQr').hidden = false;
      $('qr').alt = $('posterTitle').textContent + '二维码';
      shown = target;
      ready = true;
      $('project').disabled = false;
    } catch (e) {
      if (ticket === sequence) {
        shown = '';
        toast(e.message);
      }
    }
  }
  for (const k of Object.keys(catalog)) {
    const b = (cards[k] = card(k, true));
    $('choices').append(b);
    b.onclick = () => setView(k);
  }
  $('all').onclick = () => setView();
  $('copyLink').onclick = async () => {
    try {
      await navigator.clipboard.writeText(target);
      toast('已复制学生入口');
    } catch {
      const range = document.createRange();
      range.selectNodeContents($('destination'));
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      toast('已选中网址，可按复制键');
    }
  };
  function drawRooms() {
    const roster = state.rooms;
    const serialized = JSON.stringify(roster);
    if (lastRooms === serialized) return;
    lastRooms = serialized;
    const rooms = $('rooms');
    rooms.replaceChildren();
    let total = 0,
      online = 0;
    for (const k of Object.keys(catalog))
      for (const row of roster[k]) {
        total++;
        online += row.online;
        const line = el('div', '', 'room');
        const seats = el('i');
        seats.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < row.size; i++)
          seats.append(el('span', '', i < row.online ? 'seat' : i < row.count ? 'reserved' : ''));
        const mark =
          k === 'goose'
            ? row.mode === 'relay'
              ? '接力'
              : '分工'
            : k === 'north'
              ? row.quick
                ? '快局'
                : '经典局'
              : '组队';
        const open = !row.playing && row.count < row.size;
        let desc = open ? '还差 ' + (row.size - row.count) + ' 人' : row.playing ? '进行中' : '等待准备';
        if (k === 'north' && !open && !row.playing) desc = row.ready + ' 人已准备';
        if (k === 'goose') desc = row.ready + ' / 3 完成';
        if (row.online < row.count) desc = k === 'goose' ? desc + ' · 有人离线' : '等待重连';
        line.append(
          el('b', catalog[k].name),
          el('strong', row.code),
          seats,
          el('small', mark + ' · ' + row.online + ' / ' + row.size + ' 在线'),
          el('span', desc, 'state'),
        );
        if (open) {
          const btn = el('button', code === row.code && id === k ? '已选此房' : '显示邀请码');
          btn.dataset.game = k;
          btn.dataset.code = row.code;
          btn.setAttribute('aria-label', '显示房间 ' + row.code + ' 的邀请码');
          btn.onclick = () => {
            setView(k, row.code);
            lastRooms = '';
            drawRooms();
            $('poster').scrollIntoView({ block: 'nearest' });
          };
          line.append(btn);
        }
        rooms.append(line);
      }
    $('count').value = String(total);
    $('total').textContent = total ? online + ' 人在线 · 自动刷新' : '建房后会在这里显示人数';
    if (code && !roster[id]?.some((x) => x.code === code && !x.playing && x.count < x.size)) {
      closeScreen();
      setView(id);
      toast('该房间已经满员或结束，已切回游戏入口');
    }
  }
  function drawAdapters() {
    const key = JSON.stringify([state.host, state.adapters, state.occupied]);
    if (key === lastAdapters) return;
    lastAdapters = key;
    $('adapters').replaceChildren();
    for (const item of state.adapters) {
      const current = item.ip === state.host;
      const b = el('button', item.name, 'setting');
      b.append(el('span', item.ip + (current ? ' ✓' : '')));
      b.disabled = state.occupied && !current;
      b.setAttribute('aria-pressed', String(current));
      b.onclick = async () => {
        if (current) {
          settings.close();
          return;
        }
        b.disabled = true;
        try {
          await api('/panel/network', { ip: item.ip, nonce: state.nonce });
          settings.close();
          await poll();
          toast('已切换，学生请重新扫码');
        } catch (e) {
          $('netInfo').textContent = e.message;
          b.disabled = false;
        }
      };
      $('adapters').append(b);
    }
    $('netInfo').textContent = !state.adapters.length
      ? '未检测到可用的局域网网卡。连上教室网络后重新检测。'
      : state.occupied
        ? '游戏中暂不切换网卡。'
        : '选择老师和学生共用的网卡。切换后入口地址会变化。';
  }
  async function poll() {
    if (polling) return;
    polling = true;
    try {
      const next = await api('/panel/state');
      if (next.mode === 'lan' && !next.adapters.some((a) => a.ip === next.host)) next.mode = 'lost';
      const refresh = !state || next.origin !== state.origin || next.mode !== state.mode;
      state = next;
      $('status').textContent =
        state.mode === 'lost' ? '网卡已断开' : state.mode === 'demo' ? '本机演练' : '局域网已开启';
      $('signal').dataset.mood = state.mode;
      if (refresh) setView();
      else if (state.mode === 'lan' && shown !== target && !ready) showLink();
      drawRooms();
      drawAdapters();
    } catch (e) {
      ready = false;
      shown = '';
      sequence++;
      $('status').textContent = '正在重连';
      $('signal').dataset.mood = 'lost';
      $('qr').hidden = true;
      $('project').disabled = true;
      $('total').textContent = '暂时无法获取房间信息';
      lastRooms = '';
      $('rooms').replaceChildren();
      $('count').value = '–';
      if (screen.open) closeScreen();
    } finally {
      polling = false;
    }
  }
  $('network').onclick = () => {
    settings.showModal();
    poll();
  };
  settings.querySelector('.x').onclick = () => settings.close();
  $('refresh').onclick = () => {
    lastAdapters = '';
    poll();
  };
  window.addEventListener('pageshow', poll);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) poll();
  });
  setInterval(() => {
    if (!document.hidden) poll();
  }, 2200);
  poll();
}
if (location.pathname === '/teacher') teacher();
else student();
