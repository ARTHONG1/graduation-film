import { Output, Mp4OutputFormat, BufferTarget, VideoSampleSource, VideoSample, AudioBufferSource, Quality, canEncodeVideo, canEncodeAudio } from 'mediabunny';
import { FPS } from './util.js';

const upright = (w, h, rate) => TALL ? { w: h, h: w, rate } : { w, h, rate }; // 세로판은 가로세로를 바꿔 저장한다
export const SIZES = { 1080: upright(1920, 1080, 12_000_000), 720: upright(1280, 720, 6_000_000) };
const AUDIO_Q = new Quality({ bitrate: 192_000 }), AUDIO = ['aac', 'opus'], TEST = FPS; // 본 저장 전에 24프레임을 시험한다

// 위에서부터 차례로 시도한다. canvas는 그래픽 메모리의 화면을 그대로, pixels는 어느 인코더나 받는 I420 픽셀로 복사해 넘긴다
const WAYS = [
  { codec: 'avc', hw: 'no-preference', feed: 'canvas' },
  { codec: 'avc', hw: 'prefer-software', feed: 'canvas' },
  { codec: 'avc', hw: 'prefer-software', feed: 'pixels' },
  { codec: 'avc', hw: 'no-preference', feed: 'pixels' },
  { codec: 'hevc', hw: 'no-preference', feed: 'pixels' },
  { codec: 'vp9', hw: 'prefer-software', feed: 'pixels' },
];
const label = w => `${w.codec}/${w.hw}/${w.feed}`;
const good = {}, failed = new Set(); // 이 창에서 확인한 결과. 다음 저장 때 같은 실패를 되풀이하지 않는다

/** kind: browser(기능 없음) · audio · encoder(모든 방식 실패) · memory · gpu(그래픽 중단) */
export class SaveError extends Error { constructor(kind, cause, tried = []) { super(cause?.message ?? kind); this.kind = kind; this.cause = cause; this.tried = tried; } }

// 백그라운드 탭에서도 느려지지 않게 화면 갱신 기회를 준다
const breathe = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });
// 인코더가 오류도 없이 멈춰 버리는 경우와 취소를 함께 처리한다
const within = (p, ms, signal) => new Promise((ok, no) => {
  const stop = () => no(signal.reason), t = setTimeout(() => no(new Error('Encoder stalled')), ms), end = f => v => { clearTimeout(t); signal?.removeEventListener('abort', stop); f(v); };
  signal?.addEventListener('abort', stop); if (signal?.aborted) stop(); p.then(end(ok), end(no));
});
const drop = out => out.state === 'finalized' || out.state === 'canceled' ? null : within(out.cancel(), 3000).catch(() => {});

function slice(buf, from, to) {
  const out = new AudioBuffer({ length: to - from, numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate });
  for (let c = 0; c < buf.numberOfChannels; c++) out.copyToChannel(buf.getChannelData(c).subarray(from, to), c);
  return out;
}

// RGBA → I420 (BT.709, 제한 범위)
function i420(d, w, h, out) {
  const n = w * h, cw = w >> 1;
  for (let i = 0, p = 0; i < n; i++, p += 4) out[i] = (11966 * d[p] + 40254 * d[p + 1] + 4064 * d[p + 2] + 1081344) >> 16;
  for (let y = 0, u = n, v = n + cw * (h >> 1); y < h; y += 2) for (let x = 0, p = y * w * 4, q = p + w * 4; x < w; x += 2, p += 8, q += 8) {
    const r = d[p] + d[p + 4] + d[q] + d[q + 4], g = d[p + 1] + d[p + 5] + d[q + 1] + d[q + 5], b = d[p + 2] + d[p + 6] + d[q + 2] + d[q + 6];
    out[u++] = (-6596 * r - 22188 * g + 28784 * b + 33685504) >> 18; out[v++] = (28784 * r - 26145 * g - 2639 * b + 33685504) >> 18;
  }
  return out;
}
function feeder(canvas, way, w, h) {
  if (way.feed === 'canvas') return (timestamp, duration) => new VideoSample(canvas, { timestamp, duration });
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true, alpha: false }), px = new Uint8Array(w * h * 3 / 2);
  return (timestamp, duration) => { g.drawImage(canvas, 0, 0); return new VideoSample(i420(g.getImageData(0, 0, w, h).data, w, h, px), { format: 'I420', codedWidth: w, codedHeight: h, timestamp, duration, colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } }); };
}

// 화면을 작게 줄여 색을 읽는다. 시험 저장한 그림이 원래 화면과 같은지 견주는 데 쓴다
function tiny(src) { // 칸마다 모든 픽셀을 평균해 필름 입자에 흔들리지 않게 한다
  const W = TALL ? 360 : 640, H = TALL ? 640 : 360, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d', { willReadFrequently: true }), out = new Float32Array(32 * 18 * 4); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const k = (Math.floor(y / 20) * (W / 20) + Math.floor(x / 20)) * 4; for (let q = 0; q < 4; q++) out[k + q] += d[i + q] / 400; }
  return out;
}
async function sameLook(want, packet, config, signal) { // 오류 없이 초록·검정 화면만 만드는 인코더를 걸러 낸다
  if (typeof VideoDecoder === 'undefined' || !config || !(await VideoDecoder.isConfigSupported(config).catch(() => null))?.supported) return;
  let got = null, bad = null; const dec = new VideoDecoder({ output: f => { got ??= tiny(f); f.close(); }, error: e => { bad = e; } });
  try { dec.configure(config); dec.decode(packet.toEncodedVideoChunk()); await within(dec.flush(), 10000, signal); } catch (e) { signal?.throwIfAborted(); bad ??= e; } finally { if (dec.state !== 'closed') dec.close(); }
  if (bad || !got) throw new Error(`Test frame could not be decoded: ${bad?.message ?? 'no output'}`);
  let sum = 0; for (let i = 0; i < want.length; i += 4) for (let k = 0; k < 3; k++) sum += Math.abs(want[i + k] - got[i + k]); sum /= want.length * .75;
  // 어두운 장면에서는 검은 화면과의 차이도 작으므로 기준을 밝기에 맞춰 낮춘다
  let light = 0; for (let i = 0; i < want.length; i += 4) light += (want[i] + want[i + 1] + want[i + 2]) / (want.length * .75);
  console.info(`MP4 시험 화면 차이 ${sum.toFixed(1)}, 밝기 ${light.toFixed(0)}`);
  if (sum > Math.min(24, Math.max(6, light / 2))) throw new Error(`Test frame looks wrong (${sum.toFixed(1)})`);
}

/** 한 가지 방식으로 처음부터 끝까지 저장한다. audio가 없으면 짧은 시험이다 */
async function record(film, way, { size, frames, from = 0, sub, taps, audio, ac, signal, onProgress }) {
  const { w, h, rate } = size, out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() }); let count = 0, first = null, config = null, want = null;
  const video = new VideoSampleSource({ codec: way.codec, quality: new Quality({ bitrate: rate }), hardwareAcceleration: way.hw, keyFrameInterval: 2, onEncodedPacket: (p, meta) => { count++; if (!audio) { first ??= p; config ??= meta?.decoderConfig; } } });
  const sound = audio && new AudioBufferSource({ codec: ac, quality: AUDIO_Q }), feed = feeder(film.canvas, way, w, h);
  out.addVideoTrack(video, { frameRate: FPS }); if (sound) out.addAudioTrack(sound);
  try {
    await out.start(); const total = audio ? Math.round(frames / FPS * audio.sampleRate) : 0; let fed = 0;
    for (let i = 0; i < frames; i++) {
      signal?.throwIfAborted(); if (film.r.getContext().isContextLost()) throw new SaveError('gpu');
      if (sound && i % FPS === 0 && fed < total) { const to = Math.min(total, audio.length, fed + audio.sampleRate); if (to > fed) await within(sound.add(slice(audio, fed, to)), 30000, signal); fed = to; }
      film.render(from + i / FPS, { w, h, sub, taps }); if (!audio && !i) want = tiny(film.canvas);
      const f = feed(i / FPS, 1 / FPS); try { await within(video.add(f), 30000, signal); } finally { f.close(); }
      if (i % 3 === 0) { onProgress?.((i + 1) / frames); await breathe(); }
    }
    signal?.throwIfAborted(); await within(out.finalize(), 60000, signal);
    if (count < frames) throw new Error(`Encoder returned ${count} of ${frames} frames`);
    if (!audio) await sameLook(want, first, config, signal);
    return out.target.buffer;
  } catch (e) { await drop(out); throw e; }
}

async function pickAudio(audio, signal) { // 1초를 실제로 저장해 보고 고른다
  let last = null;
  for (const ac of AUDIO) {
    if (!await canEncodeAudio(ac, { numberOfChannels: audio.numberOfChannels, sampleRate: audio.sampleRate, quality: AUDIO_Q })) continue;
    const out = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() }), s = new AudioBufferSource({ codec: ac, quality: AUDIO_Q }); out.addAudioTrack(s);
    try { await out.start(); await within(s.add(slice(audio, 0, Math.min(audio.length, audio.sampleRate))), 15000, signal); await within(out.finalize(), 15000, signal); return ac; } catch (e) { signal?.throwIfAborted(); last = e; await drop(out); }
  }
  throw new SaveError('audio', last);
}

const starved = e => e instanceof RangeError || /out of memory|allocation failed/i.test(e?.message ?? '');

/** 영상 전체를 MP4 Blob으로 만든다. 실패하면 다음 인코딩 방식으로 처음부터 다시 한다. signal로 취소할 수 있다. */
export async function exportMp4(film, audio, { onProgress = () => {}, onStatus = () => {}, signal, height = 1080, sub = 6, taps = 32, frames = Math.round(film.duration * FPS) } = {}) {
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') throw new SaveError('browser');
  const size = SIZES[height], key = w => `${height}/${label(w)}`, tried = []; let last = null;
  onStatus('이 기기에 맞는 저장 방식을 찾고 있어요'); const ac = await pickAudio(audio, signal);
  const list = [...WAYS].sort((a, b) => (good[height] === label(b)) - (good[height] === label(a)));
  for (const way of list) {
    if (failed.has(key(way)) || !await canEncodeVideo(way.codec, { width: size.w, height: size.h, frameRate: FPS, quality: new Quality({ bitrate: size.rate }), hardwareAcceleration: way.hw })) continue;
    let step = '시험'; // 전환과 끝의 페이드가 없는 첫 장면 한가운데를 시험한다
    try {
      signal?.throwIfAborted(); if (tried.length) onStatus('다른 방식으로 다시 저장하고 있어요');
      if (good[height] !== label(way)) await record(film, way, { size, frames: TEST, from: film.active[0].len / 2, sub: 1, taps, signal });
      step = '저장'; const buffer = await record(film, way, { size, frames, sub, taps, audio, ac, signal, onProgress });
      good[height] = label(way); onProgress(1); return { blob: new Blob([buffer], { type: 'video/mp4' }), codec: `${way.codec}/${ac}`, way: label(way), tried };
    } catch (e) {
      signal?.throwIfAborted(); if (e instanceof SaveError) throw e; if (film.r.getContext().isContextLost()) throw new SaveError('gpu', e, tried); if (starved(e)) throw new SaveError('memory', e, tried);
      last = e; tried.push({ way: label(way), step, message: e.message }); failed.add(key(way)); if (good[height] === label(way)) delete good[height]; console.info(`MP4 ${step} 실패 → 다음 방식`, label(way), e.message);
    }
  }
  for (const w of WAYS) failed.delete(key(w)); // 다시 누르면 처음부터 모두 시도한다
  throw new SaveError('encoder', last, tried);
}
