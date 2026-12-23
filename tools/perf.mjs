// node tools/perf.mjs → 장면별 만들기·첫 그리기·한 프레임 시간(ms)을 잰다. 앞뒤를 같은 조건에서 비교하는 용도
import { launch } from './pw.mjs'; import { execSync } from 'child_process'; import { createServer } from 'http'; import { readFile } from 'fs/promises';
const src = process.env.SRC ?? 'src';
execSync(`npx esbuild ${src}/dev.js --bundle --define:TALL=${!!process.env.TALL} --format=esm --outfile=.shots/dev.bundle.js --log-level=error`, { stdio: 'inherit' });
const type = { html: 'text/html', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', woff2: 'font/woff2' };
const srv = createServer(async (q, r) => { try { const f = '.' + decodeURIComponent(q.url.split('?')[0]), d = await readFile(f); r.setHeader('content-type', type[f.split('.').pop()] ?? 'application/octet-stream'); r.end(d); } catch { r.statusCode = 404; r.end(); } }); await new Promise(f => srv.listen(0, '127.0.0.1', f));
const b = await launch(), p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.stack)); p.on('console', m => m.type() === 'error' && console.log('ERR', m.text().slice(0, 800)));
await p.goto(`http://127.0.0.1:${srv.address().port}/tools/dev.html?taps=${process.env.TAPS ?? 48}`); await p.waitForFunction(() => window.boot);
const out = await p.evaluate(async () => {
  const t0 = performance.now(); window.TAPS = new URLSearchParams(location.search).get('taps') | 0; await boot(); const load = performance.now() - t0, gl = film.r.getContext(), px = new Uint8Array(4), fin = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const med = a => a.sort((x, y) => x - y)[a.length >> 1], rows = [];
  for (const s of SCENES) {
    let t = performance.now(); film.build(s.id); const make = performance.now() - t; t = performance.now(); film.still(s.id, { w: 1280, h: 720, sub: 1, taps: 28 }); fin(); const first = performance.now() - t;
    const time = (opt, n) => { film.still(s.id, opt); fin(); const a = [], cpu = []; for (let i = 0; i < n; i++) { const T = s.start + s.len * (i + .5) / n; const t = performance.now(); film.render(T, opt); cpu.push(performance.now() - t); fin(); a.push(performance.now() - t); } return [med(a), med(cpu)]; };
    const live = time({ w: 1280, h: 720, sub: 2, taps: 28 }, 24), save = time({ w: 1920, h: 1080, sub: 6, taps: window.TAPS }, 10); film.still(s.id, { w: 1280, h: 720, sub: 1, taps: 28 }); film.r.info.autoReset = false; film.r.info.reset(); film.frame(s, s.hold, s.start + s.hold, { w: 1280, h: 720, sub: 1, taps: 28 }); const c = film.r.info.render; film.r.info.autoReset = true;
    rows.push({ 장면: s.label, 만들기: +make.toFixed(0), 첫그림: +first.toFixed(0), 미리보기: +live[0].toFixed(1), 그중CPU: +live[1].toFixed(1), 저장1프레임: +save[0].toFixed(1), 드로콜: c.calls, 삼각형: c.triangles });
  } return { gpu: dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL), load: Math.round(load), rows, mem: film.r.info.memory, programs: film.r.info.programs.length };
});
console.log(out.gpu, '| 전체 준비', out.load + 'ms', '| 셰이더', out.programs, out.mem); console.table(out.rows); await b.close(); srv.close();
