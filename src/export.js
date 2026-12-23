import { Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource, Quality, getFirstEncodableVideoCodec, getFirstEncodableAudioCodec } from 'mediabunny';
import { FPS } from './util.js';

export const W = 1920, H = 1080;
const VIDEO_Q = new Quality({ bitrate: 12_000_000 }), AUDIO_Q = new Quality({ bitrate: 192_000 });

// 백그라운드 탭에서도 느려지지 않게 화면 갱신 기회를 준다
const breathe = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });

function slice(buf, from, to) {
  const out = new AudioBuffer({ length: to - from, numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate });
  for (let c = 0; c < buf.numberOfChannels; c++) out.copyToChannel(buf.getChannelData(c).subarray(from, to), c);
  return out;
}

/** 영상 전체를 한 프레임씩 그려 MP4 Blob으로 만든다. signal로 취소할 수 있다. */
export async function exportMp4(film, audio, { onProgress = () => {}, signal, sub = 6, taps = 32, frames = Math.round(film.duration * FPS) } = {}) {
  if (typeof VideoEncoder === 'undefined') throw new Error('이 브라우저는 영상 저장을 지원하지 않아요. 최신 크롬이나 엣지에서 열어 주세요.');
  const vc = await getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9'], { width: W, height: H, frameRate: FPS, quality: VIDEO_Q });
  const ac = await getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: audio.sampleRate, quality: AUDIO_Q });
  if (!vc || !ac) throw new Error('이 기기에서 쓸 수 있는 영상 인코더를 찾지 못했어요. 최신 크롬이나 엣지에서 열어 주세요.');

  const out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  film.render(0, { w: W, h: H, sub: 1, taps });
  const video = new CanvasSource(film.canvas, { codec: vc, quality: VIDEO_Q, keyFrameInterval: 2 });
  const sound = new AudioBufferSource({ codec: ac, quality: AUDIO_Q });
  out.addVideoTrack(video, { frameRate: FPS }); out.addAudioTrack(sound);
  try {
    await out.start();
    const total = Math.round(frames / FPS * audio.sampleRate); let fed = 0;
    for (let i = 0; i < frames; i++) {
      signal?.throwIfAborted();
      if (i % FPS === 0 && fed < total) { const to = Math.min(total, audio.length, fed + audio.sampleRate); if (to > fed) await sound.add(slice(audio, fed, to)); fed = to; }
      film.render(i / FPS, { w: W, h: H, sub, taps });
      await video.add(i / FPS, 1 / FPS);
      if (i % 3 === 0) { onProgress((i + 1) / frames); await breathe(); }
    }
    signal?.throwIfAborted();
    await out.finalize(); onProgress(1);
    return { blob: new Blob([out.target.buffer], { type: 'video/mp4' }), codec: `${vc}/${ac}` };
  } catch (e) { if (out.state !== 'finalized' && out.state !== 'canceled') await out.cancel().catch(() => {}); throw e; }
}
