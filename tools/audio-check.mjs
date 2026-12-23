// node tools/audio-check.mjs → 합성 음악을 .shots/audio.wav 로 저장하고 음량을 점검
import { launch, URL0 } from './pw.mjs'; import { writeFileSync } from 'fs'; import { execSync } from 'child_process';
writeFileSync('.shots/audio-entry.js', `import { renderAudio } from '../src/audio.js'; window.go = async () => { const t = performance.now(), b = await renderAudio(), ms = performance.now() - t, L = b.getChannelData(0), R = b.getChannelData(1), o = new Int16Array(L.length * 2); let bad = 0; for (let i = 0; i < L.length; i++) { if (!Number.isFinite(L[i] + R[i])) bad++; o[i * 2] = L[i] * 32767; o[i * 2 + 1] = R[i] * 32767; } const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32766) s += btoa(String.fromCharCode(...u.subarray(i, i + 32766))); return { ms, bad, dur: b.duration, sr: b.sampleRate, s }; };`);
execSync('npx esbuild .shots/audio-entry.js --bundle --format=esm --outfile=.shots/audio.bundle.js --log-level=error', { stdio: 'inherit' });
writeFileSync('.shots/audio.html', '<!doctype html><meta charset=utf-8><link rel=icon href="data:,"><script type=module src="audio.bundle.js"></script>');
const b = await launch(), p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.stack)); p.on('console', m => m.type() === 'error' && console.log(m.text()));
await p.goto(URL0 + '.shots/audio.html'); await p.waitForFunction(() => window.go); const r = await p.evaluate(() => go()); await b.close();
writeFileSync('.shots/audio.raw', Buffer.from(r.s, 'base64')); console.log({ ms: Math.round(r.ms), nonFinite: r.bad, dur: r.dur, sr: r.sr });
execSync('ffmpeg -v error -y -f s16le -ar 48000 -ac 2 -i .shots/audio.raw .shots/audio.wav && rm .shots/audio.raw');
console.log(execSync('ffmpeg -hide_banner -i .shots/audio.wav -af ebur128=peak=true -f null - 2>&1 | tail -14').toString());
// 장면 구간별 RMS
for (const [n, a, d] of [['camera', 0, 7.5], ['title', 7.5, 5], ['strip', 12.5, 7.5], ['darkroom', 20, 7.5], ['cuts', 27.5, 7.5], ['table', 35, 7.5], ['line', 42.5, 5], ['letter', 47.5, 10], ['finale', 57.5, 8], ['tail', 65.5, 2]]) console.log(n.padEnd(9), execSync(`ffmpeg -hide_banner -ss ${a} -t ${d} -i .shots/audio.wav -af volumedetect -f null - 2>&1 | grep -E 'mean_volume|max_volume' | sed 's/.*] //' | tr '\\n' ' '`).toString());
