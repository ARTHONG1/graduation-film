// 첫 화면: 가로와 세로 가운데 하나를 고른다. 가로 필름은 옆으로, 세로 필름은 아래로 감긴다
import { paint, forgetDemo } from './demo.js';
import { mk, drawCover, inOut, clamp } from './util.js';
import { script, inked, F } from './glyph.js';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, STEP = 2.5; // 네 박자에 한 칸
const rest = () => new Promise(r => setTimeout(r, 30));

// 간판 글씨
{
  const g = inked($('sign').getContext('2d')), z = 1480 / script(g, '졸업 필름', 100).width * 100, word = script(g, '졸업 필름', z); $('sign').height = Math.ceil(z * 1.16); g.fillStyle = '#fff3dc';
  let at = 0; const ink = () => { const to = calm ? 1.001 : at + .016; word.draw(g, 20, z * .9, at * word.total, Math.min(1.001, to) * word.total); at = to; if (at < 1) requestAnimationFrame(ink); }; ink();
}

// 필름 한 줄. along: 감기는 방향의 화면 길이, across: 필름 폭
function reel(canvas, codes, tall) {
  const W = tall ? 540 : 960, H = tall ? 960 : 540, g = canvas.getContext('2d'); canvas.width = W; canvas.height = H;
  const along = tall ? H : W, across = tall ? W : H, edge = tall ? 62 : 58, gap = 22, size = tall ? 640 : 700, pitch = size + gap, hole = pitch / 8, shots = codes.map(() => null);
  const box = (a, b, la, lb) => tall ? [b, a, lb, la] : [a, b, la, lb]; // 감기는 방향 기준 좌표를 화면 좌표로
  const draw = t => {
    const n = Math.floor(t / STEP), move = (n + inOut(clamp((t / STEP - n) * 2.6 - 1.6))) * pitch, from = (along - size) / 2; g.fillStyle = '#1c0d07'; g.fillRect(0, 0, W, H);
    const flow = tall ? 1 : -1; // 세로는 아래로, 가로는 왼쪽으로
    for (let i = -2; i <= 2; i++) {
      const k = i - flow * n, a = from + k * pitch + flow * move; if (a > along || a + size < 0) continue; const q = ((k % codes.length) + codes.length) % codes.length, s = shots[q], [x, y, w, h] = box(a, edge, size, across - edge * 2);
      g.save(); g.beginPath(); g.roundRect(x, y, w, h, 10); g.clip(); g.fillStyle = '#2b1a10'; g.fillRect(x, y, w, h);
      if (s) { g.globalAlpha = calm ? 1 : clamp((performance.now() - s.at) / 700); drawCover(g, s, x, y, w, h); } g.restore();
      for (let j = 0; j < 8; j++) for (const b of [14, across - 14 - 30]) { g.fillStyle = '#0b0705'; g.beginPath(); g.roundRect(...box(a + (j + .5) * hole - 12, b, 24, 30), 6); g.fill(); }
    }
  };
  return { draw, put: (i, s) => { shots[i] = s; }, codes, order: [0, codes.length - 1, ...codes.keys()].filter((v, i, l) => l.indexOf(v) === i) };
}
const reels = [reel($('wideFilm'), ['02', '06', '09', '12'], false), reel($('tallFilm'), ['03', '01', '05', '07'], true)], t0 = performance.now();
const tick = () => { const t = calm ? 0 : (performance.now() - t0) / 1000; reels.forEach(r => r.draw(t)); }, loop = () => { if (!document.hidden) tick(); requestAnimationFrame(loop); };
tick(); if (!calm) requestAnimationFrame(loop);
(async () => {
  for (let n = 0; n < 4; n++) for (const r of reels) { await rest(); const i = r.order[n], big = paint(r.codes[i]), k = 900 / Math.max(big.width, big.height), [c, g] = mk(Math.round(big.width * k), Math.round(big.height * k)); g.drawImage(big, 0, 0, c.width, c.height); r.put(i, { canvas: c, aspect: c.width / c.height, fx: .5, fy: .42, at: performance.now() }); if (calm) tick(); }
  forgetDemo?.(); document.documentElement.dataset.ready = '1';
})();
