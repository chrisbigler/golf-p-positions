// Reads a swing video in the browser and runs the pose model on its frames.
// Nothing is uploaded; it all runs on the phone.
//
// Speed: the model files are kept in the browser's Cache Storage after the
// first download, and loading starts as soon as the app opens. A video is read
// in two passes: one quick play-through to find the swing, then frame-by-frame
// detail only around the downswing, where it matters.
import { FilesetResolver, PoseLandmarker } from '../vendor/mediapipe/vision_bundle.mjs';
import { detectPositions } from './events.js';

const BASE = new URL('../vendor/mediapipe/', import.meta.url).href;
const ASSET_CACHE = 'swing-check-model-v1';
const ASSETS = {
  wasm: { path: 'wasm/vision_wasm_internal.wasm', bytes: 14936533 },
  model: { path: 'pose_landmarker_full.task', bytes: 9398198 },
};
export const ANALYSIS_WIDTH = 540;
const FINE_STEP = 1 / 30;

// ---------- model ----------
const listeners = new Set();
export const modelStatus = { state: 'idle', loaded: 0, total: ASSETS.wasm.bytes + ASSETS.model.bytes, error: null };
export function onModelStatus(fn) { listeners.add(fn); fn(modelStatus); return () => listeners.delete(fn); }
function setStatus(patch) { Object.assign(modelStatus, patch); listeners.forEach(fn => fn(modelStatus)); }

/** Returns the file's bytes, from Cache Storage when we have it, else downloads with progress. */
async function getAsset({ path, bytes }, onBytes) {
  const url = BASE + path;
  const cache = 'caches' in self ? await caches.open(ASSET_CACHE) : null;
  const hit = await cache?.match(url);
  if (hit) { const buf = new Uint8Array(await hit.arrayBuffer()); onBytes(buf.length); return buf; }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status}) for ${path}`);
  const reader = res.body.getReader(), parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length; onBytes(Math.min(got, bytes));
  }
  const buf = new Uint8Array(got);
  let o = 0;
  for (const p of parts) { buf.set(p, o); o += p.length; }
  await cache?.put(url, new Response(buf, { headers: { 'Content-Type': path.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream' } }));
  return buf;
}

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

let landmarkerPromise = null;
export function loadPoseModel() {
  if (landmarkerPromise) return landmarkerPromise;
  landmarkerPromise = (async () => {
    setStatus({ state: 'downloading', error: null });
    const got = { wasm: 0, model: 0 };
    const tick = k => n => { got[k] = n; setStatus({ loaded: got.wasm + got.model }); };
    const [wasm, model] = await Promise.all([getAsset(ASSETS.wasm, tick('wasm')), getAsset(ASSETS.model, tick('model'))]);
    setStatus({ state: 'starting', loaded: modelStatus.total });
    const wasmUrl = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
    const files = { ...(await FilesetResolver.forVisionTasks(BASE + 'wasm')), wasmBinaryPath: wasmUrl };
    const make = delegate => PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetBuffer: model, delegate }, runningMode: 'VIDEO', numPoses: 1,
    });
    // The graphics chip is fastest, but if it stalls, fall back to the processor.
    let lm;
    try { lm = await withTimeout(make('GPU'), 20000); } catch { lm = await make('CPU'); }
    setStatus({ state: 'ready' });
    return lm;
  })();
  landmarkerPromise.catch(err => { landmarkerPromise = null; setStatus({ state: 'error', error: err.message }); });
  return landmarkerPromise;
}

// ---------- video ----------
export function openVideo(file) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.setAttribute('playsinline', '');
    // iOS only keeps decoding a video that is in the page, so keep it there, invisible.
    v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
    document.body.appendChild(v);
    v.src = URL.createObjectURL(file);
    v.onloadeddata = () => resolve(v);
    v.onerror = () => reject(new Error('This video format could not be opened in the browser.'));
  });
}

export function seek(video, t) {
  return new Promise(resolve => {
    if (Math.abs(video.currentTime - t) < 1e-4 && video.readyState >= 2) return resolve();
    const done = () => { video.removeEventListener('seeked', done); resolve(); };
    video.addEventListener('seeked', done);
    video.currentTime = t;
  });
}

export function grab(video, width) {
  const scale = width / video.videoWidth;
  const c = document.createElement('canvas');
  c.width = Math.round(video.videoWidth * scale);
  c.height = Math.round(video.videoHeight * scale);
  c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
  return c;
}

let ts = 0; // pose timestamps must keep increasing for the whole session, across videos
function poser(landmarker) {
  const canvas = document.createElement('canvas');
  return video => {
    const w = ANALYSIS_WIDTH, h = Math.round(video.videoHeight * w / video.videoWidth);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    canvas.getContext('2d').drawImage(video, 0, 0, w, h);
    let lm = null;
    landmarker.detectForVideo(canvas, (ts += 34), r => {
      const p = r.landmarks?.[0];
      if (p) lm = p.map(q => [q.x * w, q.y * h, q.visibility ?? 1]);
    });
    return { lm, size: [w, h] };
  };
}

/** Main pass: play the clip slowly enough that the phone can track nearly every frame. */
function playThrough(video, pose, rate, onProgress) {
  return new Promise((resolve, reject) => {
    const samples = [];
    let size = null, watchdog;
    const finish = () => {
      if (!video.onended) return;
      clearTimeout(watchdog); video.pause(); video.onended = null; resolve({ samples, size });
    };
    const arm = () => { clearTimeout(watchdog); watchdog = setTimeout(finish, 4000); };
    const onFrame = (_, meta) => {
      arm();
      const r = pose(video);
      size = r.size;
      samples.push({ t: meta.mediaTime, lm: r.lm });
      onProgress(meta.mediaTime / video.duration);
      if (video.ended || meta.mediaTime >= video.duration - 0.05) return finish();
      video.requestVideoFrameCallback(onFrame);
    };
    video.onended = finish;
    video.playbackRate = rate;
    video.requestVideoFrameCallback(onFrame);
    arm();
    video.play().catch(err => { clearTimeout(watchdog); reject(err); });
  });
}

/** How long one pose takes on this phone (also warms up the model). */
async function timePose(video, pose) {
  // Time on the first frame only: jumping around the clip can make the tracker
  // lock on to someone else in the background.
  let best = Infinity;
  await seek(video, 0);
  for (let i = 0; i < 3; i++) {
    const t0 = performance.now();
    pose(video);
    best = Math.min(best, performance.now() - t0);
  }
  return best;
}

/** Detail pass: seek to each listed time. */
async function stepThrough(video, pose, times, onProgress) {
  const samples = [];
  let size = null;
  for (let i = 0; i < times.length; i++) {
    await seek(video, times[i]);
    const r = pose(video);
    size = r.size;
    samples.push({ t: times[i], lm: r.lm });
    onProgress((i + 1) / times.length);
  }
  return { samples, size };
}

/** Puts samples taken at uneven times onto an even 1/30 s grid (nearest sample within 2 steps). */
function resample(samples, duration) {
  const s = samples.filter(x => x.lm).sort((a, b) => a.t - b.t);
  const times = [], frames = [];
  let j = 0;
  for (let t = 0; t < duration - 1e-3; t += FINE_STEP) {
    while (j < s.length - 1 && Math.abs(s[j + 1].t - t) <= Math.abs(s[j].t - t)) j++;
    const near = s[j] && Math.abs(s[j].t - t) <= 2.5 * FINE_STEP ? s[j] : null;
    let lm = near?.lm ?? null;
    if (!near && s[j]) {
      // between two quick-pass samples: blend them
      const a = s[j].t <= t ? s[j] : s[j - 1], b = s[j].t <= t ? s[j + 1] : s[j];
      if (a && b && b.t - a.t < 0.5) {
        const k = (t - a.t) / (b.t - a.t);
        lm = a.lm.map((p, i) => [p[0] + k * (b.lm[i][0] - p[0]), p[1] + k * (b.lm[i][1] - p[1]), Math.min(p[2], b.lm[i][2])]);
      } else if (Math.abs(s[j].t - t) < 0.6) {
        lm = s[j].lm; // slow phone, sparse quick pass: use the nearest look we have
      }
    }
    times.push(t); frames.push(lm);
  }
  return { times, frames };
}

const grid = (t0, t1) => { const g = []; for (let t = Math.max(0, t0); t < t1 - 1e-3; t += FINE_STEP) g.push(t); return g; };

/** Returns {times, frames, size}: one pose per 1/30 s; frames[i] maps landmark index to [x, y, vis] in analysis pixels. */
export async function analyseVideo(video, onProgress) {
  const landmarker = await loadPoseModel();
  const pose = poser(landmarker);
  const dur = video.duration;
  if (!('requestVideoFrameCallback' in HTMLVideoElement.prototype)) {
    const all = await stepThrough(video, pose, grid(0, dur), f => onProgress?.(0.85 * f));
    return { ...resample(all.samples, dur), size: all.size };
  }
  const ms = await timePose(video, pose);
  const rate = Math.min(1, Math.max(0.1, (0.7 * 1000 * FINE_STEP) / Math.max(ms, 1)));
  const main = await playThrough(video, pose, rate, f => onProgress?.(0.75 * f));
  // Fill any frames the phone skipped between the top of the swing and the follow-through.
  let missing = [];
  try {
    const rough = resample(main.samples, dur);
    const { positions } = detectPositions(rough.frames);
    const tTop = rough.times[positions[3]], tImp = rough.times[positions[6]], tP9 = rough.times[positions[8]];
    const pad = Math.max(0.15, 0.4 * (tImp - tTop));
    const have = main.samples.filter(s => s.lm).map(s => s.t);
    missing = grid(tTop - pad, tP9 + pad).filter(t => !have.some(h => Math.abs(h - t) < 0.6 * FINE_STEP));
  } catch { /* no swing found yet; detection below reports it */ }
  const fill = await stepThrough(video, pose, missing, f => onProgress?.(0.75 + 0.1 * f));
  return { ...resample([...main.samples, ...fill.samples], dur), size: main.size ?? fill.size };
}
