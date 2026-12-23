// node tools/layout-check.mjs → 장면마다 사진이 화면 안에 들어오는 비율과 글자의 명암비를 잰다 (사진 구성 4가지)
import { launch, URL0 } from './pw.mjs'; import { execSync } from 'child_process';
execSync(`npx esbuild src/dev.js --bundle --define:TALL=${!!process.env.TALL} --format=esm --outfile=.shots/dev.bundle.js --log-level=error`, { stdio: 'inherit' });
const b = await launch(), sets = { 섞어서: undefined, 세로만: [1, 3, 4, 5, 7], 가로만: [2, 6, 9, 12], 한장: [3] };
for (const [name, only] of Object.entries(sets)) {
  const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.stack)); p.on('console', m => m.type() === 'error' && console.log('ERR', m.text().slice(0, 500)));
  await p.goto(URL0 + 'tools/dev.html'); await p.waitForFunction(() => window.boot); await p.evaluate(o => boot(o), only); console.log('\n== ' + name);
  const out = await p.evaluate(TALL => {
    const W = TALL ? 540 : 960, H = TALL ? 960 : 540, opt = { w: W, h: H, sub: 1, taps: 24 }, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
    const grab = () => { g.drawImage(film.canvas, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; };
    const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, L = (d, i) => .2126 * lin(d[i]) + .7152 * lin(d[i + 1]) + .0722 * lin(d[i + 2]), q = (a, k) => a.sort((x, y) => x - y)[Math.min(a.length - 1, a.length * k | 0)];
    return SCENES.map(s => {
      const pl = film.plate(s.id, opt), prints = pl.prints.map(r => { let n = 0; for (let i = 0; i < 400; i++) { const x = ((i % 20) + .5) / 20 - .5, y = ((i / 20 | 0) + .5) / 20 - .5, X = r.cx + x * r.w * Math.cos(r.rot) - y * r.h * Math.sin(r.rot), Y = r.cy + x * r.w * Math.sin(r.rot) + y * r.h * Math.cos(r.rot); if (X >= 0 && X <= W * 2 && Y >= 0 && Y <= H * 2) n++; } return Math.round(n / 4) + '%(' + Math.round(r.w) + '×' + Math.round(r.h) + ')'; });
      const T = film.active.find(a => a.id === s.id).at + s.hold; film.still(s.id, opt); const a = grab(); let hi = 0, lo = 0; for (let i = 0; i < a.length; i += 4) { const v = a[i] * .2126 + a[i + 1] * .7152 + a[i + 2] * .0722; if (v > 243) hi++; if (v < 12) lo++; }
      const texts = pl.texts.filter(t => t.s).map(t => { const x0 = Math.max(0, t.x / 2 | 0), y0 = Math.max(0, t.y / 2 | 0), x1 = Math.min(W, (t.x + t.w) / 2 | 0), y1 = Math.min(H, (t.y + t.h) / 2 | 0), v = []; for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x++) v.push(L(a, (y * W + x) * 4)); if (!v.length) return t.s.slice(0, 8) + ' 화면밖'; const cut = t.x < 0 || t.y < 0 || t.x + t.w > W * 2 || t.y + t.h > H * 2 ? ' 자리가 화면을 넘음' : ''; const lo = q(v, .3), hi = q(v, .985), bright = parseInt((t.color ?? 'FFFFFF').slice(0, 2), 16) > 100, k = bright ? (hi + .05) / (lo + .05) : (q(v, .7) + .05) / (q(v, .015) + .05); return `${t.s.slice(0, 8).replace(/\n/g, ' ')} ${k.toFixed(1)}:1${cut}`; });
      return `${s.label.padEnd(6)} 밝은날림 ${(hi / W / H * 100).toFixed(1)}% 검정뭉침 ${(lo / W / H * 100).toFixed(1)}% | 사진 ${prints.join(' ') || '-'} | 글자 ${texts.join(', ') || '-'}`;
    });
  }, !!process.env.TALL); console.log(out.join('\n')); await p.close();
}
await b.close();
