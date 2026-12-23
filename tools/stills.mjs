// node tools/stills.mjs 1.2 3.4 ... → .shots/ 에 해당 시각의 정지 화면과 시트 저장
import { launch, URL0 } from './pw.mjs'; import { writeFileSync } from 'fs'; import { execSync } from 'child_process';
execSync('npx esbuild src/dev.js --bundle --format=esm --outfile=.shots/dev.bundle.js --log-level=error', { stdio: 'inherit' });
const ts = process.argv.slice(2).map(Number), b = await launch(), p = await b.newPage(); let errs = 0; p.on('pageerror', e => console.log('PAGEERR', e.stack)); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && errs++ < 12) console.log(m.type(), m.text().slice(0, 900)); });
await p.goto(URL0 + 'tools/dev.html'); await p.waitForFunction(() => window.boot); let t0 = Date.now(); console.log('비율', (await p.evaluate(o => boot(o), process.env.ONLY?.split(',').map(Number))).join(' ')); console.log('load ms', Date.now() - t0);
const names = []; for (const t of ts) { t0 = Date.now(); const d = await p.evaluate(t => shot(t, { w: 960, h: 540, sub: 4, taps: 40 }), t); const n = `.shots/f_${t.toFixed(2).padStart(5, '0')}.jpg`; writeFileSync(n, Buffer.from(d.split(',')[1], 'base64')); names.push(n); }
await b.close(); for (const n of names) console.log(n, execSync(`ffmpeg -v error -i ${n} -vf signalstats,metadata=print:file=- -f null - | grep -E 'YAVG|YMIN|YMAX|SATAVG' | cut -d. -f3- | tr '\\n' ' '`).toString());
