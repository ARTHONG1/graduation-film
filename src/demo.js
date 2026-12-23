// 예시 사진 12장. 사진 파일 없이 앱을 열 때 그 자리에서 그린다.
import { F, mk } from './util.js';
let seed = 1;
const R = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * R();
const TAU = Math.PI * 2;
const lin = (g, x0, y0, x1, y1, st) => { const l = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([p, c]) => l.addColorStop(p, c)); return l; };
const rad = (g, x, y, r, st) => { const l = g.createRadialGradient(x, y, 0, x, y, r); st.forEach(([p, c]) => l.addColorStop(p, c)); return l; };
const glow = (g, x, y, r, c, a = 1, op = 'screen') => { g.save(); g.globalCompositeOperation = op; g.globalAlpha = a; g.fillStyle = rad(g, x, y, r, [[0, c], [.25, c.replace(/[\d.]+\)$/, '.45)')], [.55, c.replace(/[\d.]+\)$/, '.12)')], [1, c.replace(/[\d.]+\)$/, '0)')]]); g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); };

// 가장자리가 부드러운 원. 작은 도형마다 흐림 필터를 거는 것보다 훨씬 빠르다
const soft = (g, x, y, r, b, c) => { const z = r + b, h = c + '00'; g.fillStyle = rad(g, x, y, z, [[0, c], [Math.max(0, (r - b) / z), c], [r / z, c + '80'], [1, h]]); g.beginPath(); g.arc(x, y, z, 0, TAU); g.fill(); };
// 구름 한 겹. 4분의 1 크기에서 프랙탈 잡음으로 두께를 구하고, 해가 있는 쪽 두께와 비교해 밝은 면과 그늘을 나눈다
const hx = c => [1, 3, 5].map(i => parseInt(c.length < 5 ? c[(i + 1) / 2].repeat(2) : c.slice(i, i + 2), 16));
function noise() {
  const G = new Float32Array(65536); for (let i = 0; i < 65536; i++) G[i] = R();
  const n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), p = (j & 255) << 8, q = (j + 1 & 255) << 8, u = i & 255, v = i + 1 & 255; return (G[p + u] * (1 - a) + G[p + v] * a) * (1 - b) + (G[q + u] * (1 - a) + G[q + v] * a) * b; };
  return (x, y, o = 5) => { let s = 0, a = .5; for (; o--; a *= .5) { s += a * n(x, y); x = x * 2.03 + 11.3; y = y * 2.03 + 4.7; } return s; };
}
function clouds(g, w, h, y0, y1, col, n, a = .5, blur = 14, sun = [.6, .4]) {
  const W = w >> 2, H = h >> 2, [c, x] = mk(W, H), d = x.createImageData(W, H), f = noise(), k = 4.2 / Math.max(W, H), thr = .6 - Math.min(n, 20) * .009, soft = .1 + blur * .005, C = hx(col), S = C.map((v, i) => v * [.6, .6, .74][i]), T = new Float32Array(W * H);
  const smooth = (p, q, v) => { v = Math.min(1, Math.max(0, (v - p) / (q - p))); return v * v * (3 - 2 * v); };
  const top = Math.max(0, Math.floor((y0 - .1) * H)), bot = Math.min(H, Math.ceil((y1 + .1) * H));
  for (let y = top; y < bot; y++) { const v = y / H, band = smooth(y0 - .1, y0 + .06, v) * (1 - smooth(y1 - .08, y1 + .1, v)); for (let X = 0; X < W; X++) { const u = X * k, z = y * k * 2.5, q = f(u * .8 + 30, z * .8, 2); T[y * W + X] = smooth(thr, thr + soft * 2, f(u + q * 1.5, z + q * .8)) * band; } }
  for (let y = top; y < bot; y++) for (let X = 0; X < W; X++) {
    const t = T[y * W + X]; if (t < .004) continue; const dx = sun[0] * W - X, dy = sun[1] * H - y, L = Math.hypot(dx, dy) || 1;
    let o = 0; for (const e of [5, 12, 22]) { const px = Math.min(W - 1, Math.max(0, Math.round(X + dx / L * e))), py = Math.min(H - 1, Math.max(0, Math.round(y + dy / L * e))); o += T[py * W + px]; }
    const lit = Math.exp(-o * .55) * 1.05 + .28 * (1 - t), i = (y * W + X) * 4; for (let j = 0; j < 3; j++) d.data[i + j] = Math.min(255, S[j] + (C[j] * 1.06 - S[j]) * lit); d.data[i + 3] = t * 255;
  }
  x.putImageData(d, 0, 0); g.save(); g.globalAlpha = Math.min(1, a + .08); g.imageSmoothingQuality = 'high'; g.filter = `blur(${1.5 + blur * .12}px)`; g.drawImage(c, 0, 0, w, h); g.restore();
}
function cap(g, x, y, s, rot = 0, tilt = .32, col = '#14141d', tassel = '#d9a437') {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = '#0c0c13'; g.beginPath(); g.moveTo(-.5 * s, 0); g.quadraticCurveTo(-.5 * s, .42 * s, -.44 * s, .46 * s); g.quadraticCurveTo(0, .6 * s, .44 * s, .46 * s); g.quadraticCurveTo(.5 * s, .42 * s, .5 * s, 0); g.fill();
  g.fillStyle = lin(g, -s, -s * tilt, s, s * tilt, [[0, '#2c2c3b'], [.5, col], [1, '#0b0b11']]);
  g.beginPath(); g.moveTo(-s, 0); g.lineTo(0, -s * tilt); g.lineTo(s, 0); g.lineTo(0, s * tilt); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,220,170,.25)'; g.lineWidth = s * .03; g.stroke();
  g.strokeStyle = tassel; g.lineWidth = s * .055; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * .5, s * .02, s * .74, s * .1); g.lineTo(s * .76, s * .5); g.stroke();
  g.lineWidth = s * .13; g.beginPath(); g.moveTo(s * .76, s * .5); g.lineTo(s * .77, s * .8); g.stroke();
  g.restore();
}
// 뒷모습의 졸업생. 단위: 키 = 1
function person(g, X, Y, H, o = {}) {
  const { la = 12, ra = 12, hair = 'short', capOn = true, gown = '#15172a', hood = '#c9a24a', lean = 0, walk = .0, skin = '#8d5a41', skirt = false, hold = null, blur = 0, rim = 'rgba(255,196,120,1)', rimA = 1, W, Ht, sway = 0, ground = true, cast = 0 } = o;
  const ox = Math.max(0, Math.floor(X - H * .74)), oy = Math.max(0, Math.floor(Y - H * 1.38)), bw = Math.max(1, Math.min(W, Math.ceil(X + H * .74)) - ox), bh = Math.max(1, Math.min(Ht, Math.ceil(Y + H * .12)) - oy); // 인물 둘레만큼만 쓴다
  const [c, x] = mk(bw, bh), pose = x => { x.translate(X - ox, Y - oy); x.rotate(lean); x.scale(H, -H); x.lineCap = 'round'; x.lineJoin = 'round'; }; pose(x);
  // 다리
  const leg = (sx, off, lift) => { x.strokeStyle = skirt ? skin : '#10111a'; x.lineWidth = skirt ? .036 : .058; x.beginPath(); x.moveTo(sx, .34); x.quadraticCurveTo(sx + off * .3, .17, sx + off, .03 + lift); x.stroke(); x.fillStyle = '#0a0a0e'; x.beginPath(); x.ellipse(sx + off, .018 + lift, .032, .02, 0, 0, TAU); x.fill(); };
  leg(-.045, -.01 - walk, walk * .35); leg(.045, .01 + walk * .4, 0);
  // 소매
  const arm = (s, deg) => {
    const a = deg * Math.PI / 180, dx = Math.sin(a) * s, dy = -Math.cos(a), sx = s * .098, sy = .775, L = .3, nx = -dy, ny = dx;
    const ex = sx + dx * L, ey = sy + dy * L, w0 = .036, w1 = .066, hang = deg > 60 ? .055 : .015;
    x.strokeStyle = skin; x.lineWidth = .026; x.beginPath(); x.moveTo(ex - dx * .06, ey - dy * .06); x.lineTo(ex + dx * .055, ey + dy * .055); x.stroke();
    x.fillStyle = skin; x.beginPath(); x.ellipse(ex + dx * .075, ey + dy * .075, .02, .027, -a * s, 0, TAU); x.fill();
    x.fillStyle = gown; x.beginPath(); x.moveTo(sx - nx * w0, sy - ny * w0); x.lineTo(sx + nx * w0, sy + ny * w0);
    x.quadraticCurveTo(sx + dx * L * .5 + nx * .045, sy + dy * L * .5 + ny * .045, ex + nx * w1, ey + ny * w1 - (ny < 0 ? hang : 0));
    x.lineTo(ex - nx * w1, ey - ny * w1 - (ny > 0 ? hang : 0)); x.quadraticCurveTo(sx + dx * L * .5 - nx * .045, sy + dy * L * .5 - ny * .045, sx - nx * w0, sy - ny * w0); x.fill();
    return [ex + dx * .08, ey + dy * .08];
  };
  const hl = arm(-1, la), hr = arm(1, ra);
  // 가운
  x.fillStyle = lin(x, -.17, 0, .17, 0, [[0, '#0b0c16'], [.3, gown], [.55, '#23263f'], [.75, gown], [1, '#090a12']]);
  x.beginPath(); x.moveTo(-.04, .835); x.quadraticCurveTo(-.1, .822, -.125, .775); x.quadraticCurveTo(-.118, .55, -.168 + sway, .235);
  x.quadraticCurveTo(-.09 + sway, .205, -.03 + sway, .222); x.quadraticCurveTo(.05 + sway, .2, .168 + sway, .238); x.quadraticCurveTo(.118, .55, .125, .775); x.quadraticCurveTo(.1, .822, .04, .835); x.closePath(); x.fill();
  x.save(); x.clip(); // 어깨에서 떨어지는 천의 주름: 넓고 흐린 그늘 위에 가는 빛
  const [fc, f] = mk(bw, bh); pose(f);
  for (let i = -5; i <= 5; i++) { const b = i * .027 + rr(-.006, .006) + sway, top = rr(.6, .76), wd = rr(.010, .021); f.strokeStyle = 'rgba(2,3,10,.62)'; f.lineWidth = wd; f.beginPath(); f.moveTo(i * .016, top); f.quadraticCurveTo(i * .021, .45, b, .2); f.stroke(); f.strokeStyle = 'rgba(132,146,205,.30)'; f.lineWidth = wd * .55; f.beginPath(); f.moveTo(i * .016 + .009, top - .03); f.quadraticCurveTo(i * .021 + .012, .45, b + .014, .2); f.stroke(); }
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.filter = `blur(${Math.max(.8, H * .0042)}px)`; x.drawImage(fc, 0, 0); x.restore();
  x.fillStyle = lin(x, 0, .84, 0, .2, [[0, 'rgba(150,160,210,.20)'], [.35, 'rgba(90,100,150,0)'], [1, 'rgba(0,0,0,.38)']]); x.fillRect(-.3, .15, .6, .75); x.restore();
  // 후드(등 쪽 V)
  x.fillStyle = hood; x.beginPath(); x.moveTo(-.062, .835); x.quadraticCurveTo(-.08, .7, 0, .585); x.quadraticCurveTo(.08, .7, .062, .835); x.quadraticCurveTo(.05, .72, 0, .655); x.quadraticCurveTo(-.05, .72, -.062, .835); x.fill();
  // 목·머리
  x.fillStyle = skin; x.fillRect(-.024, .82, .048, .05);
  const hc = lin(x, -.06, 0, .06, 0, [[0, '#120b09'], [.6, '#2c1a13'], [1, '#160d0a']]);
  x.fillStyle = skin; x.beginPath(); x.ellipse(-.053, .9, .009, .015, 0, 0, TAU); x.ellipse(.053, .9, .009, .015, 0, 0, TAU); x.fill();
  x.fillStyle = hc; x.beginPath(); x.ellipse(0, .912, .053, .064, 0, 0, TAU); x.fill();
  if (hair === 'long') { x.beginPath(); x.moveTo(-.055, .92); x.bezierCurveTo(-.078, .82, -.07, .74, -.05, .7); x.quadraticCurveTo(0, .675, .05, .7); x.bezierCurveTo(.07, .74, .078, .82, .055, .92); x.fill(); }
  if (hair === 'pony') { x.beginPath(); x.moveTo(-.02, .92); x.bezierCurveTo(-.05, .83, -.025, .76, .012, .715); x.bezierCurveTo(.035, .78, .04, .85, .02, .92); x.fill(); }
  if (hair === 'bun') { x.beginPath(); x.arc(0, .872, .03, 0, TAU); x.fill(); }
  if (hair === 'bob') { x.beginPath(); x.moveTo(-.056, .93); x.bezierCurveTo(-.076, .87, -.07, .835, -.058, .825); x.quadraticCurveTo(0, .815, .058, .825); x.bezierCurveTo(.07, .835, .076, .87, .056, .93); x.fill(); }
  { const low = { long: .7, bob: .83, pony: .74 }[hair] ?? .862, wd = hair === 'long' ? .056 : hair === 'bob' ? .058 : hair === 'pony' ? .02 : .044; x.lineWidth = .0022; for (let i = 0; i < 34; i++) { const u = rr(-1, 1), sh = Math.exp(-((u - .35) ** 2) * 7); x.strokeStyle = R() < .5 ? `rgba(196,138,96,${.10 + .3 * sh})` : 'rgba(6,3,2,.35)'; x.beginPath(); x.moveTo(u * .036, .955); x.bezierCurveTo(u * .058, .91, u * wd * 1.15, (low + .9) / 2, u * wd, low + rr(.004, .02)); x.stroke(); } } // 머릿결
  if (capOn) { x.save(); x.scale(1, -1); cap(x, 0, -.972, .118, rr(-.06, .06), .3, '#171824', hood); x.restore(); }
  if (hold) hold(x, hl, hr);
  // 역광 림라이트
  const [r, q] = mk(bw, bh); q.drawImage(c, 0, 0); q.globalCompositeOperation = 'destination-out'; q.filter = `blur(${Math.max(1.5, H * .0075)}px)`; q.drawImage(c, 0, H * .006); q.drawImage(c, 0, H * .006); q.filter = 'none';
  q.globalCompositeOperation = 'source-in'; q.fillStyle = rim; q.fillRect(0, 0, bw, bh);
  if (ground) { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(22,12,18,.62)'; g.filter = `blur(${H * .012}px)`; g.beginPath(); g.ellipse(X, Y - H * .008, H * .13, H * .014, 0, 0, TAU); g.fill(); // 발밑 그늘과 해 반대쪽으로 눕는 긴 그림자
    g.globalAlpha = .55; g.filter = `blur(${H * .02}px)`; g.fillStyle = lin(g, 0, Y, 0, Y + H * .34, [[0, 'rgba(18,10,18,.75)'], [1, 'rgba(18,10,18,0)']]); g.beginPath(); g.moveTo(X - H * .07, Y - H * .01); g.lineTo(X + H * .07, Y - H * .01); g.lineTo(X + H * (.17 + cast), Y + H * .34); g.lineTo(X + H * (cast - .17), Y + H * .34); g.fill(); g.restore(); }
  g.save(); if (blur) g.filter = `blur(${blur}px)`; g.drawImage(c, ox, oy); g.globalCompositeOperation = 'screen'; g.globalAlpha = rimA; g.drawImage(r, ox, oy); g.globalAlpha = rimA * .6; g.filter = `blur(${H * .012 + blur}px)`; g.drawImage(r, ox, oy); g.restore();
}
function flower(g, x, y, r, col, kind) {
  g.save(); g.translate(x, y); g.rotate(R() * TAU);
  const n = kind === 'rose' ? 26 : 13;
  for (let i = 0; i < n; i++) {
    const k = i / n, a = i * 2.39996, d = r * (kind === 'rose' ? (1 - k) * .62 : .52), pr = r * (kind === 'rose' ? .52 - k * .3 : .36);
    g.save(); g.rotate(a); g.translate(d, 0);
    const L = col[2] + (kind === 'rose' ? k * -14 : rr(-5, 5));
    g.fillStyle = rad(g, -pr * .4, 0, pr * 1.5, [[0, `hsl(${col[0]},${col[1]}%,${L - 18}%)`], [.55, `hsl(${col[0]},${col[1]}%,${L}%)`], [1, `hsl(${col[0]},${col[1]}%,${Math.min(97, L + 11)}%)`]]);
    const body = g.fillStyle, e = r * .1, z = pr + e; g.save(); g.scale(1, .84); g.fillStyle = rad(g, 0, 0, z, [[0, 'rgba(60,10,20,.45)'], [Math.max(0, (pr - e) / z), 'rgba(60,10,20,.42)'], [pr / z, 'rgba(60,10,20,.2)'], [1, 'rgba(60,10,20,0)']]); g.beginPath(); g.arc(0, 0, z, 0, TAU); g.fill(); g.restore(); g.fillStyle = body; g.beginPath(); g.ellipse(0, 0, pr, pr * .82, 0, 0, TAU); g.fill(); g.restore();
  }
  if (kind !== 'rose') { g.fillStyle = '#d8a02c'; for (let i = 0; i < 40; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r * .24; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, r * .035, 0, TAU); g.fill(); } }
  g.restore();
}
function bouquet(g, x, y, s, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = lin(g, -s, 0, s, 0, [[0, '#d9c3a3'], [.5, '#fff3dc'], [1, '#bfa27c']]);
  g.beginPath(); g.moveTo(-s * .95, -s * .3); g.lineTo(-s * .1, s * 1.5); g.lineTo(s * .1, s * 1.5); g.lineTo(s * .95, -s * .3); g.quadraticCurveTo(0, s * .3, -s * .95, -s * .3); g.fill();
  for (let i = 0; i < 22; i++) { const a = R() * TAU; g.fillStyle = `hsl(${rr(85, 130)},${rr(20, 40)}%,${rr(22, 42)}%)`; g.save(); g.rotate(a); g.beginPath(); g.ellipse(s * .85, 0, s * .32, s * .1, 0, 0, TAU); g.fill(); g.restore(); }
  const cs = [[350, 62, 80], [8, 72, 74], [42, 70, 90], [335, 45, 68], [30, 60, 86]];
  for (let i = 0; i < 24; i++) { const a = i * 2.4, d = Math.sqrt((24 - i) / 24) * s * .76; flower(g, Math.cos(a) * d, Math.sin(a) * d * .8 - s * .15, s * rr(.23, .33), cs[i % 5], i % 3 ? 'rose' : 'daisy'); }
  g.fillStyle = '#c8566a'; g.beginPath(); g.ellipse(-s * .16, s * .98, s * .2, s * .09, .4, 0, TAU); g.ellipse(s * .16, s * .98, s * .2, s * .09, -.4, 0, TAU); g.fill();
  g.restore();
}
function grass(g, w, h, y, c0, c1, n = 2600, H = .03) {
  g.fillStyle = lin(g, 0, y, 0, h, [[0, c0], [1, c1]]); g.fillRect(0, y, w, h - y);
  for (let i = 0; i < n; i++) { const k = i / n, yy = y + (h - y) * k, L = h * H * (.2 + k); const x = R() * w; g.strokeStyle = R() < .35 ? `rgba(255,205,120,${.28 * (1 - k * .6)})` : `rgba(10,14,8,${.2 + k * .3})`; g.lineWidth = 1 + k * 2.4; g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + rr(-.2, .2) * L, yy - L * .6, x + rr(-.6, .6) * L, yy - L); g.stroke(); }
}
function tree(g, x, y, s, col, leaf, n = 420) {
  const br = (x, y, a, l, w, d) => { const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + .2) * l * .5, y + Math.sin(a + .2) * l * .5, x2, y2); g.stroke(); if (d > 0) for (let i = 0; i < 3; i++) br(x2, y2, a + rr(-.65, .65), l * rr(.62, .85), w * .62, d - 1); else pts.push([x2, y2]); };
  const pts = []; br(x, y, -Math.PI / 2 + rr(-.08, .08), s * .32, s * .045, 4);
  for (let i = 0; i < n; i++) { const p = pts[R() * pts.length | 0], r = s * rr(.008, .034); g.fillStyle = leaf(); g.globalAlpha = rr(.35, .95); g.beginPath(); g.ellipse(p[0] + rr(-1, 1) * s * .1, p[1] + rr(-1, 1) * s * .09, r, r * .75, R() * 3, 0, TAU); g.fill(); } g.globalAlpha = 1;
}
function school(g, x, y, w, h, wall, win, lit = .25) {
  const box = (X, Y, W, H) => { g.fillStyle = lin(g, X, Y, X + W, Y, [[0, wall[0]], [1, wall[1]]]); g.fillRect(X, Y, W, H); };
  box(x, y - h, w, h); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - w * .01, y - h * 1.03, w * 1.02, h * .05);
  const nx = 13, ny = 4; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (i > 4 && i < 8) continue; const X = x + w * (.025 + i * .0735), Y = y - h * (.93 - j * .235); g.fillStyle = R() < lit ? 'rgba(255,226,160,.95)' : win; g.fillRect(X, Y, w * .055, h * .13); g.fillStyle = wall[1]; g.fillRect(X + w * .026, Y, w * .003, h * .13); g.fillRect(X, Y + h * .06, w * .055, h * .006); }
  const tx = x + w * .39, tw = w * .22, th = h * 1.38; box(tx, y - th, tw, th); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(tx - tw * .04, y - th * 1.02, tw * 1.08, th * .035);
  g.fillStyle = '#f7efdc'; g.beginPath(); g.arc(tx + tw / 2, y - th * .84, tw * .17, 0, TAU); g.fill(); g.strokeStyle = '#2a2420'; g.lineWidth = tw * .015; g.stroke(); g.beginPath(); g.moveTo(tx + tw / 2, y - th * .84); g.lineTo(tx + tw / 2, y - th * .84 - tw * .12); g.moveTo(tx + tw / 2, y - th * .84); g.lineTo(tx + tw * .59, y - th * .82); g.stroke();
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { g.fillStyle = R() < .4 ? 'rgba(255,226,160,.95)' : win; g.fillRect(tx + tw * (.12 + i * .28), y - th * (.66 - j * .15), tw * .2, th * .1); }
  g.fillStyle = '#1b1614'; g.fillRect(tx + tw * .25, y - th * .16, tw * .5, th * .16);
}
// 밝고 어두운 점이 섞인 필름 입자 무늬
let speckle = null; export const forgetDemo = () => { speckle = null; };
function speckles() { const [c, g] = mk(256, 256), d = g.createImageData(256, 256), a = d.data; for (let i = 0; i < a.length; i += 4) { const n = Math.random() + Math.random() - 1; a[i] = a[i + 1] = a[i + 2] = n > 0 ? 255 : 0; a[i + 3] = Math.abs(n) * 26; } g.putImageData(d, 0, 0); return c; }
function finish(g, w, h, o = {}) {
  const { warm = .12, vig = .45, grain = 9, bloom = .34 } = o;
  { const [s, q] = mk(w >> 3, h >> 3); q.imageSmoothingQuality = 'high'; q.filter = 'blur(5px) contrast(1.35) brightness(.8)'; q.drawImage(g.canvas, 0, 0, w >> 3, h >> 3); g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = bloom; g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, w, h); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .3; g.drawImage(s, 0, 0, w, h); g.restore(); } // 밝은 곳이 부드럽게 번진다
  g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = `rgba(255,170,90,${warm * 2})`; g.fillRect(0, 0, w, h); g.restore();
  g.fillStyle = (() => { const l = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .4, w / 2, h / 2, Math.hypot(w, h) * .56); l.addColorStop(0, 'rgba(12,4,8,0)'); l.addColorStop(1, `rgba(12,4,8,${vig})`); return l; })(); g.fillRect(0, 0, w, h);
g.save(); g.globalAlpha = grain / 13; g.translate(-(Math.random() * 256 | 0), -(Math.random() * 256 | 0)); g.fillStyle = g.createPattern(speckle ??= speckles(), 'repeat'); g.fillRect(0, 0, w + 256, h + 256); g.restore();
}
// 해에서 퍼지는 빛줄기
function rays(g, w, h, sx, sy, col, a = .2) { const L = Math.hypot(w, h); g.save(); g.globalCompositeOperation = 'screen'; g.filter = 'blur(14px)'; for (let i = 0; i < 26; i++) { const t = i / 26 * TAU + rr(-.1, .1), d = rr(.012, .05); g.globalAlpha = a * rr(.25, 1); g.fillStyle = rad(g, sx, sy, L * rr(.45, .9), [[0, col], [1, col.replace(/[\d.]+\)$/, '0)')]]); g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(t - d) * L, sy + Math.sin(t - d) * L); g.lineTo(sx + Math.cos(t + d) * L, sy + Math.sin(t + d) * L); g.fill(); } g.restore(); }
const sunset = (g, w, h, hz, sx, sy) => {
  g.fillStyle = lin(g, 0, 0, 0, h * hz, [[0, '#33416e'], [.28, '#7d6590'], [.52, '#d98273'], [.76, '#f8b265'], [1, '#ffe0a0']]); g.fillRect(0, 0, w, h);
  const S = [sx / w, sy / h]; clouds(g, w, h, .02, hz * .6, '#a07a9a', 11, .6, 20, S); clouds(g, w, h, .1, hz * .88, '#ffb989', 13, .8, 10, S); clouds(g, w, h, hz * .5, hz * .97, '#ffe6b4', 7, .55, 8, S); rays(g, w, h, sx, sy, 'rgba(255,214,150,1)', .16);
  glow(g, sx, sy, w * 1.05, 'rgba(255,160,80,1)', .8); glow(g, sx, sy, w * .4, 'rgba(255,225,160,1)', 1); g.fillStyle = '#fffbe9'; g.beginPath(); g.arc(sx, sy, w * .045, 0, TAU); g.fill();
};
const hills = (g, w, h, y, col, amp, f) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, y - amp * (.5 + .5 * Math.sin(x * f + y) * Math.sin(x * f * .37 + 2)) - R() * 3); g.lineTo(w, h); g.fill(); };
const flare = (g, w, h, sx, sy) => { for (const [k, r, c, a] of [[.35, .05, 'rgba(255,190,120,1)', .22], [.7, .025, 'rgba(160,255,200,1)', .2], [1.25, .09, 'rgba(255,140,120,1)', .16], [1.6, .04, 'rgba(150,180,255,1)', .22]]) { const x = sx + (w / 2 - sx) * k * 1.2, y = sy + (h / 2 - sy) * k * 1.2; g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = a; g.fillStyle = c; g.filter = 'blur(5px)'; g.beginPath(); g.arc(x, y, w * r, 0, TAU); g.fill(); g.restore(); } };

const P = {
  '01'(w = 1200, h = 1800) { // 석양의 운동장, 학사모를 치켜든 뒷모습
    const [c, g] = mk(w, h); sunset(g, w, h, .7, w * .66, h * .5); hills(g, w, h, h * .7, '#8c5a62', 70, .006);
    school(g, w * -.12, h * .715, w * .62, h * .12, ['#6e4450', '#4c3040'], '#c78a6a', .3); hills(g, w, h, h * .725, '#3f2c35', 26, .02);
    grass(g, w, h, h * .715, '#7a5a2c', '#120f0c', 3600);
    person(g, w * .43, h * .955, h * .56, { W: w, Ht: h, ra: 160, la: 22, hair: 'long', capOn: false, skirt: true, sway: .012, hold: (x, l, rr2) => { x.save(); x.translate(rr2[0], rr2[1]); x.scale(1, -1); cap(x, .02, -.03, .12, -.35, .34); x.restore(); x.save(); x.translate(l[0], l[1]); x.scale(1, -1); bouquet(x, -.005, -.05, .075, -.25); x.restore(); } });
    glow(g, w * .66, h * .5, w * .8, 'rgba(255,170,90,1)', .42); flare(g, w, h, w * .66, h * .5); finish(g, w, h); return c;
  },
  '02'(w = 1800, h = 1200) { // 다 같이 학사모 던지기
    const [c, g] = mk(w, h); sunset(g, w, h, .8, w * .5, h * .62); hills(g, w, h, h * .82, '#7b4c56', 60, .005); grass(g, w, h, h * .84, '#5b3f26', '#0f0b0a', 2400, .04);
    const hs = ['long', 'short', 'bob', 'short', 'pony', 'short', 'bun'];
    for (let i = 0; i < 7; i++) person(g, w * (.14 + i * .12), h * (.965 - (i % 2) * .035 - (i === 3 ? .05 : 0)), h * rr(.5, .56), { W: w, Ht: h, la: rr(148, 170), ra: rr(148, 170), hair: hs[i], capOn: false, skirt: i % 2 === 0, walk: rr(.02, .09), lean: rr(-.05, .05), hood: ['#c9a24a', '#b24a4a', '#e4dcc8'][i % 3], sway: rr(-.02, .02) });
    for (let i = 0; i < 9; i++) cap(g, w * (.1 + i * .1) + rr(-30, 30), h * rr(.07, .34), w * rr(.026, .042), rr(-.8, .8), rr(.2, .7));
    glow(g, w * .5, h * .62, w * .55, 'rgba(255,175,95,1)', .5); flare(g, w, h, w * .56, h * .3); finish(g, w, h); return c;
  },
  '03'(w = 1200, h = 1800) { // 오후 햇살이 드는 복도
    const [c, g] = mk(w, h), vx = w * .56, vy = h * .46; g.fillStyle = '#6a5140'; g.fillRect(0, 0, w, h);
    const q = (pts, f) => { g.fillStyle = f; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
    const T = (x, y, z) => [vx + (x - vx) * z, vy + (y - vy) * z];
    q([[0, 0], [w, 0], T(w, 0, .1), T(0, 0, .1)], lin(g, 0, 0, 0, vy, [[0, '#8f7256'], [1, '#e6c08c']]));
    q([[0, h], [w, h], T(w, h, .1), T(0, h, .1)], lin(g, 0, h, 0, vy, [[0, '#3d2716'], [.6, '#8b5b30'], [1, '#f2c27c']]));
    q([[0, 0], [0, h], T(0, h, .1), T(0, 0, .1)], lin(g, 0, 0, vx, 0, [[0, '#a98a68'], [1, '#f4d6a2']]));
    q([[w, 0], [w, h], T(w, h, .1), T(w, 0, .1)], lin(g, w, 0, vx, 0, [[0, '#4c382a'], [1, '#c99a66']]));
    glow(g, vx, vy, w * .4, 'rgba(255,240,205,1)', 1); q([T(0, 0, .1), T(w, 0, .1), T(w, h, .1), T(0, h, .1)], '#fff6df');
    const Z = i => 1 / (1 + i * .55);
    for (let i = 9; i >= 0; i--) {
      const z0 = Z(i + .1) * 1.35, z1 = Z(i + .78) * 1.35;
      q([T(0, h * .16, z0), T(0, h * .16, z1), T(0, h * .62, z1), T(0, h * .62, z0)], lin(g, 0, h * .1, 0, h * .7, [[0, '#fffbea'], [1, '#ffe3a6']]));
      const zm = (z0 + z1) / 2, a = T(0, h * .16, zm), b = T(0, h * .62, zm); g.strokeStyle = '#8f7050'; g.lineWidth = 16 * zm; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); const m0 = T(0, h * .36, z0), m1 = T(0, h * .36, z1); g.lineWidth = 10 * zm; g.beginPath(); g.moveTo(...m0); g.lineTo(...m1); g.stroke();
      g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = .8; g.filter = 'blur(3px)'; q([T(w * .16, h, z0), T(w * .16, h, z1), T(w * .78, h, z1 * .96), T(w * .78, h, z0 * .96)], lin(g, 0, 0, w, 0, [[0, '#ffd88f'], [1, 'rgba(255,170,80,.25)']])); g.restore();
      const d0 = Z(i + .2) * 1.35, d1 = Z(i + .62) * 1.35; q([T(w, h * .2, d0), T(w, h * .2, d1), T(w, h * .93, d1), T(w, h * .93, d0)], '#6b4526'); q([T(w, h * .27, d0 * .98), T(w, h * .27, d1 * 1.02), T(w, h * .45, d1 * 1.02), T(w, h * .45, d0 * .98)], '#e6c38f');
    }
    person(g, w * .55, h * .83, h * .43, { W: w, Ht: h, ground: false, la: 14, ra: 16, hair: 'pony', skirt: true, walk: .035, hold: (x, l, r) => { x.save(); x.translate(r[0], r[1]); x.scale(1, -1); bouquet(x, .01, .0, .06, 2.7); x.restore(); } });
    g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(40,18,8,.55)'; g.filter = 'blur(12px)'; q([[w * .5, h * .83], [w * .61, h * .83], [w * .84, h * .98], [w * .66, h * 1.0]], 'rgba(40,18,8,.6)'); g.restore();
    g.save(); g.globalCompositeOperation = 'screen'; g.filter = 'blur(26px)'; for (let i = 0; i < 4; i++) q([[0, h * (.12 + i * .1)], [0, h * (.2 + i * .1)], [w, h * (.72 + i * .11)], [w, h * (.6 + i * .11)]], 'rgba(255,205,130,.13)'); g.restore();
    finish(g, w, h, { vig: .55 }); return c;
  },
  '04'(w = 1200, h = 1800) { // 벚꽃길을 걷는 두 사람
    const [c, g] = mk(w, h); g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#c4d4e6'], [.4, '#ffe9dd'], [.62, '#fff1d8'], [1, '#b89a86']]); g.fillRect(0, 0, w, h);
    glow(g, w * .5, h * .5, w * .8, 'rgba(255,236,200,1)', .9);
    const pk = () => `hsl(${rr(338, 356)},${rr(55, 85)}%,${rr(76, 95)}%)`;
    for (let i = 5; i >= 0; i--) { const z = 1 / (1 + i * .5), y = h * (.6 + .24 * z); const [t, x] = mk(w, h); tree(x, w * (.5 - .56 * z), y, h * .62 * z + 90, `rgb(${70 + i * 16},${48 + i * 16},${50 + i * 16})`, pk, 1100); tree(x, w * (.5 + .56 * z), y, h * .62 * z + 90, `rgb(${70 + i * 16},${48 + i * 16},${50 + i * 16})`, pk, 1100); g.save(); g.filter = `blur(${i === 0 ? 5 : i * .8}px)`; g.globalAlpha = 1 - i * .07; g.drawImage(t, 0, 0); g.restore(); }
    g.fillStyle = lin(g, 0, h * .64, 0, h, [[0, '#f6dcc6'], [1, '#8b6e63']]); g.beginPath(); g.moveTo(w * .47, h * .645); g.lineTo(w * .53, h * .645); g.lineTo(w * 1.15, h); g.lineTo(w * -.15, h); g.fill();
    for (let i = 0; i < 1500; i++) { const k = R(), y = h * (.65 + .35 * k * k + .0), s = 2 + 9 * k * k; g.fillStyle = pk(); g.globalAlpha = rr(.4, .95); g.beginPath(); g.ellipse(R() * w, y, s, s * .45, R(), 0, TAU); g.fill(); } g.globalAlpha = 1;
    g.save(); g.filter = 'blur(14px)'; g.fillStyle = 'rgba(70,35,50,.5)'; g.beginPath(); g.ellipse(w * .5, h * .89, w * .27, h * .018, 0, 0, TAU); g.fill(); g.restore();
    person(g, w * .385, h * .885, h * .45, { W: w, Ht: h, la: 18, ra: 34, hair: 'long', skirt: true, walk: .03, rim: 'rgba(255,240,215,1)', gown: '#1c2340' });
    person(g, w * .61, h * .885, h * .48, { W: w, Ht: h, la: 32, ra: 14, hair: 'short', walk: -.03, rim: 'rgba(255,240,215,1)', gown: '#1c2340', hold: (x, l, r) => { x.save(); x.translate(r[0], r[1]); x.scale(1, -1); bouquet(x, 0, -.02, .06, 2.9); x.restore(); } });
    for (let i = 0; i < 130; i++) { const s = rr(3, 13); g.save(); g.filter = s > 9 ? 'blur(3px)' : 'none'; g.fillStyle = pk(); g.translate(R() * w, R() * h); g.rotate(R() * 6); g.beginPath(); g.ellipse(0, 0, s, s * .55, 0, 0, TAU); g.fill(); g.restore(); }
    glow(g, w * .5, h * .45, w * .9, 'rgba(255,225,190,1)', .3); finish(g, w, h, { warm: .06, vig: .28 }); return c;
  },
  '05'(w = 1200, h = 1800) { // 마지막 교실, 칠판
    const [c, g] = mk(w, h); g.fillStyle = lin(g, 0, 0, w, 0, [[0, '#d9b483'], [.6, '#9c7448'], [1, '#5b4028']]); g.fillRect(0, 0, w, h);
    g.fillStyle = '#7a5230'; g.fillRect(w * .1, h * .185, w * .95, h * .3); g.fillStyle = lin(g, w * .1, 0, w, 0, [[0, '#4d7a62'], [.4, '#2f5746'], [1, '#1d3a30']]); g.fillRect(w * .125, h * .197, w * .95, h * .275);
    g.save(); g.fillStyle = 'rgba(255,252,240,.93)'; g.font = F.pen(w * .15); g.translate(w * .2, h * .31); g.rotate(-.025); g.fillText('졸업 축하해!', 0, 0); g.font = F.pen(w * .078); g.fillStyle = 'rgba(255,214,150,.95)'; g.fillText('3학년 2반, 우리 꼭 다시 만나', w * .01, h * .062); g.fillStyle = 'rgba(255,190,200,.95)'; g.fillText('2027. 2. 12', w * .42, h * .115); g.restore();
    for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(230,245,235,${rr(.015, .06)})`; g.lineWidth = rr(8, 34); g.beginPath(); const y = h * rr(.2, .47); g.moveTo(w * rr(.13, .6), y); g.quadraticCurveTo(w * .7, y + rr(-60, 60), w * rr(.6, 1), y + rr(-30, 30)); g.stroke(); }
    g.fillStyle = lin(g, 0, h * .6, 0, h, [[0, '#a8743f'], [1, '#442a16']]); g.fillRect(0, h * .6, w, h * .4);
    const desk = (x, y, s) => { g.fillStyle = 'rgba(30,14,4,.4)'; g.save(); g.filter = 'blur(10px)'; g.beginPath(); g.ellipse(x + s * .3, y + s * .72, s * .75, s * .12, 0, 0, TAU); g.fill(); g.restore(); g.strokeStyle = '#4b4742'; g.lineWidth = s * .035; for (const k of [-.42, .42]) { g.beginPath(); g.moveTo(x + k * s, y); g.lineTo(x + k * s * 1.08, y + s * .7); g.stroke(); } g.fillStyle = '#6b4525'; g.fillRect(x - s * .5, y, s, s * .16); g.fillStyle = lin(g, x - s * .5, 0, x + s * .5, 0, [[0, '#ffdfa0'], [1, '#c08a4c']]); g.beginPath(); g.moveTo(x - s * .42, y - s * .2); g.lineTo(x + s * .42, y - s * .2); g.lineTo(x + s * .54, y + s * .03); g.lineTo(x - s * .54, y + s * .03); g.fill(); };
    for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const s = w * (.15 + r * .065); desk(w * .5 + (i - 1.5) * s * 1.55 + w * .04, h * (.6 + r * .095), s); }
    g.save(); g.translate(w * .43, h * .855); cap(g, 0, -30, w * .13, -.08, .33); g.restore(); bouquet(g, w * .71, h * .845, w * .085, 1.2);
    g.save(); g.globalCompositeOperation = 'screen'; g.filter = 'blur(20px)'; for (let i = 0; i < 4; i++) { g.fillStyle = lin(g, 0, 0, w, h * .6, [[0, 'rgba(255,220,150,.55)'], [1, 'rgba(255,180,90,.05)']]); g.beginPath(); g.moveTo(-40, h * (.02 + i * .13)); g.lineTo(-40, h * (.1 + i * .13)); g.lineTo(w, h * (.72 + i * .15)); g.lineTo(w, h * (.57 + i * .15)); g.fill(); } g.restore();
    glow(g, 0, h * .2, w * .9, 'rgba(255,225,165,1)', .75); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,240,205,${rr(.1, .55)})`; g.beginPath(); g.arc(R() * w, h * rr(.1, .85), rr(1, 3.4), 0, TAU); g.fill(); }
    finish(g, w, h, { vig: .5 }); return c;
  },
  '06'(w = 1800, h = 1200) { // 푸른 하늘과 학사모
    const [c, g] = mk(w, h); g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#2f77b8'], [.6, '#86bfe0'], [1, '#dcecef']]); g.fillRect(0, 0, w, h);
    clouds(g, w, h, .3, 1.1, '#ffffff', 15, .95, 10, [.85, .08]); clouds(g, w, h, -.1, .7, '#fffaf0', 5, .7, 22, [.85, .08]); rays(g, w, h, w * .85, h * .08, 'rgba(255,248,225,1)', .14); glow(g, w * .85, h * .08, w * .6, 'rgba(255,244,215,1)', .95);
    for (let i = 0; i < 15; i++) { const s = w * rr(.028, .085); g.save(); g.filter = s > w * .068 ? 'blur(4px)' : 'none'; cap(g, w * (.06 + (i * .37) % .92), h * (.1 + (i * .29) % .8), s, rr(-1.1, 1.1), rr(.2, .85), '#1a1b2a', ['#e0a93a', '#c94747', '#f0e8d6'][i % 3]); g.restore(); }
    flare(g, w, h, w * .85, h * .08); finish(g, w, h, { warm: .08, vig: .25 }); return c;
  },
  '07'(w = 1200, h = 1800) { // 꽃다발
    const [c, g] = mk(w, h); g.fillStyle = lin(g, 0, 0, w, h, [[0, '#6c7a4e'], [.5, '#c79a5c'], [1, '#3d3423']]); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const r = rr(30, 120); g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = rr(.08, .4); soft(g, R() * w, R() * h * .85, r, 6, ['#ffd48a', '#ffb27a', '#e6f0a8', '#fff0cc'][i % 4]); g.restore(); }
    g.save(); g.filter = 'blur(2px)'; g.fillStyle = '#151728'; g.beginPath(); g.moveTo(w * .02, h); g.quadraticCurveTo(w * .12, h * .72, w * .4, h * .68); g.lineTo(w * .66, h * .68); g.quadraticCurveTo(w * .95, h * .74, w, h); g.fill(); g.restore();
    bouquet(g, w * .5, h * .47, w * .43, .04); g.fillStyle = '#b57a5b'; for (let i = 0; i < 4; i++) { g.save(); g.translate(w * .5, h * (.775 + i * .021)); g.rotate(-.12); g.fillStyle = lin(g, 0, -20, 0, 24, [[0, '#dca27f'], [1, '#8f583f']]); g.beginPath(); g.ellipse(0, 0, w * .085, h * .013, 0, 0, TAU); g.fill(); g.restore(); }
    glow(g, w * .1, h * .05, w * 1.1, 'rgba(255,205,130,1)', .75); finish(g, w, h, { vig: .5 }); return c;
  },
  '08'(w = 1200, h = 1800) { // 학교를 바라보는 셋
    const [c, g] = mk(w, h); g.fillStyle = lin(g, 0, 0, 0, h * .7, [[0, '#6fa3c8'], [.6, '#cfdfe0'], [1, '#ffe7bd']]); g.fillRect(0, 0, w, h); clouds(g, w, h, .0, .46, '#ffffff', 14, .92, 10, [.9, .22]); glow(g, w * .9, h * .22, w * .9, 'rgba(255,225,165,1)', .9);
    school(g, w * .02, h * .62, w * .96, h * .2, ['#b5694c', '#8b4a38'], '#5f7f92', .12); for (let i = 0; i < 6; i++) tree(g, w * (i * .2), h * .635, h * .15, '#4a382a', () => `hsl(${rr(60, 95)},${rr(28, 45)}%,${rr(28, 50)}%)`, 320);
    grass(g, w, h, h * .62, '#a9a052', '#2d3216', 3200);
    const o = { W: w, Ht: h, rim: 'rgba(255,232,185,1)', gown: '#191d38' }; person(g, w * .24, h * .95, h * .46, { ...o, la: 14, ra: 78, hair: 'bob', skirt: true }); person(g, w * .76, h * .95, h * .465, { ...o, la: 78, ra: 150, hair: 'long', skirt: true, hood: '#b24a4a' }); person(g, w * .5, h * .955, h * .5, { ...o, la: 80, ra: 80, hair: 'short' });
    glow(g, w * .95, h * .2, w * .9, 'rgba(255,215,150,1)', .35); flare(g, w, h, w * .95, h * .16); finish(g, w, h, { vig: .3 }); return c;
  },
  '09'(w = 1800, h = 1200) { // 졸업식 날 교정
    const [c, g] = mk(w, h); g.fillStyle = lin(g, 0, 0, 0, h * .7, [[0, '#7fb0d2'], [1, '#fdeccb']]); g.fillRect(0, 0, w, h); clouds(g, w, h, .0, .46, '#fff', 14, .92, 10, [.85, .1]);
    school(g, w * .08, h * .72, w * .84, h * .4, ['#c98260', '#9a5842'], '#6b8ea2', .1);
    g.fillStyle = '#b8323a'; g.fillRect(w * .16, h * .335, w * .68, h * .07); g.fillStyle = '#fff6e2'; g.font = F.serif(h * .046); g.textAlign = 'center'; g.fillText('제 38 회   졸 업 식   ·   축 하 합 니 다', w * .5, h * .386); g.textAlign = 'left';
    tree(g, w * .03, h * .76, h * .62, '#4c382c', () => `hsl(${rr(338, 354)},70%,${rr(78, 94)}%)`, 1700); tree(g, w * .97, h * .76, h * .62, '#4c382c', () => `hsl(${rr(338, 354)},70%,${rr(78, 94)}%)`, 1700);
    g.fillStyle = lin(g, 0, h * .72, 0, h, [[0, '#d9bd94'], [1, '#7b6048']]); g.fillRect(0, h * .72, w, h * .28);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 13; i++) person(g, w * (.06 + i * .073) + rr(-20, 20), h * (.79 + r * .09), h * (.17 + r * .055), { W: w, Ht: h, la: rr(8, 30), ra: R() < .2 ? 150 : rr(8, 30), hair: ['short', 'long', 'bob', 'pony'][R() * 4 | 0], skirt: R() < .5, rim: 'rgba(255,236,200,1)', rimA: .7, hood: ['#c9a24a', '#b24a4a', '#e4dcc8'][R() * 3 | 0] });
    glow(g, w * .85, h * .1, w * .7, 'rgba(255,230,180,1)', .6); finish(g, w, h, { vig: .3 }); return c;
  },
  '10'(w = 1200, h = 1800) { // 하늘로 뻗은 졸업장
    const [c, g] = mk(w, h); g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#4a83b4'], [.55, '#f0c79c'], [1, '#ffd58d']]); g.fillRect(0, 0, w, h); clouds(g, w, h, .02, .95, '#fff1dc', 15, .85, 12, [.62, .3]); glow(g, w * .62, h * .3, w * .95, 'rgba(255,225,150,1)', 1); rays(g, w, h, w * .62, h * .3, 'rgba(255,236,190,1)', .24);
    const [t, x] = mk(w, h); x.lineCap = 'round';
    x.fillStyle = lin(x, w * .2, 0, w * .75, 0, [[0, '#0f1122'], [.6, '#2a2e50'], [1, '#12142a']]); x.beginPath(); x.moveTo(w * .08, h * 1.02); x.bezierCurveTo(w * .2, h * .84, w * .24, h * .78, w * .33, h * .64); x.lineTo(w * .62, h * .7); x.bezierCurveTo(w * .66, h * .85, w * .62, h * .95, w * .62, h * 1.02); x.fill();
    for (let i = 0; i < 6; i++) { x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 7; x.beginPath(); x.moveTo(w * (.37 + i * .04), h * .67); x.quadraticCurveTo(w * (.33 + i * .05), h * .85, w * (.2 + i * .07), h); x.stroke(); }
    x.strokeStyle = lin(x, w * .4, 0, w * .56, 0, [[0, '#c98d6b'], [1, '#8c553d']]); x.lineWidth = w * .1; x.beginPath(); x.moveTo(w * .475, h * .67); x.lineTo(w * .5, h * .46); x.stroke();
    x.save(); x.translate(w * .5, h * .4); x.rotate(-.5); x.fillStyle = lin(x, 0, -70, 0, 70, [[0, '#fff9ea'], [.5, '#f0e0bf'], [1, '#b99d70']]); x.fillRect(-w * .36, -h * .034, w * .72, h * .068); x.fillStyle = '#e2cfa8'; x.beginPath(); x.ellipse(w * .36, 0, w * .018, h * .034, 0, 0, TAU); x.fill(); x.fillStyle = '#b3303c'; x.fillRect(-w * .16, -h * .035, w * .05, h * .07); x.beginPath(); x.moveTo(-w * .14, h * .03); x.lineTo(-w * .2, h * .12); x.lineTo(-w * .14, h * .105); x.lineTo(-w * .1, h * .125); x.lineTo(-w * .12, h * .03); x.fill(); x.restore();
    x.save(); x.translate(w * .505, h * .425); x.rotate(-.5); for (let i = 0; i < 4; i++) { x.fillStyle = lin(x, 0, -h * .05, 0, h * .05, [[0, '#dca27e'], [1, '#94593f']]); x.beginPath(); x.ellipse(w * (-.052 + i * .036), -h * .004, w * .019, h * .043, 0, 0, TAU); x.fill(); } x.restore();
    g.drawImage(t, 0, 0); glow(g, w * .62, h * .3, w * .9, 'rgba(255,215,140,1)', .45); flare(g, w, h, w * .62, h * .2);
    for (let i = 0; i < 120; i++) { g.save(); g.translate(R() * w, R() * h); g.rotate(R() * 6); g.fillStyle = `hsl(${[45, 350, 28, 200][i % 4]},85%,${rr(65, 85)}%)`; const s = rr(4, 15); g.filter = s > 11 ? 'blur(3px)' : 'none'; g.fillRect(0, 0, s, s * .55); g.restore(); }
    finish(g, w, h, { vig: .3 }); return c;
  },
  '11'(w = 1200, h = 1800) { // 졸업식 날 밤, 불꽃
    const [c, g] = mk(w, h); g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#0a0f2a'], [.6, '#2b2350'], [1, '#6a3b52']]); g.fillRect(0, 0, w, h);
    const fw = (x, y, r, hue) => { for (let i = 0; i < 100; i++) { const a = i / 100 * TAU + rr(-.03, .03), L = r * rr(.75, 1.04); g.save(); g.globalCompositeOperation = 'screen'; g.strokeStyle = lin(g, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L + r * .1, [[0, `hsla(${hue},90%,85%,0)`], [.4, `hsla(${hue},95%,72%,.5)`], [1, `hsla(${hue + 15},100%,88%,1)`]]); g.lineWidth = rr(1.5, 4); g.beginPath(); g.moveTo(x + Math.cos(a) * r * .1, y + Math.sin(a) * r * .1); g.quadraticCurveTo(x + Math.cos(a) * L * .7, y + Math.sin(a) * L * .7, x + Math.cos(a) * L, y + Math.sin(a) * L + r * .1); g.stroke(); g.restore(); } glow(g, x, y, r * 1.6, `hsla(${hue},90%,65%,1)`, .5); };
    fw(w * .33, h * .22, w * .33, 38); fw(w * .75, h * .33, w * .26, 345); fw(w * .58, h * .1, w * .17, 200);
    for (let i = 0; i < 170; i++) { g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = rr(.2, .8); soft(g, R() * w, h * rr(.6, .72), rr(4, 20), 4, ['#ffc56e', '#ff9068', '#ffe9b8', '#8fb8ff'][i % 4]); g.restore(); }
    grass(g, w, h, h * .73, '#2a1d2c', '#07060b', 1600); const o = { W: w, Ht: h, rim: 'rgba(255,190,130,1)', gown: '#12142a' };
    person(g, w * .36, h * .96, h * .43, { ...o, la: 16, ra: 60, hair: 'long', skirt: true }); person(g, w * .63, h * .96, h * .46, { ...o, la: 62, ra: 155, hair: 'short' });
    finish(g, w, h, { vig: .4, grain: 13 }); return c;
  },
  '12'(w = 1800, h = 1200) { // 노을 앞에 나란히
    const [c, g] = mk(w, h); sunset(g, w, h, .74, w * .5, h * .56); hills(g, w, h, h * .74, '#a0666a', 50, .004); hills(g, w, h, h * .77, '#6a4450', 40, .009); grass(g, w, h, h * .77, '#69492b', '#0e0a09', 3000, .05);
    const hs = ['bob', 'short', 'long', 'short', 'pony', 'short', 'long', 'short', 'bun'];
    for (let i = 0; i < 9; i++) person(g, w * (.1 + i * .1), h * .955 + rr(-6, 6), h * rr(.5, .565), { W: w, Ht: h, la: i === 0 ? 150 : 76, ra: i === 8 ? 150 : 76, hair: hs[i], skirt: i % 2 === 0, hood: ['#c9a24a', '#b24a4a', '#e4dcc8'][i % 3], lean: rr(-.02, .02) });
    glow(g, w * .5, h * .56, w * .6, 'rgba(255,180,100,1)', .5); flare(g, w, h, w * .6, h * .25); finish(g, w, h); return c;
  },
};
export const DEMO = Object.keys(P).sort();
export const paint = id => { seed = 1000 + Number(id) * 77; return P[id](); };
