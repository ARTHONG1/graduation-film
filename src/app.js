import { Film } from './film.js';
import { renderAudio, mixdown, peaks } from './audio.js';
import { exportMp4, SaveError } from './export.js';
import { exportPptx } from './pptx.js';
import { FPS, SCENES } from './util.js';
import { DEMO, paint, forgetDemo } from './demo.js';
import * as store from './store.js';
import { script, inked, F } from './glyph.js';

const SRC = '<!doctype html>\n' + document.documentElement.outerHTML; // 내용만 갈아 끼워 다시 저장하려고 처음 모습을 보관한다
const $ = id => document.getElementById(id), MAX = 60, SIDE = 2048, OPEN = '<script id="deck" type="application/json">';
const deck = JSON.parse($('deck').textContent), day = new Date(), today = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;

const T = { name: '김하늘', school: '한빛고등학교', date: today, from: '너의 친구들', message: '함께 웃던 교실도\n늘 걷던 복도도\n이제는 추억이 되겠지.\n어디에 있든 너답게 빛나길.\n졸업 진심으로 축하해!', big: '졸업', end: '졸업을 축하해', cap0: '우리의 봄', cap1: '평생 친구', cap2: '고마워', cap3: '김하늘', line0: '안녕, 우리의 교실', line1: '수고했어', line2: '또 만나자', line3: '사랑해', ...deck.text };
const LABEL = { name: ['졸업하는 사람', 20], school: ['학교', 24], date: ['졸업식 날짜'], from: ['보내는 사람', 20], message: ['편지', 400], big: ['큰 제목', 8], end: ['마지막 인사', 16] };
for (let i = 0; i < 4; i++) { LABEL['cap' + i] = LABEL['line' + i] = [`폴라로이드 ${i + 1}에 쓸 말`, 14]; }
const FIELDS = { camera: ['date'], title: ['big', 'name', 'school', 'date'], strip: [], darkroom: [], cuts: ['date'], table: ['cap0', 'cap1', 'cap2', 'cap3', 'date'], line: ['line0', 'line1', 'line2', 'line3'], letter: ['name', 'message', 'from', 'date'], finale: ['end', 'name', 'school', 'date'] };
const usedBy = k => Object.keys(FIELDS).filter(id => FIELDS[id].includes(k));

let photos = [], pins = {}, music = null, film = null, busy = false, job = null, url = null;
let rev = 0, saved = 0; const changed = () => { rev++; soon(); }; // 고칠 때마다 rev가 오르고, HTML로 저장된 것이 확인되면 saved가 따라간다
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10), rest = (ms = 0) => new Promise(f => setTimeout(f, ms));
let cur = 'title', slot = -1, key = '', at = null, tipOn = false, playing = false, pos = 0, actx = null, node = null, startAt = 0, lastFrame = -1, live = null;
const px = (w, h) => TALL ? { w: h, h: w } : { w, h }, BASE = px(1280, 720), SMALL = px(320, 180), VIEW = px(1600, 900); // 화면 크기. 세로판은 가로세로를 바꾼다
let q = { ...BASE, sub: 2, taps: 28 }; const FINE = { ...px(1920, 1080), sub: 6, taps: 32 }; // 재생할 때와 멈췄을 때의 화질

const note = (s, bad = false) => { $('note').textContent = s; $('note').classList.toggle('bad', bad); };
const wait = (s, k = 0, clear = false) => { $('wait').hidden = s === null; $('wait').classList.toggle('clear', clear); if (s !== null) { $('waitText').textContent = s; $('wait').querySelector('i').style.transform = `scaleX(${k})`; if (intro) signTo = k * .9; } };
const scene = id => SCENES.find(s => s.id === id), el = (t, o = {}, ...c) => { const e = Object.assign(document.createElement(t), o); e.append(...c); return e; };

// ---------- 첫 화면 ----------
// 준비하는 동안 제목이 손글씨로 써지고, 다 되면 그 뒤에서 필름이 돌아간다
let intro = true, signTo = 0, signed = 0; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, peek = [0, 0], aimAt = [0, 0], BEHIND = [document.querySelector('header'), document.querySelector('.bar'), $('reel'), $('note'), $('sound'), $('panel')];
{
  const brand = () => { const lg = inked($('logo').getContext('2d')), lw = script(lg, '졸업 필름', 92).width; $('logo').width = Math.ceil(lw + 16); $('logo').height = 104; lg.fillStyle = '#f6ead6'; lg.font = F.pen(92); lg.fillText('졸업 필름', 8, 82); }; brand(); $('logo').addEventListener('contextrestored', brand);
  const g = inked($('sign').getContext('2d')), z = 1480 / script(g, '졸업 필름', 100).width * 100, word = script(g, '졸업 필름', z); $('sign').height = Math.ceil(z * 1.16); g.fillStyle = '#fff3dc';
  const ink = () => { const to = calm ? signTo : signed + Math.min(.02, (signTo - signed) * .14 + .0004); if (to > signed) { word.draw(g, 20, z * .9, signed * word.total, Math.min(1.001, to) * word.total); signed = to; } if (signed < 1 && intro) requestAnimationFrame(ink); }; ink();
  $('sign').addEventListener('contextrestored', () => { g.fillStyle = '#fff3dc'; word.draw(g, 20, z * .9, 0, signed * word.total); });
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
$('other').hidden = !!deck.id || !location.protocol.startsWith('http'); // 저장한 HTML은 그 안의 영상만 연다
$('intro').onclick = e => e.stopPropagation(); $('make').onclick = () => enter(); $('watch').onclick = () => enter(() => { at = null; pos = 0; $('full').onclick(); }, false);
if (deck.text) { $('lead').textContent = [T.school, T.name].map(s => s.trim()).filter(Boolean).join(' ') || '졸업을 축하해요'; $('watch').textContent = '영상 보기'; $('make').textContent = '고치기'; $('watch').classList.add('main'); $('make').classList.remove('main'); $('watch').after($('make')); }

// ---------- 사진 ----------
let losses = 0; // 그래픽 장치가 멈춘 횟수. 그때마다 그려 둔 그림이 모두 지워진다
const blank = c => { const g = c.getContext('2d'); if (g.isContextLost?.()) return true; const p = el('canvas', { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true }); p.drawImage(c, 0, 0, 1, 1); return p.getImageData(0, 0, 1, 1).data[3] < 250; };
async function sheet(src) { // 휴대폰 사진의 회전 정보를 반영하고 알맞은 크기로 줄인다
  const im = await createImageBitmap(src, { imageOrientation: 'from-image' }), k = Math.min(1, SIDE / Math.max(im.width, im.height));
  const c = el('canvas', { width: Math.max(1, Math.round(im.width * k)), height: Math.max(1, Math.round(im.height * k)) }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); im.close(); return c;
}
// 줄인 사진의 JPEG 원본(bytes)을 메모리에 함께 둔다. 화면용 그림이 지워져도 여기서 되살리고, HTML에도 이것을 넣는다
async function toPhoto(src, { fx, fy, bytes, key = uid() } = {}) {
  for (let n = 0; ; n++) {
    const c = await sheet(src), raw = bytes ?? new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .9))).arrayBuffer());
    if (!blank(c)) { const p = Object.assign(framed(c, fx, fy), { bytes: raw, key }); p.thumb; return p; } if (n > 3) throw new Error('blank photo'); await rest(400);
  }
}
function framed(first, fx = .5, fy = .42) { // 편집 칸에 쓸 작은 그림을 붙인다
  let t, u; const p = { aspect: first.width / first.height, fx, fy, get thumb() { return u ??= t.toDataURL('image/jpeg', .85); }, // 처음 보일 때 한 번만 만든다
    put(c) { const s = Math.min(1, 480 / Math.max(c.width, c.height)); t = el('canvas', { width: Math.max(1, c.width * s), height: Math.max(1, c.height * s) }); const g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, t.width, t.height); u = undefined; delete p.tex; p.canvas = c; p.loss = losses; } }; p.put(first); return p;
}
async function redraw(p) { const c = p.code ? paint(p.code) : await sheet(new Blob([p.bytes])); if (blank(c)) throw new Error('blank photo'); p.put(c); if (!p.code) p.thumb; }
// 첫 사진은 타이틀, 마지막 사진은 끝 장면에. 나머지는 순서대로 채우고 직접 고른 칸은 그대로 둔다. 한 칸에만 넣은 사진(solo)은 다른 칸으로 번지지 않는다
function layout() {
  const out = {}, free = photos.filter(p => !p.solo), a = free.length ? free : photos; let k = 0; for (const s of SCENES) out[s.id] = Array.from({ length: s.slots }, (_, i) => { const auto = s.id === 'title' ? a[0] : s.id === 'finale' ? a.at(-1) : a[k++ % a.length]; return pins[s.id]?.[i] ?? auto; }); return out;
}
let lists = {};
function relayout(force = []) { // 사진이 바뀐 장면만 찾아 다시 만든다
  const old = lists; lists = layout(); const ids = SCENES.map(s => s.id).filter(id => force.includes(id) || !old[id] || lists[id].some((p, i) => p !== old[id][i])); if (ids.includes('title')) ids.push('camera'); changed(); touch(ids);
}
async function read(files) {
  const ok = [], bad = []; for (const [i, f] of files.entries()) { note(`사진을 읽고 있어요 ${i + 1}/${files.length}`); try { ok.push(await toPhoto(f)); } catch { bad.push(f.name); } }
  for (const p of ok) if (p.loss !== losses) await redraw(p);
  note(bad.length ? `열지 못한 사진 ${bad.length}장: ${bad.slice(0, 3).join(', ')}. JPG로 바꿔서 다시 넣어 주세요.` : '', bad.length > 0); return ok;
}
const images = l => [...l].filter(f => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|avif)$/i.test(f.name));
async function addMany(l, dir = false) { // 예시 사진만 걷어 내고 직접 넣은 사진은 남긴다
  const files = images(l); if (!files.length || busy) return; pause(); const kept = photos.filter(p => p.mine), room = MAX - kept.length, got = room ? await read(files.slice(0, room)) : [];
  if (got.length) { photos = [...kept, ...got.map(p => Object.assign(p, { mine: true }))]; for (const id in pins) for (const i in pins[id]) if (!pins[id][i].mine) delete pins[id][i]; slot = -1; tipOn = false; relayout(); panel(); }
  if (files.length > room) note(dir && got.length ? `폴더의 사진 ${files.length}장 중 이름순으로 앞의 ${got.length}장을 넣었어요. 사진은 모두 ${MAX}장까지 넣을 수 있어요.` : `사진은 ${MAX}장까지 넣을 수 있어요.`, true); else if (got.length && !$('note').classList.contains('bad')) note(`사진 ${got.length}장을 장면마다 나눠 넣었어요.`);
}
async function addOne(l, i, id = cur) { const f = images(l)[0]; if (!f || busy) return; const [p] = await read([f]); if (!p) return; photos.push(Object.assign(p, { mine: true, solo: true })); choose(p, i, id); }
function choose(p, i = slot, id = cur) { (pins[id] ??= {})[i] = p; if (id === cur) slot = i; relayout(); panel(); }
function trade(a, b) { const l = lists[cur]; Object.assign(pins[cur] ??= {}, { [a]: l[b], [b]: l[a] }); if (slot >= 0) slot = b; relayout(); panel(); note(`사진 ${a + 1}과 ${b + 1}의 자리를 바꿨어요.`); }
// 끌어다 놓은 파일: 음악이면 음악으로, 사진이면 놓은 자리에
const songs = l => [...l].filter(f => f.type.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|aac|flac)$/i.test(f.name));
// 폴더: 하위 폴더까지 찾아 이름순(1, 2, 10)으로 놓는다. 점으로 시작하는 숨은 파일은 뺀다
const byName = new Intl.Collator('ko', { numeric: true }).compare, inOrder = l => images(l.filter(([p]) => !p.split('/').some(s => s.startsWith('.'))).sort((a, b) => byName(a[0], b[0])).map(a => a[1]));
function addFolder(l) { if (busy) return; if (intro) return enter(() => addFolder(l)); const fs = inOrder(l); fs.length ? addMany(fs, true) : note('이 폴더에서 사진을 찾지 못했어요. 사진이 든 폴더인지 확인해 주세요.', true); }
async function walk(e, path = '') {
  const at = path + e.name; if (e.isFile) return [[at, await new Promise((r, x) => e.file(r, x))]];
  const rd = e.createReader(), all = []; for (;;) { const part = await new Promise((r, x) => rd.readEntries(r, x)); if (!part.length) break; all.push(...part); } // 한 번에 100개까지만 준다
  const out = []; for (const k of all) out.push(...await walk(k, at + '/')); return out;
}
// 내려받은 HTML을 바로 열면(file://) 크롬이 위 방식을 막는다. 그때는 파일 핸들로 읽는다
async function walkHandle(h, path = '') { const at = path + h.name; if (h.kind === 'file') return [[at, await h.getFile()]]; const out = []; for await (const k of h.values()) out.push(...await walkHandle(k, at + '/')); return out; }
// 놓은 것에 폴더가 있으면 그 안의 사진을 모두 넣고, 파일만 있으면 놓은 자리에 넣는다
function land(d, i = -1) {
  const es = [...d.items].map(t => t.webkitGetAsEntry?.()).filter(Boolean); if (!es.some(e => e.isDirectory)) return take(d.files, i); if (busy) return;
  const m = songs(d.files)[0], hs = location.protocol === 'file:' && DataTransferItem.prototype.getAsFileSystemHandle ? [...d.items].filter(t => t.kind === 'file').map(t => t.getAsFileSystemHandle()) : null; note('폴더를 살펴보고 있어요.'); // 핸들은 놓은 그 순간에만 받을 수 있다
  Promise.all(hs ? hs.map(async h => walkHandle(await h)) : es.map(e => walk(e))).then(l => { if (m) useSong(m); addFolder(l.flat()); }).catch(e => { console.warn(e); note('끌어다 놓은 폴더를 열지 못했어요. 위의 ‘사진 폴더 넣기’로 골라 주세요.', true); });
}
function take(l, i = -1) { if (busy) return; if (intro) return enter(() => take(l, i)); const m = songs(l)[0]; if (m) useSong(m); if (images(l).length) i < 0 ? addMany(l) : addOne(l, i); else if (!m) note('사진이나 음악 파일을 넣어 주세요.', true); }
$('add').onclick = () => $('files').click(); $('files').onchange = e => { const l = [...e.target.files]; e.target.value = ''; addMany(l); };
$('folder').hidden = !('webkitdirectory' in $('dir')); $('folder').onclick = () => $('dir').click(); $('dir').onchange = e => { const l = [...e.target.files]; e.target.value = ''; addFolder(l.map(f => [f.webkitRelativePath || f.name, f])); };
$('swap').onclick = () => $('one').click(); $('one').onchange = e => { const l = [...e.target.files]; e.target.value = ''; addOne(l, slot); };
$('del').onclick = () => { const p = lists[cur][slot]; if (photos.length < 2) return note('사진이 한 장은 있어야 해요.', true); photos = photos.filter(x => x !== p); for (const id in pins) for (const i in pins[id]) if (pins[id][i] === p) delete pins[id][i]; relayout(); panel(); };
$('focus').onpointerdown = e => { const r = $('focus').querySelector('img').getBoundingClientRect(), p = lists[cur][slot]; p.fx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); p.fy = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)); relayout(SCENES.map(s => s.id).filter(id => lists[id].includes(p))); panel(); };
addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
addEventListener('drop', e => { if (e.dataTransfer?.files.length) { e.preventDefault(); land(e.dataTransfer); } });

// ---------- 편집 칸 ----------
function panel() {
  const s = scene(cur), off = film?.off.has(cur); $('scene').textContent = s.label; $('skip').textContent = off ? '다시 넣기' : '이 장면 빼기'; $('skip').disabled = busy || (!off && film?.active.length === 1);
  $('slots').replaceChildren(...(lists[cur] ?? []).map((p, i) => {
    const b = el('button', { type: 'button', disabled: busy }); b.style.backgroundImage = `url(${p.thumb})`; b.style.backgroundPosition = `${p.fx * 100}% ${p.fy * 100}%`; b.setAttribute('aria-label', `${s.label} 사진 ${i + 1}`); b.setAttribute('aria-pressed', i === slot);
    b.onclick = () => slot === i ? close() : select({ slot: i }); b.ondragover = () => b.classList.add('over'); b.ondragleave = () => b.classList.remove('over'); b.ondrop = e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); land(e.dataTransfer, i); }; return el('li', {}, b);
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
  i.oninput = () => { T[k] = i.value; const o = $((pre === 'f_' ? 't_' : 'f_') + k); if (o) o.value = i.value; changed(); touch(usedBy(k)); };
  if (pre === 'f_') i.onfocus = () => { if (key !== k) select({ key: k }, false); }; else i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && k !== 'message') close(); };
  return el('label', {}, el('span', { textContent: t }), i);
}
function reel() {
  if (!$('reel').children.length) $('reel').append(...SCENES.map(s => { const b = el('button', { type: 'button', onclick: () => pick(s.id) }, el('canvas', { width: SMALL.w, height: SMALL.h, oncontextrestored: () => { if (film?.ready && !mending) { thumbs([s.id]); if (!playing && !intro) show(pos); } } }), el('i'), s.label, el('small', { textContent: `사진 ${s.slots}${FIELDS[s.id].length ? ` · 글 ${FIELDS[s.id].length}` : ''}` })); b.dataset.id = s.id; return el('li', {}, b); }));
  for (const b of $('reel').querySelectorAll('button')) { b.setAttribute('aria-pressed', b.dataset.id === cur); b.classList.toggle('off', !!film?.off.has(b.dataset.id)); b.disabled = busy; }
  const r = $('reel'), b = r.querySelector('[aria-pressed=true]'); if (b && r.scrollWidth > r.clientWidth) r.scrollTo({ left: b.parentNode.offsetLeft - r.offsetLeft - (r.clientWidth - b.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' }); // 좁은 화면에서도 지금 장면이 보인다
}
// 재생 바와 필름 줄에 지금 위치를 표시한다
let cutsFor = '';
function progress(t) {
  const D = film.duration, id = film.active.map(s => s.id).join(); $('seek').style.setProperty('--p', t / (D - .05) * 100 + '%');
  if (id !== cutsFor) { cutsFor = id; $('seek').style.setProperty('--cuts', film.active.slice(1).map(s => { const x = s.at / D * 100; return `linear-gradient(90deg, #0000 calc(${x}% - 1px), var(--bg) calc(${x}% - 1px) calc(${x}% + 1px), #0000 calc(${x}% + 1px))`; }).join() || 'linear-gradient(#0000, #0000)'); }
  const l = playing ? film.locate(t) : null; for (const b of $('reel').querySelectorAll('button')) b.querySelector('i').style.transform = `scaleX(${l?.s.id === b.dataset.id ? Math.min(1, l.t / l.s.len) : 0})`;
}
function thumbs(ids) { for (const id of ids) { film.still(id, { ...SMALL, sub: 1, taps: 16 }); $('reel').querySelector(`[data-id=${id}] canvas`).getContext('2d').drawImage(film.canvas, 0, 0, SMALL.w, SMALL.h); } lastFrame = -1; }
function pick(id) { if (busy) return; halt(); cur = id; slot = -1; key = ''; tipOn = false; const s = film.active.find(x => x.id === id), t = scene(id).hold; at = { id, t }; if (s) pos = s.at + t; panel(); reel(); show(pos); }
$('skip').onclick = () => { film.off.has(cur) ? film.off.delete(cur) : film.off.add(cur); changed(); halt(); stale(); pos = Math.min(pos, film.duration - .1); pick(cur); };

// 바뀐 장면만 다시 만든다. 보고 있는 장면을 먼저 바꾸고 나머지는 손이 멈춘 뒤에 한다
const todo = new Set(); let timer = 0;
function touch(ids) { if (!film?.ready || !ids.length) return; ids.forEach(i => todo.add(i)); clearTimeout(timer); timer = setTimeout(() => todo.has(cur) ? flush([cur]) : flush(), 60); }
async function flush(ids = [...todo]) {
  clearTimeout(timer); if (!ids.length || !film.ready) return; ids.forEach(i => todo.delete(i)); film.deck.data = data(); await film.rebuild(ids); thumbs(ids); if (!playing && !live) show(pos);
  if (todo.size) { clearTimeout(timer); timer = setTimeout(flush, 350); } else document.documentElement.dataset.built = (+document.documentElement.dataset.built || 0) + 1;
}
function data() { const v = k => T[k].trim(), [y, m, d] = (v('date') || today).split('-'); return { name: v('name'), school: v('school'), from: v('from'), message: v('message') || '졸업을 진심으로 축하해!', big: v('big'), end: v('end'), year: y, date: `'${y.slice(-2)} ${m} ${d}`, caps: [0, 1, 2, 3].map(i => v('cap' + i)), lineCaps: [0, 1, 2, 3].map(i => v('line' + i)) }; }

// ---------- 화면에서 바로 바꾸기 ----------
const pct = v => Math.min(1, Math.max(0, v)), here = () => { if (at) return at; const { s, t } = film.locate(pos); return { id: s.id, t }; };
const svg = (t, a = {}, ...c) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); e.append(...c); return e; };
const ICON = { photo: 'M4 6h16v12H4zM4 15l5-4 4 3 3-2 4 3', text: 'M5 19l1-4L16 5l3 3L9 18z' };
const box = pts => { const x = pts.map(p => p[0]), y = pts.map(p => p[1]), a = Math.min(...x), b = Math.max(...x), c = Math.min(...y), d = Math.max(...y), o = { x0: pct(a), x1: pct(b), y0: pct(c), y1: pct(d) }; o.area = (o.x1 - o.x0) * (o.y1 - o.y0); o.seen = o.area / Math.max(1e-6, (b - a) * (d - c)); return o; };
// 세로판은 사진이 겹쳐 놓인다. 가운데가 다른 사진에 덮이면 보이는 부분에서 가장 넉넉한 자리에 단추를 둔다
const inside = (p, x, y) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
const edge = (p, x, y) => Math.min(...p.map((a, i) => { const b = p[(i + 1) % p.length], ux = (b[0] - a[0]) * VIEW.w, uy = (b[1] - a[1]) * VIEW.h, px = (x - a[0]) * VIEW.w, py = (y - a[1]) * VIEW.h, t = pct((px * ux + py * uy) / (ux * ux + uy * uy || 1)); return Math.hypot(px - t * ux, py - t * uy); }));
function open(q, over) {
  const mx = (q.b.x0 + q.b.x1) / 2, my = (q.b.y0 + q.b.y1) / 2; if (!over.some(o => inside(o.pts, mx, my))) return [mx, my]; let best = [mx, my], far = 0;
  for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) { const x = q.b.x0 + (q.b.x1 - q.b.x0) * i / 24, y = q.b.y0 + (q.b.y1 - q.b.y0) * j / 24; if (!inside(q.pts, x, y) || over.some(o => inside(o.pts, x, y))) continue; const d = Math.min(x * VIEW.w, (1 - x) * VIEW.w, y * VIEW.h, (1 - y) * VIEW.h, edge(q.pts, x, y), ...over.map(o => edge(o.pts, x, y))); if (d > far) { far = d; best = [x, y]; } }
  return best;
}
const picked = q => key ? q.key === key : !q.key && q.slot === slot;
let moved = false, tipFor = '', spot = null;
function marks() { // 멈춘 화면 위에 바꿀 수 있는 자리를 그린다
  const g = $('spots'), on = !!film?.ready && !playing && !live && !busy && !intro; spot = null; if (!on) { g.replaceChildren(); $('tip').hidden = true; return; }
  const l = here(), W = VIEW.w, H = VIEW.h, k = W / ($('stage').clientWidth || W), had = g.contains(document.activeElement) && document.activeElement.dataset.name;
  g.replaceChildren(...film.spots(l.id, l.t).map(q => ({ ...q, b: box(q.pts) })).filter(q => q.b.seen > .12 && q.b.area > .0012).sort((a, b) => !!a.key - !!b.key).map((q, i, all) => { // 글자 자리는 사진에 덮이지 않게 맨 위에 둔다
    const name = q.key ? LABEL[q.key][0] : `사진 ${q.slot + 1}`, sel = picked(q), { x0, x1, y0, y1 } = q.b, r = 15 * k, cx = q.key ? Math.min(x1 * W, W - r) : (x0 + x1) * W / 2, cy = q.key ? Math.max(y0 * H, r) : (y0 + y1) * H / 2; if (sel) spot = q.b; const c = TALL && !q.key ? open(q, all.slice(i + 1).filter(o => !o.key)) : 0;
    const e = svg('g', { role: 'button', tabindex: 0, class: (q.key ? 'text' : 'photo') + (sel ? ' on' : ''), 'aria-label': name + ' 바꾸기' }, svg('title'), svg('polygon', { points: q.pts.map(p => `${p[0] * W},${p[1] * H}`).join(' ') }), svg('g', { class: 'badge', transform: `translate(${c ? c[0] * W : cx} ${c ? c[1] * H : cy}) scale(${k})` }, svg('circle', { r: 15 }), svg('path', { d: ICON[q.key ? 'text' : 'photo'], transform: 'translate(-9 -9) scale(.75)' })));
    e.firstChild.textContent = name + ' 바꾸기'; e.dataset.name = q.key || q.slot; if (q.key) e.dataset.key = q.key; else e.dataset.slot = q.slot;
    e.onclick = ev => { ev.stopPropagation(); if (!moved) select(q.key ? { key: q.key } : { slot: q.slot }); }; e.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); e.onclick(ev); } };
    if (!q.key) e.onpointerdown = ev => grab(ev, q.slot);
    e.ondragover = () => e.classList.add('over'); e.ondragleave = () => e.classList.remove('over'); if (q.slot >= 0) e.ondrop = ev => { if (!ev.dataTransfer.files.length) return; ev.preventDefault(); ev.stopPropagation(); land(ev.dataTransfer, q.slot); };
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
  const [x, y] = TALL && innerWidth > 980 ? [W + 12, fy] : D + 12 + h < H ? [fx, D + 12] : U - 12 - h > 0 ? [fx, U - 12 - h] : Rt + 12 + w < W ? [Rt + 12, fy] : L - 12 - w > 0 ? [L - 12 - w, fy] : [fx, Math.max(H - h - 8, Math.min(H + 8, innerHeight - $('stage').getBoundingClientRect().top - h - 8))]; t.style.left = x + 'px'; t.style.top = y + 'px';
}
$('tipClose').onclick = close; new ResizeObserver(() => marks()).observe($('stage'));

// ---------- 음악 ----------
const tracks = {}, done = new Set(); let mixed = null, ver = 0, later = 0; const track = synth => tracks[synth] ??= renderAudio({ synth }).then(b => { done.add(synth); return b; }), stale = () => { mixed = null; ver++; };
async function sound() { while (!mixed) { const v = ver, src = await track(!music); if (v === ver) mixed = mixdown(src, film.active, music); } return mixed; }
async function setMusic(src, name, o = {}) { const buffer = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await (await fetch(src)).arrayBuffer()); music = { name, src, buffer, key: o.key ?? uid(), start: o.start ?? 0, vol: o.vol ?? .8, sfx: o.sfx ?? .7, wave: peaks(buffer, 400) }; stale(); jam(); }
async function useSong(f) {
  if (busy) return; pause(); note('음악을 읽고 있어요');
  try { await setMusic(await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); }), f.name); changed(); note('음악을 바꿨어요. 재생해서 들어 보세요.'); $('sound').scrollIntoView({ block: 'nearest' }); sound().catch(e => console.error(e)); } catch { note('이 음악 파일은 열 수 없어요. MP3나 M4A 파일로 넣어 주세요.', true); }
}
function jam() { // 음악 칸
  $('song').textContent = music ? '다른 음악 넣기' : '내 음악 넣기'; $('sound').hidden = !music; if (!music) return; $('songName').textContent = music.name; const D = music.buffer.duration, end = music.start + film.duration, c = $('wave'), g = c.getContext('2d'), n = music.wave.length;
  $('from').max = D; $('from').value = music.start; $('vol').value = music.vol * 100; $('sfx').value = music.sfx * 100; $('fromText').textContent = `${mmss(music.start)}부터` + (end > D + .5 ? ', 곡이 짧아서 이어서 반복돼요' : ` ${mmss(end)}까지`);
  g.clearRect(0, 0, c.width, c.height); music.wave.forEach((v, i) => { const t = (i + .5) / n * D, h = Math.max(4, v * c.height * .94); g.fillStyle = t >= music.start && t <= end ? '#f3a63b' : '#5a4735'; g.fillRect(i * c.width / n, (c.height - h) / 2, c.width / n - 1, h); });
}
$('wave').addEventListener('contextrestored', () => jam());
function remix() { stale(); changed(); jam(); clearTimeout(later); later = setTimeout(() => { if (playing) { halt(); play(); } }, 180); }
$('from').oninput = e => { music.start = Math.max(0, Math.min(+e.target.value, music.buffer.duration - 5)); remix(); };
for (const k of ['vol', 'sfx']) $(k).oninput = e => { music[k] = e.target.value / 100; remix(); };
$('song').onclick = () => $('music').click(); $('unsong').onclick = () => { pause(); music = null; stale(); changed(); jam(); note('기본 곡으로 바꿨어요.'); };
$('music').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) useSong(f); };

// ---------- 영상 재생 ----------
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let fine = 0;
function show(t) { // 재생 중에는 영상 그대로, 멈추면 전환 효과를 뺀 화면을 먼저 보여 주고 곧 저장 화질로 다시 그린다
  const D = film.duration; clearTimeout(fine);
  if (playing) { const f = Math.floor(t * FPS + 1e-4); if (f !== lastFrame) { film.render(f / FPS, q); lastFrame = f; } }
  else { const l = here(); film.still(l.id, q, l.t); lastFrame = -1; if (q.w === BASE.w && q.sub > 1) fine = setTimeout(() => { if (!playing && !live && !busy) film.still(l.id, FINE, l.t); }, 160); }
  $('seek').max = D - .05; $('seek').value = t; progress(t); $('clock').textContent = `${mmss(t)} / ${mmss(D)}`; if (playing && music) { const M = music.buffer.duration, h = Math.max(1, M - music.start - 1); $('head').style.left = (music.start + t % h) / M * 100 + '%'; } if (!playing) marks();
}
// 느린 기기에서는 미리보기 화질만 낮춘다
let slow = 0, prev = 0; function pace() { const now = performance.now(); slow = now - prev > 58 && now - prev < 1000 ? slow + 1 : Math.max(0, slow - .25); prev = now; if (slow > 12) { slow = 0; q = q.sub > 1 ? { ...q, sub: 1 } : q.w * q.h > 960 * 540 ? { ...q, ...px(960, 540) } : q.taps > 16 ? { ...q, taps: 16 } : q.w * q.h > 640 * 360 ? { ...q, ...px(640, 360) } : q; } }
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
$('full').onclick = async () => { $('full').blur(); try { await $('stage').requestFullscreen?.(); } catch {} play(); }; // 전체 화면을 거절당해도 이 창에서 재생한다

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
  if (document.querySelector('dialog[open]')) return; // 창이 떠 있으면 그 창만 닫는다
  if (intro) { if (e.code === 'Escape') enter(); return; }
  if (live) { const d = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, Space: 1, Enter: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, Backspace: -1 }[e.code]; if (d) { e.preventDefault(); step(d); } if (e.code === 'Escape') leave(); return; }
  if (e.code === 'Escape' && tipOn) return close();
  if (e.code === 'Space' && !e.target.closest?.('input, textarea, button, [role=button]')) { e.preventDefault(); toggle(); }
}, true);

// ---------- 저장 ----------
function lock(on) { busy = on; for (const id of ['add', 'folder', 'song', 'unsong', 'show', 'mp4', 'size', ...(TALL ? [] : ['ppt']), 'html', 'seek', 'big', 'full', 'from', 'vol', 'sfx']) $(id).disabled = on && !(id === 'html' && stuck && !job); panel(); reel(); marks(); }
// 저장이 안 된 까닭에 맞춰 바로 해 볼 수 있는 일을 알려 준다. 편집한 내용은 저장과 상관없이 그대로다
function whyNot(e) {
  const small = $('size').value === '720', less = small ? '' : 'MP4 화질을 720p로 바꿔 다시 저장해 보세요. ', keep = ' 편집한 내용은 그대로 있어요.';
  if (e.kind === 'browser') return '이 브라우저는 영상 저장을 지원하지 않아요. HTML로 저장한 뒤 최신 크롬이나 엣지에서 열어 주세요.' + keep;
  if (e.kind === 'audio') return '이 브라우저에서는 영상에 소리를 넣을 수 없어요. HTML로 저장한 뒤 최신 크롬이나 엣지에서 열어 주세요.' + keep;
  if (e.kind === 'gpu') return '그래픽 장치가 멈춰 저장이 중단됐어요.' + keep;
  if (e.kind === 'memory') return `메모리가 부족해 저장이 중단됐어요. 다른 탭과 프로그램을 닫고 다시 저장해 주세요. ${less}`.trim() + keep;
  if (e.kind === 'encoder') return `이 기기의 영상 인코더가 ${e.tried.length ? `${e.tried.length}가지 방식 모두 ` : ''}${$('size').value}p 저장에 실패했어요. ${less}${small ? 'HTML로 저장한 뒤' : '그래도 안 되면 HTML로 저장한 뒤'} 크롬을 업데이트하거나 엣지에서 열어 주세요.${keep}${e.cause ? ` (오류: ${e.message})` : ''}`;
  return /[가-힣]/.test(e.message) ? e.message : `저장하지 못했어요. 다시 저장해 주세요.${keep} (오류: ${e.message})`;
}
// 저장 창이 있는 브라우저에서는 위치를 고르고 끝까지 쓴 것을 확인한다. 없으면 다운로드를 요청할 뿐 결과는 알 수 없다
const KIND = { mp4: ['MP4 영상', 'video/mp4'], pptx: ['PowerPoint 문서', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'], html: ['HTML 파일', 'text/html'] }, SAME = ' 편집한 내용은 그대로 있어요.';
const offer = (...list) => { if (stuck) list.push(...(list.length ? [] : [['HTML 저장', () => $('html').onclick()]]), ['이번만 보관하고 새로고침', onceMore]); $('acts').hidden = !list.length; $('acts').replaceChildren(...list.map(([textContent, onclick], i) => el('button', { type: 'button', className: i ? 'btn' : 'btn main', textContent, onclick }))); };
const fileName = ext => `졸업필름${TALL ? '_세로' : ''}${T.name.trim() ? '_' + T.name.trim().replace(/[\\/:*?"<>|]/g, '') : ''}.${ext}`;
async function place(ext) { // 고른 위치, 고르지 않았으면 false, 저장 창을 쓸 수 없으면 null
  if (typeof showSaveFilePicker !== 'function') return null;
  try { return await showSaveFilePicker({ id: 'graduation-film', suggestedName: fileName(ext), types: [{ description: KIND[ext][0], accept: { [KIND[ext][1]]: ['.' + ext] } }] }); } catch (e) { if (e.name === 'AbortError') return false; console.warn('저장 창을 쓸 수 없음', e); return null; }
}
async function tidy(to) { try { if (to && !(await to.getFile()).size) await to.remove(); } catch {} } // 저장 창이 먼저 만들어 둔 빈 파일을 치운다
function settle(m) { if (m.ext === 'html') saved = m.rev; if (url) URL.revokeObjectURL(url); url = null; offer(); }
function cantWrite(e) {
  const why = { QuotaExceededError: '저장할 공간이 부족해요. 공간을 비우거나 다른 위치를 골라 주세요.', NotAllowedError: '이 위치에는 저장할 수 없어요. 다른 폴더를 골라 주세요.', NoModificationAllowedError: '다른 프로그램이 이 파일을 쓰고 있어요. 그 프로그램을 닫거나 다른 이름으로 저장해 주세요.', NotFoundError: '고른 폴더를 찾을 수 없어요. 다른 위치를 골라 주세요.', AbortError: '브라우저가 이 파일의 저장을 막았어요. 다른 위치를 골라 주세요.' }[e.name];
  return `파일을 저장하지 못했어요. ${why ?? '다른 위치를 골라 다시 저장해 주세요.'}${SAME}${why ? '' : ` (오류: ${e.message})`}`;
}
async function deliver(to, m) {
  const mb = `${(m.blob.size / 1e6).toFixed(1)}MB`, more = m.odd + (m.rev === rev ? '' : ' 파일을 만든 뒤에 고친 내용은 들어 있지 않아요.'), up = m.ext === 'pptx' ? 'PPT' : m.ext.toUpperCase();
  if (!to) {
    if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(m.blob); el('a', { href: url, download: fileName(m.ext) }).click(); note(`다운로드를 요청했습니다. 파일이 저장됐는지 확인해 주세요. (${mb})${more}`);
    return offer([`${up} 다시 받기`, () => again(m)], ['파일 확인했어요', () => { settle(m); note(m.ext !== 'html' ? '확인했어요. 더 고치려면 HTML로도 저장해 두세요.' : saved === rev ? '확인했어요. 지금 내용이 모두 파일에 들어 있어요.' : '확인했어요. 파일을 만든 뒤에 고친 내용은 아직 저장되지 않았어요.'); }]);
  }
  let w = null; try { wait('파일을 쓰고 있어요', 1, true); w = await to.createWritable(); await w.write(m.blob); await w.close(); w = null; if ((await to.getFile()).size !== m.blob.size) throw new Error('파일 크기가 달라요'); settle(m); note(`${to.name}에 저장했어요 (${mb}).${more}`); }
  catch (e) { console.error(e); await w?.abort().catch(() => {}); await tidy(to); note(cantWrite(e), true); offer([`${up} 다시 저장`, () => again(m)]); }
}
const task = plain => Object.assign(new AbortController(), { plain }); // plain: 그래픽 장치 없이도 끝낼 수 있는 저장
async function again(m) { // 이미 만든 파일을 다시 내보낸다. 영상을 새로 만들지 않는다
  if (job || (busy && !stuck)) return; pause(); job = task(true); lock(true); const to = await place(m.ext); if (to === false) note(`저장을 취소했어요.${SAME}`); else await deliver(to, m); job = null; wait(null); lock(stuck);
}
async function saving(ext, make) {
  if (job || (busy && !stuck) || (!film?.ready && ext !== 'html')) return; pause(); const plain = ext === 'html'; job = task(plain); lock(true); const to = await place(ext); // 저장 창은 누른 직후에만 열 수 있다
  if (to === false) { job = null; note(`저장을 취소했어요.${SAME}`); return lock(stuck); }
  $('acts').hidden = true; odd = ''; if (!plain && !job.signal.aborted) await flush(); $('stop').hidden = false; note('저장하는 동안 이 창을 열어 두세요.'); let t0 = performance.now(); const status = s => { t0 = performance.now(); wait(s, 0, true); };
  try {
    job.signal.throwIfAborted(); const at = rev, blob = await make(job.signal, k => { const s = (performance.now() - t0) / k * (1 - k) / 1000; wait(`${Math.floor(k * 100)}%` + (k > .04 && k < 1 ? ` · 약 ${s > 60 ? Math.ceil(s / 60) + '분' : Math.ceil(s) + '초'} 남음` : ''), k, true); }, status);
    job.signal.throwIfAborted(); $('stop').hidden = true; await deliver(to, { blob, ext, rev: at, odd });
  } catch (e) { await tidy(to); if (job.signal.aborted && !(e instanceof SaveError)) note(`저장을 취소했어요.${SAME}`); else { console.error(e, e.tried ?? ''); note(whyNot(e), true); } }
  job = null; $('stop').hidden = true; wait(null); lock(stuck); if (stuck && $('acts').hidden) offer(); if (film?.ready && !intro && !mending) show(pos);
}
let odd = '';
$('mp4').onclick = () => saving('mp4', async (signal, onProgress, onStatus) => {
  onStatus('음악을 연주하고 있어요'); const a = await sound(), { blob, codec, way, tried } = await exportMp4(film, a, { signal, onProgress, onStatus, height: +$('size').value }); document.documentElement.dataset.mp4 = JSON.stringify({ way, codec, tried });
  odd = codec === 'avc/aac' ? '' : ' 이 기기에서는 다른 형식으로 저장해서 일부 재생 프로그램에서 열리지 않을 수 있어요. 나눠 주기 전에 재생할 컴퓨터에서 먼저 열어 보세요.'; return blob;
});
if (!TALL) $('ppt').onclick = () => saving('pptx', (signal, onProgress) => exportPptx(film, { signal, onProgress, title: `${T.name} 졸업 필름` }));
// 지금 작업의 글과 배치. 사진과 음악 내용은 key로 따로 찾는다
function snap() {
  const idx = p => photos.indexOf(p); return { text: { ...T }, off: [...film?.off ?? []], music: music && (({ name, start, vol, sfx, key }) => ({ name, start, vol, sfx, key }))(music), pins: Object.fromEntries(Object.entries(pins).map(([k, o]) => [k, Object.fromEntries(Object.entries(o).map(([i, p]) => [i, idx(p)]))])), photos: photos.map(p => ({ ...(p.code ? { code: p.code } : { key: p.key }), fx: p.fx, fy: p.fy, mine: p.mine, solo: p.solo })) };
}
const dataURL = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
$('html').onclick = () => saving('html', async () => { // 지금 내용이 담긴 HTML 한 파일
  const out = { id: uid(), ...snap() }; for (const [i, p] of out.photos.entries()) if (p.key) { delete p.key; p.src = await dataURL(new Blob([photos[i].bytes], { type: 'image/jpeg' })); } if (out.music) { delete out.music.key; out.music.src = music.src; }
  const a = SRC.indexOf(OPEN) + OPEN.length, b = SRC.indexOf('</' + 'script>', a); return new Blob([SRC.slice(0, a), JSON.stringify(out).replaceAll('<', '\\u003c'), SRC.slice(b)], { type: 'text/html' });
});
$('stop').onclick = () => job?.abort();
let leaving = false; addEventListener('beforeunload', e => { if (!leaving && (rev !== saved || job)) e.preventDefault(); });

// ---------- 작업 보관 ----------
// 동의하기 전에는 사진·글·음악을 브라우저 저장소에 쓰지 않는다
const DOC = deck.id ?? '', day2 = t => new Date(t).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' }), clock2 = t => new Date(t).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
let wid = uid(), safe = { ok: true, on: null, some: false, at: 0, say: '', bad: false }, keeping = null, more = false, due = 0, soonT = 0, endT = 0, down = false; // down: 화면을 켜지 못해 편집할 수 없다
function face2(o = {}) {
  Object.assign(safe, { say: '', bad: false }, o); const { ok, on, some, at, say, bad } = safe; $('safe').classList.toggle('bad', bad); $('keepOn').hidden = down || !ok || !!on; $('wipe').hidden = !on && !some;
  if (down) { $('safe').hidden = !say && !on && !some; $('blockKept').hidden = !some; $('safeText').textContent = say || (some ? `보관한 작업은 ${day2(safe.until)}까지 남아 있어요.` : on ? '자동 보관이 켜져 있어요. 보관한 작업은 아직 없어요.' : ''); return; }
  $('safeText').textContent = say || (!ok ? '이 브라우저에서는 작업을 보관할 수 없어요. HTML로 저장해 두세요.' : !on ? '자동 보관이 꺼져 있어요. 창이 갑자기 닫히면 저장하지 않은 작업은 사라져요.' : at ? `${clock2(at)}에 이 브라우저에 보관했어요. ${day2(on.until)}까지 다시 열 수 있어요.` : `자동 보관이 켜져 있어요. ${day2(on.until)}까지 고칠 때마다 이 브라우저에 보관해요.`);
}
const cantKeep = e => `보관하지 못했어요. ${e?.name === 'QuotaExceededError' ? '브라우저 저장 공간이 부족해요. ' : ''}HTML로 저장해 두세요.`;
async function survey() { // 기한이 지난 것을 지우고 지금 상태를 읽는다
  const had = !!safe.on, r = await store.look(); clearTimeout(endT); if (r.on) endT = setTimeout(() => survey().catch(() => {}), Math.max(1000, r.on.until - Date.now() + 500));
  safe.on = r.on; safe.some = r.works.length > 0; safe.until = Math.max(...r.works.map(w => w.until)); if (!r.on) safe.at = 0; face2(!r.on && (r.expired || had) ? { say: had && !r.expired ? '다른 창에서 자동 보관을 껐어요.' : '7일이 지나 보관한 작업을 지우고 자동 보관을 껐어요.' + (down ? '' : ' 계속 쓰려면 다시 켜 주세요.') } : {}); return r.works;
}
const pack = () => { const s = { doc: DOC, ...snap() }; return [s, [...photos.filter(p => !p.code).map(p => [p.key, p.bytes]), ...(music ? [[music.key, music.src]] : [])]]; };
function soon() { if (!safe.on) return; const now = performance.now(); due ||= now + 8000; clearTimeout(soonT); soonT = setTimeout(stash, Math.max(0, Math.min(900, due - now))); } // 손이 멈추면 바로, 계속 고치고 있어도 8초마다
function stash() {
  clearTimeout(soonT); due = 0; if (!safe.on) return; if (keeping) { more = true; return keeping; }
  return keeping = (async () => {
    do { more = false; try { const r = await store.keep(wid, ...pack()); if (!safe.on) break; if (!r) { await survey(); break; } safe.some = true; face2({ at: r.at }); } catch (e) { console.error(e); if (safe.on) face2({ say: cantKeep(e), bad: true }); } } while (more);
  })().finally(() => { keeping = null; });
}
// 지우기 전에 한 번 더 묻는다. 그만두거나 ESC를 누르면 아무것도 바뀌지 않는다
const sure = text => new Promise(ok => { const d = $('sure'); $('sureText').textContent = text; d.returnValue = ''; d.onclose = () => ok(d.returnValue === 'yes'); d.showModal(); }); $('sureNo').onclick = () => $('sure').close(); $('sureYes').onclick = () => $('sure').close('yes');
$('keepOn').onclick = () => { $('askUntil').textContent = `오늘부터 ${day2(Date.now() + store.DAYS * 864e5)}`; $('ask').showModal(); }; $('askNo').onclick = () => $('ask').close();
$('askYes').onclick = async () => { $('ask').close(); try { await store.allow(); await survey(); if (rev || photos.some(p => !p.code)) await stash(); } catch (e) { console.error(e); face2({ say: '자동 보관을 켜지 못했어요. HTML로 저장해 두세요.', bad: true }); } };
$('wipe').onclick = async () => {
  if (!await sure(`이 브라우저에 보관한 작업을 모두 지우고 자동 보관을 꺼요. 되돌릴 수 없어요.${down ? '' : ' 지금 화면의 작업은 그대로 있어요.'}`)) return;
  clearTimeout(soonT); clearTimeout(endT); due = 0; more = false; safe.on = null; safe.at = 0;
  try { if (await store.wipe()) throw new Error('left'); safe.some = false; $('kept').replaceChildren(); $('kept').hidden = true; face2({ say: '보관한 작업을 모두 지우고 자동 보관을 껐어요.' + (down ? '' : ' 지금 화면의 작업은 그대로 있어요.') }); }
  catch (e) { console.error(e); safe.some = true; face2({ say: '모두 지우지 못했어요. 다시 눌러 주세요. 계속 안 되면 브라우저 설정에서 이 사이트의 데이터를 지워 주세요.', bad: true }); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden && due) stash(); });
async function onceMore() { // 그래픽 오류 때 한 번만 보관하고 새로 연다. 다시 열어 이어서 하면 지운다
  if (job) return; try { if (!(safe.on && await store.keep(wid, ...pack()))) await store.keep(wid, ...pack(), true); leaving = true; location.reload(); } catch (e) { console.error(e); note(cantKeep(e), true); }
}
function shelf(works) { // 첫 화면에 보관한 작업을 보여 준다. 이름은 적지 않는다
  const l = works.filter(w => !DOC || w.doc === DOC); $('kept').hidden = !l.length; $('make').classList.toggle('main', !l.length && !deck.text); if (l.length) $('watch').classList.remove('main');
  $('kept').replaceChildren(...l.map((w, i) => { const li = el('li', {}, el('span', { textContent: `${day2(w.at)} ${clock2(w.at)} · 넣은 사진 ${w.count}장` }), el('button', { type: 'button', className: i ? 'btn' : 'btn main', textContent: '이어서 하기', onclick: () => resume(w) }), el('button', { type: 'button', className: 'btn', textContent: '지우기', onclick: async () => { if (!await sure(`${day2(w.at)} ${clock2(w.at)}에 보관한 작업이에요. 넣은 사진은 ${w.count}장이에요. 되돌릴 수 없어요.`)) return; try { await store.drop(w.id); shelf(await survey()); } catch (e) { console.error(e); $('lead').textContent = '지우지 못했어요. 다시 눌러 주세요.'; } } })); return li; }));
}
async function fill(d, tell) { // 저장된 HTML이나 보관한 작업에서 사진과 배치를 되살린다
  const list = []; for (const [i, p] of d.photos.entries()) { tell(i / d.photos.length); const own = !DEMO.includes(p.code), bytes = own && (p.bytes ?? new Uint8Array(await (await fetch(p.src)).arrayBuffer())); list.push(Object.assign(own ? await toPhoto(new Blob([bytes]), { fx: p.fx, fy: p.fy, bytes, key: p.key }) : framed(paint(p.code), p.fx, p.fy), { code: own ? undefined : p.code, mine: own && (p.mine ?? true), solo: !!p.solo })); await rest(); }
  photos = list; pins = {}; for (const [k, o] of Object.entries(d.pins ?? {})) pins[k] = Object.fromEntries(Object.entries(o).map(([i, n]) => [i, photos[n]])); film.off = new Set(d.off ?? []); lists = layout();
}
async function resume(w) {
  if (busy || !film?.ready) return; lock(true); loading = true; wait('보관한 작업을 열고 있어요', 0); let ok = false;
  try {
    const s = await store.load(w.id); if (!s) throw new Error('gone'); await fill(s, k => wait('보관한 작업을 열고 있어요', k * .5)); Object.assign(T, s.text); $('fields').dataset.for = '';
    await film.load({ data: data(), list: id => lists[id] }, k => wait('필름을 현상하고 있어요', .5 + k * .5)); thumbs(SCENES.map(x => x.id)); if (s.music) await setMusic(s.music.bytes, s.music.name, s.music); else { music = null; stale(); jam(); } rev++; ok = true;
  } catch (e) { console.error(e); $('lead').textContent = '보관한 작업을 열지 못했어요. 새로고침해서 다시 눌러 주세요.'; }
  loading = false; wait(null); lock(false); if (!ok) return; cur = film.active.find(x => x.id === 'title')?.id ?? film.active[0].id; note('보관한 작업을 그대로 열었어요. 이어서 고칠 수 있어요.'); enter();
  try { if (safe.on) await stash(); if (!safe.on || safe.at) await store.drop(w.id); await survey(); } catch (e) { console.error(e); face2({ say: cantKeep(e), bad: true }); } // 새 사본을 다 쓴 뒤에 이전 사본을 지운다
  sound().catch(e => console.error(e));
}

// ---------- 그래픽 장치가 멈췄을 때 ----------
let loading = true, mending = false, stuck = false, tired = false, mended = -1e9, back = null; // tired: 돌아왔다가 또 멈춰서 더는 저절로 되풀이하지 않는다
const bare = () => { intro = false; $('stage').classList.remove('hero'); $('intro').hidden = true; BEHIND.forEach(e => { e.inert = false; }); };
async function mend(late = false) {
  if (mending) return; mending = true; const cutOff = !!job && !job.plain, came = late || new Promise(r => { back = r; setTimeout(r, 10000, false); }), often = !late && performance.now() - mended < 60000; let ok = false, got = false;
  halt(); clearTimeout(timer); clearTimeout(fine); if (cutOff) job.abort(new SaveError('gpu')); while (job || loading) await rest(50); if (live) leave(); lock(true); const say = '그래픽 장치가 멈춰 화면을 다시 만들고 있어요'; wait(say, 0);
  try {
    if (often || !await came) throw new Error('graphics did not come back'); got = true; await rest(100); const n = losses, seen = lists; forgetDemo();
    for (const [i, p] of photos.entries()) { wait(say, i / photos.length * .4); await redraw(p); if (i % 4 === 3) await rest(); }
    film.deck.data = data(); await film.revive(k => wait(say, .4 + k * .6)); if (lists !== seen) await film.rebuild(SCENES.map(s => s.id)); todo.clear(); thumbs(SCENES.map(s => s.id)); jam(); if (n !== losses || film.r.getContext().isContextLost()) throw new Error('graphics stopped again'); ok = true;
  } catch (e) { console.error(e); }
  mending = false; stuck = !ok; tired = !ok && (often || got); if (ok) mended = performance.now(); else if (film) film.ready = false; wait(null); if (!ok && intro) bare(); lock(stuck);
  if (ok) { if (late) offer(); note(`그래픽 장치가 멈췄다가 돌아와 화면을 다시 만들었어요.${SAME}${cutOff ? ' 저장은 중단됐으니 다시 저장해 주세요.' : ''}`); if (!intro) show(pos); else if (calm) film.hero(2.2, FINE); }
  else { note('그래픽 장치가 돌아오지 않아 화면을 다시 만들지 못했어요. 편집한 내용은 아직 남아 있어요. HTML로 저장하거나, 이 브라우저에 이번만 보관하고 새로고침해 주세요. 이번만 보관한 작업은 이어서 하면 바로 지워지고, 열지 않으면 하루 뒤에는 쓸 수 없어요.', true); offer(); }
}
$('view').addEventListener('webglcontextlost', e => { e.preventDefault(); losses++; if (!stuck) mend(); });
$('view').addEventListener('webglcontextrestored', () => { back?.(true); if (stuck && !tired) mend(true); });

// ---------- 시작 ----------
// 화면을 켜지 못했을 때: 3D가 막힌 것과 그 밖의 까닭을 나눠 알려 준다. 보관한 작업은 지울 수만 있다
async function dead() {
  let gl = null; try { gl = $('view').getContext('webgl2'); } catch {} const off = !gl || gl.isContextLost(), again = performance.getEntriesByType('navigation')[0]?.type === 'reload' ? '다시 열었지만 아직 ' : '';
  down = true; face2(); wait(null); bare(); $('stage').hidden = true; $('blockName').textContent = again + (off ? '3D 화면을 켤 수 없어요' : '졸업 필름을 열지 못했어요'); $('blockGl').hidden = !off; $('blockEtc').hidden = off; $('block').hidden = false;
  await survey().catch(e => { console.warn(e); face2({ ok: false }); });
}
$('retry').onclick = () => { leaving = true; location.reload(); };
(async () => {
  lock(true);
  try {
    film = new Film($('view')); await fill(deck, k => wait('필름을 꺼내고 있어요', k * .4));
    reel(); await film.load({ data: data(), list: id => lists[id] }, k => wait('필름을 현상하고 있어요', .4 + k * .6));
    thumbs(SCENES.map(s => s.id)); if (deck.music) await setMusic(deck.music.src, deck.music.name, deck.music); else jam(); wait(null); lock(false); cur = film.active.find(s => s.id === 'title')?.id ?? film.active[0].id; panel(); reel(); await survey().then(shelf).catch(e => { console.warn(e); face2({ ok: false }); }); loading = false; overture(); note('화면에서 사진이나 글자를 누르면 바로 바꿀 수 있어요. 사진, 사진 폴더, 음악 파일은 끌어다 놓아도 돼요.'); document.documentElement.dataset.ready = 1;
    sound().catch(e => console.error(e)); // 음악은 화면을 보는 동안 만들어 둔다
  } catch (e) { console.error(e); await dead(); }
})();
