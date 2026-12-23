// node tools/mp4-check.mjs [상황 이름…] → 인코더 오류를 일부러 일으켜 재시도를 점검하고, 저장된 MP4를 화면과 견주고 끝까지 재생한다
import { launch } from './pw.mjs'; import { pathToFileURL } from 'url'; import { execFileSync, spawnSync } from 'child_process'; import { statSync } from 'fs';

// 64x36칸으로 나눠 칸마다 모든 픽셀을 평균한다. 단순 축소는 필름 입자가 그대로 남아 비교가 흔들린다
const TINY = () => { window.__tiny = s => {
  const W = s.displayWidth || s.videoWidth || s.width, H = s.displayHeight || s.videoHeight || s.height, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(s, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data, out = new Array(64 * 36 * 3).fill(0), n = new Array(64 * 36).fill(0);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const k = Math.floor(y * 36 / H) * 64 + Math.floor(x * 64 / W); n[k]++; for (let q = 0; q < 3; q++) out[k * 3 + q] += d[i + q]; }
  return out.map((v, i) => v / n[Math.floor(i / 3)]);
}; };
// 브라우저의 VideoEncoder를 감싸 고장을 흉내 낸다
const FAULT = mode => {
  const Real = window.VideoEncoder; window.__log = []; window.__fault = mode; window.__want = []; window.__src = {};
  window.VideoEncoder = class {
    static isConfigSupported(c) { return Real.isConfigSupported(c); }
    constructor(o) { this.o = o; this.n = 0; this.r = new Real({ output: (...a) => { if (window.__fault !== 'silent' || this.c?.hardwareAcceleration === 'prefer-software') o.output(...a); }, error: e => o.error(e) }); }
    get state() { return this.r.state; } get encodeQueueSize() { return this.r.encodeQueueSize; }
    addEventListener(...a) { this.r.addEventListener(...a); } removeEventListener(...a) { this.r.removeEventListener(...a); } set ondequeue(f) { this.r.ondequeue = f; }
    configure(c) { this.c = c; this.r.configure(c); } reset() { this.r.reset(); } close() { if (this.r.state !== 'closed') this.r.close(); }
    flush() { return window.__fault === 'hang' && this.c.hardwareAcceleration !== 'prefer-software' ? new Promise(() => {}) : this.r.flush(); }
    encode(f, opt) {
      const m = window.__fault, soft = this.c.hardwareAcceleration === 'prefer-software', raw = f.format === 'I420', i = this.n++; if (!i) window.__log.push(`${this.c.codec} ${this.c.hardwareAcceleration} ${f.format} ${this.c.width}x${this.c.height}`);
      const k = Math.round(f.timestamp / 1e6 * 24); if (window.__want.includes(k)) window.__src[k] = window.__tiny(f); // 인코더에 넣은 원본 프레임
      const bad = m === 'all' || (m === 'hw' && !soft) || (m === 'canvas' && !raw) || (m === 'middle' && !soft && i >= 60) || (m === 'avc' && this.c.codec.startsWith('avc'));
      if (bad) { this.r.close(); setTimeout(() => this.o.error(new DOMException('Unexpected frame format.', 'EncodingError'))); return; }
      if (m === 'black' && !soft) { const c = new OffscreenCanvas(this.c.width, this.c.height); c.getContext('2d').fillRect(0, 0, c.width, c.height); const v = new VideoFrame(c, { timestamp: f.timestamp, duration: f.duration }); this.r.encode(v, opt); v.close(); return; }
      this.r.encode(f, opt);
    }
  };
};
const PAGE = process.env.FILE ?? '졸업필름.html', TALL = PAGE.normalize('NFC').includes('세로') || PAGE.includes('tall'), LONG = TALL ? 55 : 67.5; // FILE=졸업필름_세로.html 이면 세로판을 시험한다
// [고장, 화질, 길이, 기대하는 방식, 하려는 일]
const CASES = {
  normal5: ['', 1080, 5, 'avc/no-preference/canvas'], normal5_720: ['', 720, 5, 'avc/no-preference/canvas'],
  hw5: ['hw', 1080, 5, 'avc/prefer-software/canvas'], canvas5: ['canvas', 1080, 5, 'avc/prefer-software/pixels'], middle5: ['middle', 1080, 5, 'avc/prefer-software/canvas'],
  silent5: ['silent', 1080, 5, 'avc/prefer-software/canvas'], black5: ['black', 1080, 5, 'avc/prefer-software/canvas'], hang5: ['hang', 1080, 5, 'avc/prefer-software/canvas'], avc5: ['avc', 1080, 5, null],
  all: ['all', 1080, 5, null, 'fail'], cancel: ['', 1080, 5, null, 'cancel'], gpu: ['', 1080, 5, null, 'gpu'],
  normal67: ['', 1080, LONG, 'avc/no-preference/canvas'], normal67_720: ['', 720, LONG, 'avc/no-preference/canvas'], hw67: ['hw', 1080, LONG, 'avc/prefer-software/canvas'], canvas67: ['canvas', 1080, LONG, 'avc/prefer-software/pixels'],
};
const AT = secs => secs === 5 ? [['title', 1], ['title', 2.5], ['title', 3.8]] : TALL ? [['camera', 1.5], ['title', 8.6], ['strip', 13.2], ['darkroom', 18.8], ['cuts', 22.3], ['table', 31.8], ['line', 35.6], ['letter', 43.6], ['finale', 48], ['finale', 53.6]] : [['camera', 1.5], ['camera', 5.2], ['title', 11], ['strip', 18.7], ['darkroom', 26.5], ['cuts', 34.3], ['table', 41.5], ['line', 45.1], ['letter', 56.3], ['finale', 60], ['finale', 66.3], ['finale', 67.3]]; // 전환과 끝의 페이드를 피한, 장면이 머무는 순간
const want = process.argv.slice(2), names = want.length ? want : Object.keys(CASES), b = await launch(); let fails = 0;
const ok = (n, v, x = '') => { if (!v) fails++; console.log(v ? '  통과' : '  실패!!', n, x); };
const mean = a => a.reduce((n, x) => n + x, 0) / a.length, corr = (a, b) => { const p = mean(a), q = mean(b); let n = 0, u = 0, v = 0; a.forEach((x, i) => { n += (x - p) * (b[i] - q); u += (x - p) ** 2; v += (b[i] - q) ** 2; }); return n / Math.sqrt(u * v); };
const level = (f, from, len) => { const s = spawnSync('ffmpeg', ['-ss', String(from), '-t', String(len), '-i', f, '-vn', '-af', 'volumedetect', '-f', 'null', '-']).stderr.toString(); return +(s.match(/mean_volume: (-?[\d.]+)/)?.[1] ?? -99); };

for (const name of names) {
  const [fault, height, secs, way, act] = CASES[name]; console.log(`\n[${name}] 고장=${fault || '없음'} ${height}p ${secs}초`);
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), p = await ctx.newPage(), $e = (f, a) => p.evaluate(f, a);
  p.on('pageerror', e => { ok('페이지 오류 없음', false, e.message); }); p.on('dialog', d => d.accept()); await p.addInitScript(() => { delete window.showSaveFilePicker; }); await p.addInitScript(TINY); await p.addInitScript(FAULT, fault);
  await p.goto(/^https?:/.test(PAGE) ? PAGE : pathToFileURL(PAGE).href); await p.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 180000 }); await p.click('#make'); await p.waitForFunction(() => !stage.classList.contains('hero') && !document.documentElement.classList.contains('enter'));
  if (secs === 5) for (const id of ['camera', 'strip', 'darkroom', 'cuts', 'table', 'line', 'letter', 'finale']) { await p.click(`[data-id=${id}]`); await p.click('#skip'); }
  await p.click('[data-id=title]'); await p.fill('#f_name', '저장시험'); await p.waitForTimeout(1200); await p.selectOption('#size', String(height));

  if (act === 'fail' || act === 'cancel' || act === 'gpu') {
    await p.click('#mp4');
    if (act !== 'fail') await p.waitForFunction(() => /[1-9]%/.test(waitText.textContent), null, { timeout: 120000 });
    if (act === 'cancel') await p.click('#stop'); if (act === 'gpu') await $e(() => view.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await p.waitForFunction(g => g ? /돌아오지 않아/.test(note.textContent) : !mp4.disabled, act === 'gpu', { timeout: 180000 }); const n = await $e(() => note.textContent); console.log('  안내:', n); console.log('  시도:', await $e(() => __log));
    ok('안내가 상황에 맞음', { fail: /인코더가 .*가지 방식 모두.*720p.*그대로.*Unexpected frame format/, cancel: /^저장을 취소했어요/, gpu: /그래픽 장치가 돌아오지 않아.*HTML로 저장/ }[act].test(n)); ok('편집 내용 유지', await $e(() => f_name.value === '저장시험'));
    if (act === 'cancel') ok('취소는 재시도하지 않음', await $e(() => __log.length <= 2));
    await $e(() => { __fault = ''; }); const btn = act === 'gpu' ? '#html' : '#mp4', [d] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click(btn)]), f = `.shots/mp4_${name}_again.${act === 'gpu' ? 'html' : 'mp4'}`; await d.saveAs(f); ok(act === 'gpu' ? '중단 뒤 HTML 저장' : '바로 다시 저장', statSync(f).size > 1e6, (statSync(f).size / 1e6).toFixed(1) + 'MB'); await ctx.close(); continue;
  }
  const at = AT(secs), diff = []; await $e(ks => { __want = ks; }, [0, secs * 24 - 1, ...at.map(x => Math.round(x[1] * 24))]);
  const t0 = Date.now(), [d] = await Promise.all([p.waitForEvent('download', { timeout: 1500000 }), p.click('#mp4')]), f = `.shots/mp4_${TALL ? 'tall_' : ''}${name}.mp4`; await d.saveAs(f); await p.waitForFunction(() => !mp4.disabled); const r = JSON.parse(await $e(() => document.documentElement.dataset.mp4));
  console.log(`  저장 ${((Date.now() - t0) / 1000).toFixed(1)}초 ${(statSync(f).size / 1e6).toFixed(1)}MB`, r.way, r.codec, '| 실패한 방식', JSON.stringify(r.tried)); console.log('  인코더:', await $e(() => __log)); console.log('  안내:', await $e(() => note.textContent)); if (way) ok('예상한 방식으로 저장', r.way === way, r.way);
  // 파일 검사
  const pr = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_type,codec_name,profile,width,height,nb_read_frames,duration,sample_rate,color_space,color_range', '-of', 'json', f])).streams, v = pr.find(s => s.codec_type === 'video'), a = pr.find(s => s.codec_type === 'audio');
  ok('화면 크기', (TALL ? v.width === height && v.height === height * 16 / 9 : v.height === height && v.width === height * 16 / 9), `${v.width}x${v.height} ${v.codec_name} ${v.profile} ${v.color_space}/${v.color_range}`); ok('프레임 수', +v.nb_read_frames === secs * 24, v.nb_read_frames); ok('영상·소리 길이', Math.abs(v.duration - secs) < .05 && Math.abs(a.duration - secs) < .1, `${v.duration} / ${a.duration} ${a.codec_name}`);
  const err = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 'null', '-']).stderr.toString(); ok('디코딩 오류 없음', !err, err.slice(0, 200));
  const lv = Array.from({ length: Math.round(secs / 2.5) }, (_, i) => level(f, i * 2.5, 2.5)); ok('모든 구간에 소리', lv.every(x => x > -60), lv.join(' '));
  // 장면마다 머무는 순간을 편집 화면과 견준다. 편집 화면에는 전환과 끝의 페이드가 없으므로 그 구간은 피한다
  const shots = [['첫 프레임', 0], ...at.map(([id, t]) => [id, Math.round(t * 24)]), ['끝 프레임', secs * 24 - 1]], src = await $e(() => __src);
  for (const [id, t] of at) { const k = Math.round(t * 24); await $e(t => { seek.step = 'any'; seek.value = t; seek.oninput({ target: seek }); }, k / 24); await p.waitForTimeout(700); diff.push([id, +corr(await $e(() => __tiny(view)), src[k]).toFixed(3)]); }
  ok('영상에 들어간 장면이 편집 화면과 같음(상관도)', diff.every(x => x[1] > .95), diff.map(x => x.join(' ')).join(', ')); await ctx.close();
  // 저장된 프레임을 크롬에서 풀어 인코더에 넣은 원본과 견주고, 처음부터 끝까지 실제로 재생
  const c2 = await b.newContext(), w = await c2.newPage(); await w.setContent('<input type=file id=i><button id=go>재생</button><video id=v width=640></video>'); await w.setInputFiles('#i', f);
  await w.evaluate(TINY); const seen = await w.evaluate(async ks => { const u = document.createElement('video'), out = {}; u.muted = true; u.src = URL.createObjectURL(i.files[0]); await new Promise(r => { u.onloadeddata = r; });
    for (const k of ks) { await new Promise(r => { u.requestVideoFrameCallback(() => setTimeout(r, 30)); u.currentTime = (k + .5) / 24; }); out[k] = __tiny(u); } return out; }, shots.map(x => x[1]));
  const off = shots.map(([id, k]) => [id, +mean(src[k].map((x, i) => Math.abs(x - seen[k][i]))).toFixed(1)]); ok('저장된 프레임이 원본과 같음(차이/255)', off.every(x => x[1] < 4), off.map(x => x.join(' ')).join(', '));
  await w.evaluate(() => { v.src = URL.createObjectURL(i.files[0]); go.onclick = async () => { const x = new AudioContext(), n = x.createAnalyser(), q = new Float32Array(2048); x.createMediaElementSource(v).connect(n).connect(x.destination); await x.resume(); window.loud = new Set(); setInterval(() => { n.getFloatTimeDomainData(q); if (!v.ended && q.some(y => Math.abs(y) > .002)) loud.add(Math.floor(v.currentTime)); }, 100); await v.play(); }; }); await w.click('#go');
  await w.waitForFunction(() => v.ended || v.error, null, { timeout: (secs + 30) * 1000 }); const pl = await w.evaluate(() => { const k = v.getVideoPlaybackQuality(); return { t: v.currentTime, err: v.error?.message, loud: loud.size, first: Math.min(...loud), last: Math.max(...loud), total: k.totalVideoFrames, dropped: k.droppedVideoFrames }; });
  ok('크롬에서 끝까지 재생', !pl.err && Math.abs(pl.t - secs) < .1, JSON.stringify(pl)); ok('재생 내내 소리', pl.first === 0 && pl.last >= Math.floor(secs) - 2); await c2.close();
}
await b.close(); console.log(fails ? `\n실패 ${fails}건` : '\n모두 통과'); process.exitCode = fails ? 1 : 0;
