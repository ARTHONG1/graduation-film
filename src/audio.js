import { BEAT, BAR, SCENES, DURATION, rng, lerp } from './util.js';

// 음원 파일 없이 전부 합성한다. 피아노·스트링·베이스·드럼·셔터·필름 소리.
const SR = 48000, hz = m => 440 * 2 ** ((m - 69) / 12);

function pianoNote(ac, m) { // 배음별 감쇠와 약한 비조화성을 가진 피아노
  const f0 = hz(m), len = Math.floor(SR * lerp(4.6, 2.4, (m - 36) / 60)), b = ac.createBuffer(2, len, SR), r = rng(m * 13);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let n = 1; n <= 14; n++) {
      const f = f0 * n * Math.sqrt(1 + .00035 * n * n) * (1 + (ch ? 1 : -1) * .00035); if (f > 11000) break;
      const w = 2 * Math.PI * f / SR, k = 2 * Math.cos(w), ph = r() * 6.28, amp = Math.exp(-n * .52) * (n === 1 ? 1 : .9) * (Math.abs(Math.sin(n * Math.PI / 7.3)) * .8 + .2);
      const d1 = Math.exp(-(1.1 + n * .75 + m * .012) / SR), d2 = Math.exp(-(.45 + n * .3) / SR); let s1 = Math.sin(ph - w), s2 = Math.sin(ph - 2 * w), e1 = amp * .72, e2 = amp * .28;
      for (let i = 0; i < len; i++) { const s = k * s1 - s2; s2 = s1; s1 = s; d[i] += s * (e1 + e2); e1 *= d1; e2 *= d2; }
    }
    let lp = 0; for (let i = 0; i < 1400; i++) { lp += ((r() * 2 - 1) - lp) * .12; d[i] += lp * .22 * Math.exp(-i / 260); } // 해머
    for (let i = 0; i < 130; i++) d[i] *= i / 130; for (let i = 0; i < 6000; i++) d[len - 1 - i] *= i / 6000;
  }
  return b;
}
function noiseBuf(ac, sec, seed = 1) { const b = ac.createBuffer(1, SR * sec | 0, SR), d = b.getChannelData(0), r = rng(seed); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; return b; }
function impulse(ac, sec) { const b = ac.createBuffer(2, SR * sec | 0, SR); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), r = rng(90 + c); let lp = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; lp += ((r() * 2 - 1) - lp) * lerp(.7, .12, k); d[i] = lp * Math.exp(-k * 6.2) * Math.min(1, i / 900); } } return b; }

// D장조  G  A  F#m  Bm / G  A  D  D
const CH = { G: [43, [59, 62, 67, 69]], A: [45, [57, 61, 64, 69]], Fs: [42, [57, 61, 64, 66]], Bm: [47, [59, 62, 66, 69]], D: [38, [57, 62, 66, 69]], Em: [40, [59, 62, 64, 67]], Asus: [45, [57, 62, 64, 69]] };
const SONG = TALL ? ['G', 'A', 'Bm', 'D', 'G', 'A', 'Em', 'Asus', 'G', 'A', 'Bm', 'G', 'A', 'Em', 'Asus', 'G', 'Em', 'Asus', 'G', 'A', 'D', 'D'] : ['G', 'A', 'Bm', 'D', 'G', 'A', 'Fs', 'Bm', 'Em', 'G', 'Asus', 'G', 'A', 'Bm', 'G', 'A', 'D', 'Em', 'Asus', 'G', 'Fs', 'Em', 'Asus', 'G', 'A', 'D', 'D'];
// [박, 길이, 음] 두 마디 단위 주제 선율
const TUNE = [[[0, 1.5, 78], [1.5, .5, 76], [2, 1, 74], [3, 1, 76]], [[0, 1.5, 76], [1.5, .5, 78], [2, 2, 73]], [[0, 1, 74], [1, .5, 76], [1.5, 1.5, 78], [3, 1, 81]], [[0, 2.5, 78], [3, 1, 74]]];
const TALL_TUNE = [0, 1, 2, 3, 0, 1, 0, 2, 0, 1, 2, 3, 1, 0, 2, 3, 0, 2, 0, 1, 3, 3]; // 세로판은 마디 수가 달라 마디마다 어울리는 선율을 고른다

export async function renderAudio({ synth = true } = {}) {
  const ac = new OfflineAudioContext(2, Math.ceil(DURATION * SR), SR), S = Object.fromEntries(SCENES.map(s => [s.id, s.start]));
  const master = ac.createDynamicsCompressor(); master.threshold.value = -13; master.ratio.value = 3; master.attack.value = .008; master.release.value = .22;
  const out = ac.createGain(); out.gain.value = .92; out.gain.setValueAtTime(.92, DURATION - 1.6); out.gain.linearRampToValueAtTime(0, DURATION - .05); master.connect(out).connect(ac.destination);
  const mus = ac.createGain(), sfx = ac.createGain(), rev = ac.createConvolver(), wet = ac.createGain(); rev.buffer = impulse(ac, 3.2); wet.gain.value = .55; rev.connect(wet).connect(master); mus.connect(master); sfx.connect(master);
  const N = noiseBuf(ac, 4, 3), later = [], at = (t, f) => { later.push([Math.max(0, t), f]); }; // 소리는 울리기 직전에 만든다
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filt = (type, f, q, to) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); return x; };
  const play = (buf, t, to, { rate = 1, off = 0, dur, loop } = {}) => { if (t < 0) { off -= t; t = 0; } const s = ac.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; s.loop = !!loop; s.connect(to); dur ? s.start(t, off, dur) : s.start(t, off); return s; };
  const burst = (t, f, q, v, dec, to = sfx, type = 'bandpass') => { if (t < 0) return; at(t, () => { const g = gain(0, to); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + dec); play(N, t, filt(type, f, q, g), { off: (t * 1.37) % 3, dur: dec + .02 }); }); };
  const tone = (t, f0, f1, v, dec, to, type = 'sine') => at(t, () => { const o = ac.createOscillator(), g = gain(0, to); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dec * .5); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + dec); o.connect(g); o.start(t); o.stop(t + dec + .02); });

  if (synth) {
    const cache = {}, r = rng(42), tone1 = filt('lowpass', 5200, .4, mus), send = gain(.5, rev);
    const piano = (t, m, v) => { if (t >= DURATION) return; const vv = v * lerp(.9, 1.1, r()), dt = (r() - .5) * .012; at(t - .02, () => { const g = gain(vv, tone1), p = ac.createStereoPanner(); p.pan.value = (m - 64) / 60; p.connect(g); g.connect(send); play(cache[m] ??= pianoNote(ac, m), Math.max(0, t + dt), p); }); };
    const on = (b, ...ids) => ids.some(id => { const s = SCENES.find(x => x.id === id); return b * BAR >= s.start && b * BAR < s.end; }), full = b => b < SONG.length - 1 && on(b, 'strip', 'cuts', 'table', 'line', 'finale'), soft = b => on(b, 'camera', 'darkroom', 'letter'), late = b => b * BAR >= S.cuts;
    SONG.forEach((name, b) => {
      const t = b * BAR, [bass, v] = CH[name], F = full(b), last = b === SONG.length - 1;
      piano(t, bass, F ? .34 : .26); if (F) piano(t, bass - 12 < 28 ? bass : bass - 12, .2);
      if (last) { [50, 57, 62, 66, 74].forEach((m, i) => piano(t + i * .09, m, .2)); }
      else { const pat = F ? [0, 2, 1, 3, 2, 1, 3, 2] : [0, 1, 2, 3]; pat.forEach((k, i) => piano(t + i * BAR / pat.length, v[k], (F ? .15 : .17) * (i % 2 ? .8 : 1))); }
      const mel = TUNE[TALL ? TALL_TUNE[b] : b % 4]; if (!on(b, 'camera', 'darkroom') && !last) for (const [q, , m] of mel) { const c = v.map(x => x % 12); let n = m; if (q === 0) while (!c.includes(n % 12)) n--; piano(t + q * BEAT, n, soft(b) ? .24 : .3); if (F && late(b)) piano(t + q * BEAT, n + 12, .1); }
      // 스트링 패드: 살짝 어긋난 톱니파 + 저역 필터
      const lv = F ? .021 : b < 1 ? .008 : .013; at(t, () => { const pf = filt('lowpass', F ? 1900 : 900, .3, mus), ps = gain(.8, rev); pf.connect(ps); pf.frequency.setValueAtTime(F ? 1300 : 600, t); pf.frequency.linearRampToValueAtTime(F ? 2300 : 1000, t + BAR);
      for (const m of [bass + 12, ...v]) for (const [det, pan] of [[-8, -.7], [7, .7]]) { const o = ac.createOscillator(), g = gain(0, pf), p = ac.createStereoPanner(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det + r() * 3; p.pan.value = pan; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lv, t + .7); g.gain.setValueAtTime(lv, t + BAR - .1); g.gain.linearRampToValueAtTime(0, Math.min(DURATION, t + BAR + .75)); o.connect(p).connect(g); o.start(t); o.stop(Math.min(DURATION, t + BAR + .8)); } });
      if (F) {
        for (let q = 0; q < 4; q++) { const bt = t + q * BEAT; at(bt, () => { const o = ac.createOscillator(), g = gain(0, mus); o.type = 'triangle'; o.frequency.value = hz(bass < 40 ? bass : bass - 12); g.gain.setValueAtTime(0, bt); g.gain.linearRampToValueAtTime(q % 2 ? .12 : .2, bt + .02); g.gain.exponentialRampToValueAtTime(.001, bt + BEAT * .95); o.connect(g); o.start(bt); o.stop(bt + BEAT); });
          if (q % 2 === 0) { tone(bt, 128, 44, .5, .32, mus); burst(bt, 2400, 1, .05, .02, mus); if (late(b) && q === 2) tone(bt + BEAT * .5, 120, 44, .28, .24, mus); } else { burst(bt, 1900, .7, .22, .17, mus); burst(bt, 1900, .7, .12, .3, rev); tone(bt, 210, 160, .11, .12, mus, 'triangle'); }
          for (let e = 0; e < 4; e++) burst(bt + e * BEAT / 4, 9000, .8, (e === 2 ? .055 : e ? .02 : .034), e === 2 ? .09 : .035, mus, 'highpass'); }
      }
    });
    for (const t of [S.strip, S.cuts, S.table, S.finale]) { burst(t, 5200, .3, .16, 2.1, mus, 'highpass'); burst(t, 5200, .3, .1, 1.4, rev, 'highpass'); }
    for (const t1 of [S.strip, S.cuts, S.finale]) { const t0 = t1 - BAR * .9, g = gain(0, mus), f = filt('bandpass', 500, .8, g); f.frequency.setValueAtTime(400, t0); f.frequency.exponentialRampToValueAtTime(6500, t1); g.gain.setValueAtTime(.0005, t0); g.gain.exponentialRampToValueAtTime(.14, t1 - .02); g.gain.linearRampToValueAtTime(0, t1); play(N, t0, f, { dur: BAR * .9 }); }
  }
  // ---- 효과음 ----
  const shutter = (t, v = 1) => { burst(t, 3400, 1.4, .75 * v, .028); burst(t + .012, 950, 1.2, .55 * v, .05); burst(t + .062, 2500, 1.3, .6 * v, .035); burst(t + .07, 480, 1, .4 * v, .07); burst(t + .062, 2500, 1, .16 * v, .1, rev); };
  const wind = t => { for (let i = 0; i < 9; i++) burst(t + i * .058 + i * i * .0012, 2700 + i * 130, 5, .3, .02); burst(t + .66, 1500, 1.5, .42, .05); burst(t + 1.0, 1900, 2, .22, .05); };
  const thud = (t, v = 1) => { burst(t, 700, .7, .34 * v, .07, sfx, 'lowpass'); burst(t + .004, 3000, .8, .14 * v, .04); };
  wind(TALL ? 1.85 : 3.7); shutter(S.title - .02, 1.25);
  if (TALL) for (const [d, v] of [[.45, .42], [.8, .55]]) { tone(S.title + d, 105, 38, v, .45, sfx); burst(S.title + d, 900, .6, v * .5, .09, sfx, 'lowpass'); } // 제목이 찍히는 순간
  const hiss = gain(.012, sfx), hp = filt('highpass', 2600, .3, hiss); play(N, 0, hp, { loop: true }); const rc = rng(17); for (let i = 0; i < 230; i++) burst(rc() * (DURATION - 1), 1800 + rc() * 4200, 2, .02 + rc() * .05, .006);
  for (let t = S.strip; t < S.darkroom - .3; t += 1 / 12) burst(t, 1500, 2.2, .075 * Math.min(1, (S.darkroom - t) / .8), .02); // 영사기
  const wf = filt('lowpass', 520, .8, gain(.06, sfx)); play(N, S.darkroom, wf, { loop: true, dur: S.cuts - S.darkroom - .1 }); for (let i = 0; i < 16; i++) { const t = S.darkroom + .4 + rc() * (TALL ? 3.5 : 6.2), f = 480 + rc() * 700; tone(t, f, f * 1.7, .035, .09, sfx); } burst(S.darkroom + (TALL ? 4.05 : 6.45), 2100, 2, .45, .03);
  for (const b of TALL ? [0, 1, 2, 2.5, 4, 5, 6, 6.5, 7, 8, 10, 10.5, 11] : [0, 1, 2, 4, 5, 6, 8, 8.5, 9, 9.5, 10]) shutter(S.cuts + b * BEAT, b ? .62 : .95); shutter(S.table - .02, .7);
  for (const b of TALL ? [0, .75, 1.5, 2.25, 3, 3.75, 5.5] : [0, 1, 2, 3, 4, 5, 7]) thud(S.table + b * BEAT, 1);
  const pr = rng(8); for (let t = S.letter + (TALL ? .35 : .55); t < S.letter + (TALL ? 5.5 : 7.05); t += .1 + pr() * .11) { const d = .05 + pr() * .09, g = gain(0, sfx); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05 + pr() * .04, t + d * .4); g.gain.linearRampToValueAtTime(0, t + d); play(N, t, filt('bandpass', 3300 + pr() * 1800, 1.1, g), { off: pr() * 3, dur: d }); }
  { const t = S.finale, g = gain(0, sfx), f = filt('bandpass', 700, .5, g); f.frequency.setValueAtTime(350, t); f.frequency.exponentialRampToValueAtTime(1900, t + .9); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.26, t + .35); g.gain.linearRampToValueAtTime(0, t + 1.7); play(N, t, f, { dur: 1.8 }); }
  shutter(S.finale + 4.4, .8);

  later.sort((a, b) => a[0] - b[0]); let i = 0; const flush = until => { while (i < later.length && later[i][0] < until) later[i++][1](); }, STEP = 1.25, LEAD = .1;
  if (ac.suspend) { flush(STEP + LEAD); for (let t = STEP; t < DURATION; t += STEP) ac.suspend(t).then(() => { flush(t + STEP + LEAD); ac.resume(); }); } else flush(Infinity);
  const buf = await ac.startRendering(); let pk = 0; for (let c = 0; c < 2; c++) for (const v of buf.getChannelData(c)) pk = Math.max(pk, Math.abs(v));
  const k = !synth ? 1.5 : pk > 0 ? 1.38 / pk : 1, lim = x => { const a = Math.abs(x); return a < .6 ? x : Math.sign(x) * (.6 + .28 * Math.tanh((a - .6) / .28)); }; for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = lim(d[i] * k); } return buf;
}

// 남긴 장면만 마디 단위로 이어 붙이고, 사용자가 고른 음악이 있으면 함께 섞는다
// song: { buffer, start(초), vol(0..1), sfx(0..1) }. 곡이 영상보다 짧으면 시작 위치로 돌아가 1초 겹쳐 잇는다
export function mixdown(src, active, song = null) {
  const X = Math.round(.03 * SR), total = Math.round(active.reduce((n, s) => n + s.len, 0) * SR), out = new AudioBuffer({ length: total, numberOfChannels: 2, sampleRate: SR });
  for (let c = 0; c < 2; c++) {
    const S = src.getChannelData(c), D = out.getChannelData(c); let at = 0;
    active.forEach((s, i) => {
      const a = Math.round(s.start * SR), n = Math.round(s.len * SR), joinL = i ? active[i - 1].end === s.start : s.start === 0, joinR = active[i + 1]?.start === s.end, m = Math.min(n + (joinR ? 0 : X), total - at, S.length - a);
      for (let j = 0; j < m; j++) D[at + j] += S[a + j] * (!joinL && j < X ? j / X : 1) * (j >= n ? 1 - (j - n) / X : 1); at += n;
    });
    if (song) {
      const M = song.buffer.getChannelData(Math.min(c, song.buffer.numberOfChannels - 1)), L = M.length, from = Math.min(Math.round(song.start * SR), Math.max(0, L - SR)), n = L - from, xf = Math.min(SR, n >> 2), hop = n - xf, fi = .5 * SR, fo = 2.5 * SR;
      for (let j = 0; j < total; j++) {
        const lap = Math.floor(j / hop), u = j - lap * hop; let m = M[from + u] ?? 0; if (lap && u < xf) { const k = u / xf; m = m * Math.sqrt(k) + (M[from + hop + u] ?? 0) * Math.sqrt(1 - k); }
        const v = D[j] * song.sfx + m * song.vol * Math.min(1, j / fi, (total - j) / fo), a = Math.abs(v); D[j] = a < .7 ? v : Math.sign(v) * (.7 + .25 * Math.tanh((a - .7) / .25));
      }
    }
    if (active.at(-1).end < DURATION) { const f = 1.2 * SR; for (let j = 0; j < f; j++) D[total - 1 - j] *= j / f; }
  } return out;
}

// 화면에 그릴 파형. n칸마다 가장 큰 값(0..1)
export function peaks(buf, n) {
  const d = buf.getChannelData(0), k = d.length / n, out = new Float32Array(n); let top = 1e-6;
  for (let i = 0; i < n; i++) { const a = i * k | 0, b = Math.min(d.length, (i + 1) * k | 0), hop = Math.max(1, (b - a) / 200 | 0); let m = 0; for (let j = a; j < b; j += hop) m = Math.max(m, Math.abs(d[j])); out[i] = m; top = Math.max(top, m); }
  return out.map(v => v / top);
}
