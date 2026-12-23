// node tools/ab.mjs → 한 페이지 안에서 설정을 번갈아 재서 다른 앱의 부하에 덜 흔들리게 비교하고, 기준 화면(24x64)과의 PSNR도 함께 낸다
import { launch } from './pw.mjs'; import { execSync } from 'child_process'; import { createServer } from 'http'; import { readFile } from 'fs/promises';
execSync(`npx esbuild src/dev.js --bundle --define:TALL=${!!process.env.TALL} --format=esm --outfile=.shots/dev.bundle.js --log-level=error`, { stdio: 'inherit' });
const type = { html: 'text/html', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', woff2: 'font/woff2' };
const srv = createServer(async (q, r) => { try { const f = '.' + decodeURIComponent(q.url.split('?')[0]), d = await readFile(f); r.setHeader('content-type', type[f.split('.').pop()] ?? 'application/octet-stream'); r.end(d); } catch { r.statusCode = 404; r.end(); } }); await new Promise(f => srv.listen(0, '127.0.0.1', f));
const b = await launch(), p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.stack)); p.on('console', m => m.type() === 'error' && console.log('ERR', m.text().slice(0, 800)));
await p.goto(`http://127.0.0.1:${srv.address().port}/tools/dev.html`); await p.waitForFunction(() => window.boot);
const cfgs = (process.argv.slice(2).length ? process.argv.slice(2) : ['6x32x4', '6x32x2', '6x32x0', '6x24x0', '4x32x2']).map(s => s.split('x').map(Number));
console.table(await p.evaluate(async cfgs => {
  await boot(); const gl = film.r.getContext(), px = new Uint8Array(4), fin = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), med = a => a.sort((x, y) => x - y)[a.length >> 1], rows = {}, W = 1920, H = 1080;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
  for (const s of SCENES) {
    const row = rows[s.label] = {}, t0 = s.hold, go = ([sub, taps, ms], t = t0) => { film.post.msaa = ms; film.frame(s, t, s.start + t, { w: W, h: H, sub, taps }, fx => { fx.grain = 0; fx.dust = 0; }); fin(); }, grab = q => { go(q); g.drawImage(film.canvas, 0, 0); return g.getImageData(0, 0, W, H).data; };
    const ref = grab([24, 64, 4]).slice(); for (const q of cfgs) { const d = grab(q); let e = 0; for (let i = 1; i < d.length; i += 4) e += (d[i] - ref[i]) ** 2; row[q.join('x') + ' dB'] = +(10 * Math.log10(65025 / Math.max(1e-9, e / W / H))).toFixed(1); }
    const T = cfgs.map(() => []); for (let n = 0; n < 9; n++) cfgs.forEach((q, i) => { go(q, s.len * (n + .4) / 9); const a = performance.now(); go(q, s.len * (n + .5) / 9); T[i].push(performance.now() - a); }); cfgs.forEach((q, i) => { row[q.join('x') + ' ms'] = +med(T[i]).toFixed(1); });
  } return rows;
}, cfgs)); await b.close(); srv.close();
