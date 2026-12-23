// node tools/keep-speed.mjs [사진 수] → 보관에 걸리는 시간과, 보관이 꺼졌을 때·켜졌을 때 편집이 끊기는 정도를 같은 화면에서 견준다
import { launch } from './pw.mjs'; import { pathToFileURL } from 'url';
const N = +(process.argv[2] ?? 60), b = await launch(); let fails = 0; const ok = (n, v, x = '') => { if (!v) fails++; console.log(v ? '  통과' : '  실패!!', n, x); };
try {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage(); p.on('pageerror', e => ok('페이지 오류 없음', false, e.message));
  await ctx.addInitScript(() => { // 쓰기 거래마다 시작부터 끝까지, 화면 간격, 50ms 넘는 작업을 적는다
    window.__tx = []; window.__gap = []; window.__long = []; const t = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...a) { const r = t.apply(this, a); if (a[1] === 'readwrite') { const o = { at: performance.now(), n: 0, bytes: 0 }, s = r.objectStore.bind(r); r.objectStore = k => { const st = s(k); if (k === 'file') { const put = st.put.bind(st); st.put = (v, key) => { o.n++; o.bytes += v.byteLength ?? v.size ?? 0; return put(v, key); }; } return st; }; r.addEventListener('complete', () => { o.ms = performance.now() - o.at; window.__tx.push(o); }); } return r; };
    let last = 0; const f = n => { if (last) window.__gap.push([n, n - last]); last = n; requestAnimationFrame(f); }; requestAnimationFrame(f);
    new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long.push([e.startTime, e.duration]); }).observe({ entryTypes: ['longtask'] });
  });
  await p.goto(pathToFileURL(process.env.FILE ?? '졸업필름.html').href); await p.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 180000 }); await p.click('#make'); await p.waitForFunction(() => !stage.classList.contains('hero') && !document.documentElement.classList.contains('enter'));
  await p.setInputFiles('#files', Array.from({ length: N }, (_, i) => `.shots/num/${String(i + 1).padStart(2, '0')}.jpg`)); await p.waitForFunction(n => note.textContent.includes(`사진 ${n}장을`), N, { timeout: 180000 });
  await p.setInputFiles('#music', '.shots/song.mp3'); await p.waitForFunction(() => !sound.hidden); await p.click('[data-id=letter]'); await p.waitForTimeout(3000);
  const now = () => p.evaluate(() => performance.now());
  const type = async () => { await p.fill('#f_message', ''); await p.waitForTimeout(2500); const a = await now(); await p.click('#f_message'); for (let i = 0; i < 100; i++) { await p.keyboard.type(i % 10 === 9 ? ' ' : '가'); await p.waitForTimeout(180); } await p.waitForTimeout(3000); return [a, await now()]; };
  const sum = ([a, z]) => p.evaluate(([a, z]) => { const g = __gap.filter(x => x[0] >= a && x[0] <= z).map(x => x[1]).sort((x, y) => x - y), l = __long.filter(x => x[0] >= a && x[0] <= z).map(x => x[1]), t = __tx.filter(x => x.at >= a && x.at <= z); return { frames: g.length, mid: g[g.length >> 1], p99: g[Math.floor(g.length * .99)], max: g.at(-1), long: l.length, longMax: Math.max(0, ...l), tx: t.map(x => +x.ms.toFixed(1)) }; }, [a, z]);
  const say = (n, s) => console.log(`  ${n}: 화면 간격 가운데값 ${s.mid.toFixed(1)}ms, 99% ${s.p99.toFixed(1)}ms, 최대 ${s.max.toFixed(1)}ms | 50ms 넘는 작업 ${s.long}번, 최대 ${s.longMax.toFixed(0)}ms | 보관 ${s.tx.length}번 ${s.tx.join(', ')}ms`);
  console.log(`[사진 ${N}장 + 음악, 약 20초 동안 편지 입력]`); await type(); // 첫 입력은 준비 비용이 섞이므로 버린다
  const off = await sum(await type()); say('보관 꺼짐', off); ok('꺼짐 상태에서 보관 0번', off.tx.length === 0);
  const a = await now(); await p.click('#keepOn'); await p.click('#askYes'); await p.waitForFunction(() => /브라우저에 보관했어요/.test(safeText.textContent), null, { timeout: 60000 }); await p.waitForTimeout(1500);
  const w = [a, await now()], first = await sum(w), big = await p.evaluate(a => __tx.filter(x => x.at >= a).sort((x, y) => y.bytes - x.bytes)[0], a); console.log(`  처음 보관: 파일 ${big.n}개 ${(big.bytes / 1e6).toFixed(1)}MB를 ${big.ms.toFixed(0)}ms에 씀, 그동안 최대 화면 간격 ${first.max.toFixed(1)}ms, 가장 긴 작업 ${first.longMax.toFixed(0)}ms`); ok('사진과 음악을 모두 씀', big.n === N + 1, big.n);
  // 끔과 켬을 번갈아 재서 순서나 글 길이의 영향을 뺀다
  const offs = [off], ons = [], avg = (l, k) => l.reduce((n, x) => n + x[k], 0) / l.length;
  for (let i = 0; i < 3; i++) {
    if (i) { await p.click('#wipe'); await p.click('#sureYes'); await p.waitForFunction(() => /자동 보관을 껐어요/.test(safeText.textContent)); offs.push(await sum(await type())); say('보관 꺼짐', offs.at(-1)); await p.click('#keepOn'); await p.click('#askYes'); await p.waitForFunction(() => /브라우저에 보관했어요/.test(safeText.textContent), null, { timeout: 60000 }); await p.waitForTimeout(1500); }
    ons.push(await sum(await type())); say('보관 켜짐', ons.at(-1));
  }
  ok('꺼짐 상태에서 보관 0번(전체)', offs.every(x => !x.tx.length)); ok('입력 중에도 보관함', ons.every(x => x.tx.length >= 2));
  const d = k => avg(ons, k) - avg(offs, k); ok('켜도 더 끊기지 않음(3번 평균: 99% 간격 차이 8ms 안, 최대 간격 차이 17ms 안)', d('p99') < 8 && d('max') < 17, `99% ${d('p99').toFixed(1)}ms, 최대 ${d('max').toFixed(1)}ms, 50ms 넘는 작업 ${avg(offs, 'long').toFixed(0)}번 → ${avg(ons, 'long').toFixed(0)}번`);
} catch (e) { ok('끝까지 진행', false, e.message.split('\n')[0]); } await b.close().catch(() => {});
console.log(fails ? `\n실패 ${fails}건` : '\n모두 통과'); process.exitCode = fails ? 1 : 0;
