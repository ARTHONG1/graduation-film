import { execSync } from 'child_process';
import { launch, URL0 } from './pw.mjs'; import { writeFileSync, mkdirSync } from 'fs';
execSync(`npx esbuild src/demo.js --bundle --define:TALL=${!!process.env.TALL} --format=esm --outfile=.shots/demo.bundle.js --log-level=error`, { stdio: 'inherit' });
mkdirSync('demo', { recursive: true });
const b = await launch(), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text()));
await p.goto(URL0 + 'tools/demo.html'); await p.waitForFunction(() => window.demoIds); const ids = process.argv.slice(2).length ? process.argv.slice(2) : await p.evaluate(() => demoIds);
for (const id of ids) { const d = await p.evaluate(i => makeDemo(i), id); writeFileSync(`demo/${id}.jpg`, Buffer.from(d.split(',')[1], 'base64')); }
await b.close(); console.log('baked', ids.join(' '));
