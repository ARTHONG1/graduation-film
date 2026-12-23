import { Film } from './film.js';
import { renderAudio, mixdown, peaks } from './audio.js';
import { exportMp4 } from './export.js';
import { exportPptx } from './pptx.js';
import { FPS, SCENES } from './util.js';
import { DEMO, paint } from './demo.js';
import { script, inked, F } from './glyph.js';

const SRC = '<!doctype html>\n' + document.documentElement.outerHTML; // 내용만 갈아 끼워 다시 저장하려고 처음 모습을 보관한다
const $ = id => document.getElementById(id), MAX = 60, SIDE = 2048, OPEN = '<script id="deck" type="application/json">';
const deck = JSON.parse($('deck').textContent), day = new Date(), today = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;

const T = { name: '김하늘', school: '한빛고등학교', date: today, from: '너의 친구들', message: '함께 웃던 교실도\n늘 걷던 복도도\n이제는 추억이 되겠지.\n어디에 있든 너답게 빛나길.\n졸업 진심으로 축하해!', big: '졸업', end: '졸업을 축하해', cap0: '우리의 봄', cap1: '평생 친구', cap2: '고마워', cap3: '김하늘', line0: '안녕, 우리의 교실', line1: '수고했어', line2: '또 만나자', line3: '사랑해', ...deck.text };
const LABEL = { name: ['졸업하는 사람', 20], school: ['학교', 24], date: ['졸업식 날짜'], from: ['보내는 사람', 20], message: ['편지', 400], big: ['큰 제목', 8], end: ['마지막 인사', 16] };
for (let i = 0; i < 4; i++) { LABEL['cap' + i] = LABEL['line' + i] = [`폴라로이드 ${i + 1}에 쓸 말`, 14]; }
const FIELDS = { camera: ['date'], title: ['big', 'name', 'school', 'date'], strip: [], darkroom: [], cuts: ['date'], table: ['cap0', 'cap1', 'cap2', 'cap3', 'date'], line: ['line0', 'line1', 'line2', 'line3'], letter: ['name', 'message', 'from', 'date'], finale: ['end', 'name', 'school', 'date'] };
const usedBy = k => Object.keys(FIELDS).filter(id => FIELDS[id].includes(k));

let photos = [], pins = {}, music = null, film = null, busy = false, job = null, dirty = false, url = null;
let cur = 'title', slot = -1, key = '', at = null, tipOn = false, playing = false, pos = 0, actx = null, node = null, startAt = 0, lastFrame = -1, live = null;
let q = { w: 1280, h: 720, sub: 2, taps: 28 }; const FINE = { w: 1920, h: 1080, sub: 6, taps: 32 }; // 재생할 때와 멈췄을 때의 화질

const note = (s, bad = false) => { $('note').textContent = s; $('note').classList.toggle('bad', bad); };
const wait = (s, k = 0, clear = false) => { $('wait').hidden = s === null; $('wait').classList.toggle('clear', clear); if (s !== null) { $('waitText').textContent = s; $('wait').querySelector('i').style.transform = `scaleX(${k})`; if (intro) signTo = k * .9; } };
const scene = id => SCENES.find(s => s.id === id), el = (t, o = {}, ...c) => { const e = Object.assign(document.createElement(t), o); e.append(...c); return e; };

// ---------- 첫 화면 ----------
// 준비하는 동안 제목이 손글씨로 써지고, 다 되면 그 뒤에서 필름이 돌아간다
let intro = true, signTo = 0, signed = 0; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, peek = [0, 0], aimAt = [0, 0], BEHIND = [document.querySelector('header'), document.querySelector('.bar'), $('reel'), $('note'), $('sound'), $('panel')];
{
  const lg = inked($('logo').getContext('2d')), lw = script(lg, '졸업 필름', 92).width; $('logo').width = Math.ceil(lw + 16); $('logo').height = 104; lg.fillStyle = '#f6ead6'; lg.font = F.pen(92); lg.fillText('졸업 필름', 8, 82);
  const g = inked($('sign').getContext('2d')), z = 1480 / script(g, '졸업 필름', 100).width * 100, word = script(g, '졸업 필름', z); $('sign').height = Math.ceil(z * 1.16); g.fillStyle = '#fff3dc';
  const ink = () => { const to = calm ? signTo : signed + Math.min(.02, (signTo - signed) * .14 + .0004); if (to > signed) { word.draw(g, 20, z * .9, signed * word.total, Math.min(1.001, to) * word.total); signed = to; } if (signed < 1 && intro) requestAnimationFrame(ink); }; ink();
  BEHIND.forEach(e => { e.inert = true; });
}
function overture() { // 소리 없이 도는 필름. 마우스를 따라 카메라가 살짝 움직인다
  signTo = 1.001; $('stage').classList.add('lit'); $(deck.text ? 'watch' : 'make').focus({ preventScroll: true }); const t0 = performance.now();
  if (calm) return film.hero(2.2, FINE); const loop = () => { if (!intro) return; for (const i of [0, 1]) peek[i] += (aimAt[i] - peek[i]) * .05; film.hero((performance.now() - t0) / 1000, { ...q, peek }); pace(); requestAnimationFrame(loop); }; loop();
}
function enter(then, glide = true) {
  if (!intro || !film?.ready || busy) return; intro = false;
  const go = () => { $('stage').classList.remove('hero', 'lit'); $('intro').hidden = true; BEHIND.forEach(e => { e.inert = false; }); pick(cur); then?.(); };
  if (!glide || calm || !document.startViewTransition) return go(); const h = document.documentElement; h.classList.add('enter'); document.startViewTransition(go).finished.finally(() => h.classList.remove('enter'));
}
$('stage').addEventListener('pointermove', e => { if (intro && e.pointerType === 'mouse') { aimAt[0] = e.clientX / innerWidth * 2 - 1; aimAt[1] = e.clientY / innerHeight * 2 - 1; } });
$('intro').onclick = e => e.stopPropagation(); $('make').onclick = () => enter(); $('watch').onclick = () => enter(() => { at = null; pos = 0; $('full').onclick(); }, false);
if (deck.text) { $('lead').textContent = [T.school, T.name].map(s => s.trim()).filter(Boolean).join(' ') || '졸업을 축하해요'; $('watch').textContent = '영상 보기'; $('make').textContent = '고치기'; $('watch').classList.add('main'); $('make').classList.remove('main'); $('watch').after($('make')); }

// ---------- 사진 ----------
async function toPhoto(src, fx = .5, fy = .42) { // 휴대폰 사진의 회전 정보를 반영하고 알맞은 크기로 줄인다
  const im = await createImageBitmap(src, { imageOrientation: 'from-image' }), k = Math.min(1, SIDE / Math.max(im.width, im.height));
  const c = el('canvas', { width: Math.max(1, Math.round(im.width * k)), height: Math.max(1, Math.round(im.height * k)) }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); im.close();
  const s = Math.min(1, 480 / Math.max(c.width, c.height)), t = el('canvas', { width: Math.max(1, c.width * s), height: Math.max(1, c.height * s) }), tg = t.getContext('2d'); tg.imageSmoothingQuality = 'high'; tg.drawImage(c, 0, 0, t.width, t.height);
  return { canvas: c, aspect: c.width / c.height, fx, fy, thumb: t.toDataURL('image/jpeg', .85) };
}
// 첫 사진은 타이틀, 마지막 사진은 끝 장면에. 나머지는 순서대로 채우고 직접 고른 칸은 그대로 둔다. 한 칸에만 넣은 사진(solo)은 다른 칸으로 번지지 않는다
function layout() {
  const out = {}, free = photos.filter(p => !p.solo), a = free.length ? free : photos; let k = 0; for (const s of SCENES) out[s.id] = Array.from({ length: s.slots }, (_, i) => { const auto = s.id === 'title' ? a[0] : s.id === 'finale' ? a.at(-1) : a[k++ % a.length]; return pins[s.id]?.[i] ?? auto; }); return out;
}
let lists = {};
function relayout(force = []) { // 사진이 바뀐 장면만 찾아 다시 만든다
  const old = lists; lists = layout(); const ids = SCENES.map(s => s.id).filter(id => force.includes(id) || !old[id] || lists[id].some((p, i) => p !== old[id][i])); if (ids.includes('title')) ids.push('camera'); touch(ids);
}
async function read(files) {
  const ok = [], bad = []; for (const [i, f] of files.entries()) { note(`사진을 읽고 있어요 ${i + 1}/${files.length}`); try { ok.push(await toPhoto(f)); } catch { bad.push(f.name); } }
  note(bad.length ? `열지 못한 사진 ${bad.length}장: ${bad.slice(0, 3).join(', ')}. JPG로 바꿔서 다시 넣어 주세요.` : '', bad.length > 0); return ok;
}
const images = l => [...l].filter(f => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|avif)$/i.test(f.name));
async function addMany(l) { // 예시 사진만 걷어 내고 직접 넣은 사진은 남긴다
  const files = images(l); if (!files.length || busy) return; pause(); const kept = photos.filter(p => p.mine), room = MAX - kept.length, got = room ? await read(files.slice(0, room)) : [];
  if (got.length) { photos = [...kept, ...got.map(p => Object.assign(p, { mine: true }))]; for (const id in pins) for (const i in pins[id]) if (!pins[id][i].mine) delete pins[id][i]; slot = -1; tipOn = false; relayout(); panel(); }
  if (files.length > room) note(`사진은 ${MAX}장까지 넣을 수 있어요.`, true); else if (got.length && !$('note').classList.contains('bad')) note(`사진 ${got.length}장을 장면마다 나눠 넣었어요.`);
}
async function addOne(l, i, id = cur) { const f = images(l)[0]; if (!f || busy) return; const [p] = await read([f]); if (!p) return; photos.push(Object.assign(p, { mine: true, solo: true })); choose(p, i, id); }
function choose(p, i = slot, id = cur) { (pins[id] ??= {})[i] = p; if (id === cur) slot = i; relayout(); panel(); }
function trade(a, b) { const l = lists[cur]; Object.assign(pins[cur] ??= {}, { [a]: l[b], [b]: l[a] }); if (slot >= 0) slot = b; relayout(); panel(); note(`사진 ${a + 1}과 ${b + 1}의 자리를 바꿨어요.`); }
// 끌어다 놓은 파일: 음악이면 음악으로, 사진이면 놓은 자리에
const songs = l => [...l].filter(f => f.type.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|aac|flac)$/i.test(f.name));
function take(l, i = -1) { if (busy) return; if (intro) return enter(() => take(l, i)); const m = songs(l)[0]; if (m) useSong(m); if (images(l).length) i < 0 ? addMany(l) : addOne(l, i); else if (!m) note('사진이나 음악 파일을 넣어 주세요.', true); }
$('add').onclick = () => $('files').click(); $('files').onchange = e => { const l = [...e.target.files]; e.target.value = ''; addMany(l); };
$('swap').onclick = () => $('one').click(); $('one').onchange = e => { const l = [...e.target.files]; e.target.value = ''; addOne(l, slot); };
$('del').onclick = () => { const p = lists[cur][slot]; if (photos.length < 2) return note('사진이 한 장은 있어야 해요.', true); photos = photos.filter(x => x !== p); for (const id in pins) for (const i in pins[id]) if (pins[id][i] === p) delete pins[id][i]; relayout(); panel(); };
$('focus').onpointerdown = e => { const r = $('focus').querySelector('img').getBoundingClientRect(), p = lists[cur][slot]; p.fx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); p.fy = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)); relayout(SCENES.map(s => s.id).filter(id => lists[id].includes(p))); panel(); };
addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
addEventListener('drop', e => { if (e.dataTransfer?.files.length) { e.preventDefault(); take(e.dataTransfer.files); } });

// ---------- 편집 칸 ----------
function panel() {
  const s = scene(cur), off = film?.off.has(cur); $('scene').textContent = s.label; $('skip').textContent = off ? '다시 넣기' : '이 장면 빼기'; $('skip').disabled = busy || (!off && film?.active.length === 1);
  $('slots').replaceChildren(...(lists[cur] ?? []).map((p, i) => {
    const b = el('button', { type: 'button', disabled: busy }); b.style.backgroundImage = `url(${p.thumb})`; b.style.backgroundPosition = `${p.fx * 100}% ${p.fy * 100}%`; b.setAttribute('aria-label', `${s.label} 사진 ${i + 1}`); b.setAttribute('aria-pressed', i === slot);
    b.onclick = () => slot === i ? close() : select({ slot: i }); b.ondragover = () => b.classList.add('over'); b.ondragleave = () => b.classList.remove('over'); b.ondrop = e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); take(e.dataTransfer.files, i); }; return el('li', {}, b);
  }));
  const p = lists[cur]?.[slot]; $('edit').hidden = !p;
  if (p) {
    const im = $('focus').querySelector('img'), d = $('focus').querySelector('b'); if (im.src !== p.thumb) im.src = p.thumb; d.style.left = p.fx * 100 + '%'; d.style.top = p.fy * 100 + '%'; $('del').disabled = busy;
  }
  if ($('fields').dataset.for !== cur) { // 글을 쓰는 동안에는 입력 칸을 새로 만들지 않는다
    $('fields').dataset.for = cur; $('fields').replaceChildren(...FIELDS[cur].map(k => field(k, 'f_')));
  } for (const i of $('fields').querySelectorAll('input, textarea')) i.disabled = busy;
}
// 옆 칸(f_)과 화면 위 칸(t_)은 같은 글을 고친다
function field(k, pre) {
  const [t, max] = LABEL[k], i = el(k === 'message' ? 'textarea' : 'input', { id: pre + k, value: T[k] }); if (k === 'date') i.type = 'date'; if (max) i.maxLength = max; i.autocomplete = 'off';
  i.oninput = () => { T[k] = i.value; const o = $((pre === 'f_' ? 't_' : 'f_') + k); if (o) o.value = i.value; touch(usedBy(k)); };
  if (pre === 'f_') i.onfocus = () => { if (key !== k) select({ key: k }, false); }; else i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && k !== 'message') close(); };
  return el('label', {}, el('span', { textContent: t }), i);
}
function reel() {
  if (!$('reel').children.length) $('reel').append(...SCENES.map(s => { const b = el('button', { type: 'button', onclick: () => pick(s.id) }, el('canvas', { width: 320, height: 180 }), s.label, el('small', { textContent: `사진 ${s.slots}${FIELDS[s.id].length ? ` · 글 ${FIELDS[s.id].length}` : ''}` })); b.dataset.id = s.id; return el('li', {}, b); }));
  for (const b of $('reel').querySelectorAll('button')) { b.setAttribute('aria-pressed', b.dataset.id === cur); b.classList.toggle('off', !!film?.off.has(b.dataset.id)); b.disabled = busy; }
}
function thumbs(ids) { for (const id of ids) { film.still(id, { w: 320, h: 180, sub: 1, taps: 16 }); $('reel').querySelector(`[data-id=${id}] canvas`).getContext('2d').drawImage(film.canvas, 0, 0, 320, 180); } lastFrame = -1; }
function pick(id) { if (busy) return; halt(); cur = id; slot = -1; key = ''; tipOn = false; const s = film.active.find(x => x.id === id), t = scene(id).hold; at = { id, t }; if (s) pos = s.at + t; panel(); reel(); show(pos); }
$('skip').onclick = () => { film.off.has(cur) ? film.off.delete(cur) : film.off.add(cur); dirty = true; halt(); stale(); pos = Math.min(pos, film.duration - .1); pick(cur); };

// 바뀐 장면만 다시 만든다. 보고 있는 장면을 먼저 바꾸고 나머지는 손이 멈춘 뒤에 한다
const todo = new Set(); let timer = 0;
function touch(ids) { if (!film?.ready || !ids.length) return; ids.forEach(i => todo.add(i)); dirty = true; clearTimeout(timer); timer = setTimeout(() => todo.has(cur) ? flush([cur]) : flush(), 60); }
async function flush(ids = [...todo]) {
  clearTimeout(timer); if (!ids.length) return; ids.forEach(i => todo.delete(i)); film.deck.data = data(); await film.rebuild(ids); thumbs(ids); if (!playing && !live) show(pos);
  if (todo.size) { clearTimeout(timer); timer = setTimeout(flush, 350); } else document.documentElement.dataset.built = (+document.documentElement.dataset.built || 0) + 1;
}
function data() { const v = k => T[k].trim(), [y, m, d] = (v('date') || today).split('-'); return { name: v('name'), school: v('school'), from: v('from'), message: v('message') || '졸업을 진심으로 축하해!', big: v('big'), end: v('end'), year: y, date: `'${y.slice(-2)} ${m} ${d}`, caps: [0, 1, 2, 3].map(i => v('cap' + i)), lineCaps: [0, 1, 2, 3].map(i => v('line' + i)) }; }

// ---------- 화면에서 바로 바꾸기 ----------
const pct = v => Math.min(1, Math.max(0, v)), here = () => { if (at) return at; const { s, t } = film.locate(pos); return { id: s.id, t }; };
const svg = (t, a = {}, ...c) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); e.append(...c); return e; };
const ICON = { photo: 'M4 6h16v12H4zM4 15l5-4 4 3 3-2 4 3', text: 'M5 19l1-4L16 5l3 3L9 18z' };
const box = pts => { const x = pts.map(p => p[0]), y = pts.map(p => p[1]), a = Math.min(...x), b = Math.max(...x), c = Math.min(...y), d = Math.max(...y), o = { x0: pct(a), x1: pct(b), y0: pct(c), y1: pct(d) }; o.area = (o.x1 - o.x0) * (o.y1 - o.y0); o.seen = o.area / Math.max(1e-6, (b - a) * (d - c)); return o; };
const picked = q => key ? q.key === key : !q.key && q.slot === slot;
let moved = false, tipFor = '', spot = null;
function marks() { // 멈춘 화면 위에 바꿀 수 있는 자리를 그린다
  const g = $('spots'), on = !!film?.ready && !playing && !live && !busy && !intro; spot = null; if (!on) { g.replaceChildren(); $('tip').hidden = true; return; }
  const l = here(), k = 1600 / ($('stage').clientWidth || 1600), had = g.contains(document.activeElement) && document.activeElement.dataset.name;
  g.replaceChildren(...film.spots(l.id, l.t).map(q => ({ ...q, b: box(q.pts) })).filter(q => q.b.seen > .12 && q.b.area > .0012).sort((a, b) => !!a.key - !!b.key).map(q => { // 글자 자리는 사진에 덮이지 않게 맨 위에 둔다
    const name = q.key ? LABEL[q.key][0] : `사진 ${q.slot + 1}`, sel = picked(q), { x0, x1, y0, y1 } = q.b, r = 15 * k, cx = q.key ? Math.min(x1 * 1600, 1600 - r) : (x0 + x1) * 800, cy = q.key ? Math.max(y0 * 900, r) : (y0 + y1) * 450; if (sel) spot = q.b;
    const e = svg('g', { role: 'button', tabindex: 0, class: (q.key ? 'text' : 'photo') + (sel ? ' on' : ''), 'aria-label': name + ' 바꾸기' }, svg('title'), svg('polygon', { points: q.pts.map(p => `${p[0] * 1600},${p[1] * 900}`).join(' ') }), svg('g', { class: 'badge', transform: `translate(${cx} ${cy}) scale(${k})` }, svg('circle', { r: 15 }), svg('path', { d: ICON[q.key ? 'text' : 'photo'], transform: 'translate(-9 -9) scale(.75)' })));
    e.firstChild.textContent = name + ' 바꾸기'; e.dataset.name = q.key || q.slot; if (q.key) e.dataset.key = q.key; else e.dataset.slot = q.slot;
    e.onclick = ev => { ev.stopPropagation(); if (!moved) select(q.key ? { key: q.key } : { slot: q.slot }); }; e.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); e.onclick(ev); } };
    if (!q.key) e.onpointerdown = ev => grab(ev, q.slot);
    e.ondragover = () => e.classList.add('over'); e.ondragleave = () => e.classList.remove('over'); if (q.slot >= 0) e.ondrop = ev => { if (!ev.dataTransfer.files.length) return; ev.preventDefault(); ev.stopPropagation(); take(ev.dataTransfer.files, q.slot); };
    return e;
  })); if (had) g.querySelector(`[data-name="${had}"]`)?.focus(); tip();
}
// 사진을 끌어 다른 사진 위에 놓으면 자리를 맞바꾼다
function grab(e, a) {
  if (e.button || e.pointerType === 'touch') return; const x = e.clientX, y = e.clientY, gh = $('ghost'); let on = false, to = null;
  const mv = e => { if (!on) { if (Math.hypot(e.clientX - x, e.clientY - y) < 8) return; on = true; gh.style.backgroundImage = `url(${lists[cur][a].thumb})`; gh.hidden = false; } gh.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; const n = document.elementFromPoint(e.clientX, e.clientY)?.closest('#spots [data-slot]'); to?.classList.remove('over'); to = n && +n.dataset.slot !== a ? n : null; to?.classList.add('over'); };
  const up = e => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); gh.hidden = true; if (!on) return; moved = true; setTimeout(() => { moved = false; }); if (to && e.type === 'pointerup') trade(a, +to.dataset.slot); };
  e.preventDefault(); addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
// 고른 자리가 지금 안 보이면 가장 잘 보이는 순간으로 옮긴다
function aim() { const l = here(); if (l.id === cur && film.spots(cur, l.t).some(q => picked(q) && box(q.pts).seen > .6)) return; const t = film.best(cur, { slot, key }), s = film.active.find(x => x.id === cur); at = { id: cur, t }; if (s) pos = s.at + t; }
function select({ slot: s = -1, key: k = '' }, open = true) { if (busy || !film?.ready) return; halt(); slot = s; key = k; tipOn = open; aim(); panel(); show(pos); if (open && k) { const i = $('t_' + k); i.focus({ preventScroll: true }); if (k !== 'date') i.select(); } }
function close() { const n = key || slot; slot = -1; key = ''; tipOn = false; panel(); marks(); $('spots').querySelector(`[data-name="${n}"]`)?.focus({ preventScroll: true }); }
function tip() {
  const t = $('tip'), id = tipOn && (key || slot >= 0) ? `${cur}/${key || slot}` : ''; t.hidden = !id; if (!id) { tipFor = ''; $('tipText').replaceChildren(); return; }
  if (id !== tipFor) { tipFor = id; $('tipName').textContent = key ? '글 바꾸기' : `사진 ${slot + 1} 바꾸기`; $('tipPhoto').hidden = !!key; $('tipText').replaceChildren(...(key ? [field(key, 't_')] : [])); }
  if (!key) { const p = lists[cur][slot], x = $('pool').scrollLeft; $('pool').replaceChildren(...photos.map((o, i) => { const b = el('button', { type: 'button', onclick: () => choose(o) }); b.style.backgroundImage = `url(${o.thumb})`; b.setAttribute('aria-label', `넣어 둔 사진 ${i + 1}`); b.setAttribute('aria-pressed', o === p); return el('li', {}, b); })); $('pool').scrollLeft = x; }
  const W = $('stage').clientWidth, H = $('stage').clientHeight, w = t.offsetWidth, h = t.offsetHeight, s = spot ?? { x0: .5, x1: .5, y0: .9, y1: .9 }, L = s.x0 * W, Rt = s.x1 * W, U = s.y0 * H, D = s.y1 * H, fx = Math.max(8, Math.min(W - w - 8, (L + Rt - w) / 2)), fy = Math.max(8, Math.min(H - h - 8, (U + D - h) / 2));
  const [x, y] = D + 12 + h < H ? [fx, D + 12] : U - 12 - h > 0 ? [fx, U - 12 - h] : Rt + 12 + w < W ? [Rt + 12, fy] : L - 12 - w > 0 ? [L - 12 - w, fy] : [fx, Math.max(H - h - 8, Math.min(H + 8, innerHeight - $('stage').getBoundingClientRect().top - h - 8))]; t.style.left = x + 'px'; t.style.top = y + 'px';
}
$('tipClose').onclick = close; new ResizeObserver(() => marks()).observe($('stage'));

// ---------- 음악 ----------
const tracks = {}, done = new Set(); let mixed = null, ver = 0, later = 0; const track = synth => tracks[synth] ??= renderAudio({ synth }).then(b => { done.add(synth); return b; }), stale = () => { mixed = null; ver++; };
async function sound() { while (!mixed) { const v = ver, src = await track(!music); if (v === ver) mixed = mixdown(src, film.active, music); } return mixed; }
async function setMusic(src, name, o = {}) { const buffer = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await (await fetch(src)).arrayBuffer()); music = { name, src, buffer, start: o.start ?? 0, vol: o.vol ?? .8, sfx: o.sfx ?? .7, wave: peaks(buffer, 400) }; stale(); jam(); }
async function useSong(f) {
  if (busy) return; pause(); note('음악을 읽고 있어요');
  try { await setMusic(await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); }), f.name); dirty = true; note('음악을 바꿨어요. 재생해서 들어 보세요.'); $('sound').scrollIntoView({ block: 'nearest' }); sound().catch(e => console.error(e)); } catch { note('이 음악 파일은 열 수 없어요. MP3나 M4A 파일로 넣어 주세요.', true); }
}
function jam() { // 음악 칸
  $('song').textContent = music ? '다른 음악 넣기' : '내 음악 넣기'; $('sound').hidden = !music; if (!music) return; $('songName').textContent = music.name; const D = music.buffer.duration, end = music.start + film.duration, c = $('wave'), g = c.getContext('2d'), n = music.wave.length;
  $('from').max = D; $('from').value = music.start; $('vol').value = music.vol * 100; $('sfx').value = music.sfx * 100; $('fromText').textContent = `${mmss(music.start)}부터` + (end > D + .5 ? ', 곡이 짧아서 이어서 반복돼요' : ` ${mmss(end)}까지`);
  g.clearRect(0, 0, c.width, c.height); music.wave.forEach((v, i) => { const t = (i + .5) / n * D, h = Math.max(4, v * c.height * .94); g.fillStyle = t >= music.start && t <= end ? '#f3a63b' : '#5a4735'; g.fillRect(i * c.width / n, (c.height - h) / 2, c.width / n - 1, h); });
}
function remix() { stale(); dirty = true; jam(); clearTimeout(later); later = setTimeout(() => { if (playing) { halt(); play(); } }, 180); }
$('from').oninput = e => { music.start = Math.max(0, Math.min(+e.target.value, music.buffer.duration - 5)); remix(); };
for (const k of ['vol', 'sfx']) $(k).oninput = e => { music[k] = e.target.value / 100; remix(); };
$('song').onclick = () => $('music').click(); $('unsong').onclick = () => { pause(); music = null; stale(); dirty = true; jam(); note('기본 곡으로 바꿨어요.'); };
$('music').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) useSong(f); };

// ---------- 영상 재생 ----------
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let fine = 0;
function show(t) { // 재생 중에는 영상 그대로, 멈추면 전환 효과를 뺀 화면을 먼저 보여 주고 곧 저장 화질로 다시 그린다
  const D = film.duration; clearTimeout(fine);
  if (playing) { const f = Math.floor(t * FPS + 1e-4); if (f !== lastFrame) { film.render(f / FPS, q); lastFrame = f; } }
  else { const l = here(); film.still(l.id, q, l.t); lastFrame = -1; if (q.w === 1280 && q.sub > 1) fine = setTimeout(() => { if (!playing && !live && !busy) film.still(l.id, FINE, l.t); }, 160); }
  $('seek').max = D - .05; $('seek').value = t; $('clock').textContent = `${mmss(t)} / ${mmss(D)}`; if (playing && music) { const M = music.buffer.duration, h = Math.max(1, M - music.start - 1); $('head').style.left = (music.start + t % h) / M * 100 + '%'; } if (!playing) marks();
}
// 느린 기기에서는 미리보기 화질만 낮춘다
let slow = 0, prev = 0; function pace() { const now = performance.now(); slow = now - prev > 58 && now - prev < 1000 ? slow + 1 : Math.max(0, slow - .25); prev = now; if (slow > 12) { slow = 0; q = q.sub > 1 ? { ...q, sub: 1 } : q.w > 960 ? { ...q, w: 960, h: 540 } : q.taps > 16 ? { ...q, taps: 16 } : q.w > 640 ? { ...q, w: 640, h: 360 } : q; } }
let starting = false;
async function play() {
  if (busy || playing || starting || !film?.ready) return; starting = true;
  try {
    await flush(); actx ??= new AudioContext({ sampleRate: 48000 }); await actx.resume();
    if (!mixed) { const slowly = !done.has(!music); if (slowly) { lock(true); wait('음악을 연주하고 있어요', .5, true); await new Promise(r => setTimeout(r, 30)); } try { await sound(); } finally { if (slowly) { wait(null); lock(false); } } }
  } finally { starting = false; }
  if (at) { const s = film.active.find(x => x.id === at.id); if (s && pos > 0) pos = s.at; at = null; } // 장면을 고르고 재생하면 그 장면의 처음부터
  slot = -1; key = ''; tipOn = false; if (pos >= film.duration - .1) pos = 0; node = actx.createBufferSource(); node.buffer = mixed; node.connect(actx.destination); startAt = actx.currentTime + .06 - pos; node.start(actx.currentTime + .06, pos); playing = true; clearTimeout(fine); lastFrame = -1; face(); marks(); panel();
  const tick = () => { if (!playing) return; pos = Math.max(0, actx.currentTime - startAt - (actx.outputLatency || 0)); if (pos >= film.duration - .05) { pick(film.active[0].id); pos = 0; show(0); return; } show(pos); const id = film.locate(pos).s.id; if (id !== cur) { cur = id; panel(); reel(); } pace(); requestAnimationFrame(tick); }; tick();
}
const face = () => { $('big').classList.toggle('on', playing); $('big').textContent = playing ? '멈춤' : '재생'; $('stage').classList.toggle('playing', playing); };
function halt() { if (!playing) return; playing = false; try { node.stop(); } catch {} face(); }
function follow() { const id = here().id; if (id !== cur) { cur = id; slot = -1; key = ''; tipOn = false; panel(); reel(); } }
function pause() { if (!playing) return; halt(); at = null; follow(); show(pos); }
const toggle = () => live ? null : playing ? pause() : play(); $('big').onclick = toggle;
$('seek').oninput = e => { const was = playing; halt(); at = null; pos = +e.target.value; follow(); show(pos); if (was) e.target.onchange = () => { e.target.onchange = null; play(); }; };
$('full').onclick = async () => { $('full').blur(); await $('stage').requestFullscreen?.(); play(); };

// ---------- 발표: 장면을 슬라이드처럼 넘긴다 ----------
async function present() {
  if (busy || !film?.ready) return; pause(); await flush(); const i = Math.max(0, film.active.findIndex(s => s.id === cur)); live = { i, t0: performance.now() }; clearTimeout(fine); $('stage').classList.add('present'); marks(); try { await $('stage').requestFullscreen(); } catch {}
  const loop = () => { if (!live) return; film.slide(film.active[live.i].id, (performance.now() - live.t0) / 1000, { ...q, sub: 1 }); pace(); requestAnimationFrame(loop); }; loop();
}
function step(d) { const n = live.i + d; if (n < 0 || n >= film.active.length) return; live.i = n; live.t0 = performance.now(); document.documentElement.dataset.slide = n; }
function leave() { if (!live) return; cur = film.active[live.i].id; live = null; $('stage').classList.remove('present'); if (document.fullscreenElement) document.exitFullscreen(); pick(cur); }
$('show').onclick = present; $('stage').addEventListener('click', e => { if (live) step(e.clientX < innerWidth * .25 ? -1 : 1); else if (moved || busy) return; else if (tipOn) close(); else toggle(); });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) leave(); });
addEventListener('keydown', e => {
  if (intro) { if (e.code === 'Escape') enter(); return; }
  if (live) { const d = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, Space: 1, Enter: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, Backspace: -1 }[e.code]; if (d) { e.preventDefault(); step(d); } if (e.code === 'Escape') leave(); return; }
  if (e.code === 'Escape' && tipOn) return close();
  if (e.code === 'Space' && !e.target.closest?.('input, textarea, button, [role=button]')) { e.preventDefault(); toggle(); }
}, true);

// ---------- 저장 ----------
function lock(on) { busy = on; for (const id of ['add', 'song', 'unsong', 'show', 'mp4', 'ppt', 'html', 'seek', 'big', 'full', 'from', 'vol', 'sfx']) $(id).disabled = on; panel(); reel(); marks(); }
function download(blob, ext) { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); el('a', { href: url, download: `졸업필름${T.name.trim() ? '_' + T.name.trim().replace(/[\\/:*?"<>|]/g, '') : ''}.${ext}` }).click(); note(`다운로드 폴더에 저장했어요 (${(blob.size / 1e6).toFixed(1)}MB).`); }
async function saving(ext, make) {
  if (busy || !film?.ready) return; pause(); await flush(); lock(true); job = new AbortController(); $('stop').hidden = false; note('저장하는 동안 이 창을 열어 두세요.'); const t0 = performance.now();
  try { download(await make(job.signal, k => { const s = (performance.now() - t0) / k * (1 - k) / 1000; wait(`${Math.floor(k * 100)}%` + (k > .04 && k < 1 ? ` · 약 ${s > 60 ? Math.ceil(s / 60) + '분' : Math.ceil(s) + '초'} 남음` : ''), k, true); }), ext); }
  catch (e) { if (job.signal.aborted) note('저장을 취소했어요.'); else { console.error(e); note(/[가-힣]/.test(e.message) ? e.message : '저장하다가 멈췄어요. 다른 탭을 닫고 다시 해 주세요.', true); } }
  job = null; $('stop').hidden = true; wait(null); lock(false); show(pos);
}
$('mp4').onclick = () => saving('mp4', async (signal, onProgress) => { wait('음악을 연주하고 있어요', 0, true); const a = await sound(); return (await exportMp4(film, a, { signal, onProgress })).blob; });
$('ppt').onclick = () => saving('pptx', (signal, onProgress) => exportPptx(film, { signal, onProgress, title: `${T.name} 졸업 필름` }));
$('html').onclick = () => saving('html', async () => { // 지금 내용이 담긴 HTML 한 파일
  const idx = p => photos.indexOf(p), out = { text: T, off: [...film.off], music: music && (({ name, src, start, vol, sfx }) => ({ name, src, start, vol, sfx }))(music), pins: Object.fromEntries(Object.entries(pins).map(([k, o]) => [k, Object.fromEntries(Object.entries(o).map(([i, p]) => [i, idx(p)]))])), photos: photos.map(p => ({ ...(p.code ? { code: p.code } : { src: p.canvas.toDataURL('image/jpeg', .9) }), fx: p.fx, fy: p.fy, mine: p.mine, solo: p.solo })) };
  const a = SRC.indexOf(OPEN) + OPEN.length, b = SRC.indexOf('</' + 'script>', a), blob = new Blob([SRC.slice(0, a), JSON.stringify(out).replaceAll('<', '\\u003c'), SRC.slice(b)], { type: 'text/html' }); dirty = false; return blob;
});
$('stop').onclick = () => job?.abort();
addEventListener('beforeunload', e => { if (dirty || job) e.preventDefault(); });
$('view').addEventListener('webglcontextlost', e => { e.preventDefault(); pause(); job?.abort(); note('그래픽 메모리가 부족해 화면이 꺼졌어요. 새로고침해 주세요.', true); });

// ---------- 시작 ----------
(async () => {
  lock(true);
  try {
    for (const [i, p] of deck.photos.entries()) { wait('필름을 꺼내고 있어요', i / deck.photos.length * .4); const own = !DEMO.includes(p.code); photos.push(Object.assign(await toPhoto(own ? await (await fetch(p.src)).blob() : paint(p.code), p.fx, p.fy), { code: own ? undefined : p.code, mine: own && (p.mine ?? true), solo: !!p.solo })); await new Promise(f => setTimeout(f)); }
    for (const [k, o] of Object.entries(deck.pins ?? {})) pins[k] = Object.fromEntries(Object.entries(o).map(([i, n]) => [i, photos[n]]));
    lists = layout(); film = new Film($('view')); (deck.off ?? []).forEach(x => film.off.add(x)); reel(); await film.load({ data: data(), list: id => lists[id] }, k => wait('필름을 현상하고 있어요', .4 + k * .6));
    thumbs(SCENES.map(s => s.id)); if (deck.music) await setMusic(deck.music.src, deck.music.name, deck.music); else jam(); wait(null); lock(false); cur = film.active.find(s => s.id === 'title')?.id ?? film.active[0].id; panel(); reel(); overture(); note('화면에서 사진이나 글자를 누르면 바로 바꿀 수 있어요. 사진과 음악 파일은 끌어다 놓아도 돼요.'); document.documentElement.dataset.ready = 1;
    sound().catch(e => console.error(e)); // 음악은 화면을 보는 동안 만들어 둔다
  } catch (e) { console.error(e); wait(null); intro = false; $('stage').classList.remove('hero'); $('intro').hidden = true; BEHIND.forEach(e => { e.inert = false; }); note('이 브라우저에서는 3D 화면을 켤 수 없어요. 최신 크롬에서 열어 주세요.', true); }
})();
