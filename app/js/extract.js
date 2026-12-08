// Reads a swing video in the browser: steps through it frame by frame and runs
// the pose model on each frame. Nothing is uploaded; it all runs on the phone.
import { FilesetResolver, PoseLandmarker } from '../vendor/mediapipe/vision_bundle.mjs';

const BASE = new URL('../vendor/mediapipe/', import.meta.url).href;
export const ANALYSIS_WIDTH = 540;
let landmarkerPromise = null;

async function create(delegate) {
  const files = await FilesetResolver.forVisionTasks(BASE + 'wasm');
  return PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: BASE + 'pose_landmarker_full.task', delegate },
    runningMode: 'VIDEO',
    numPoses: 1,
  });
}

export function loadPoseModel() {
  if (!landmarkerPromise) {
    landmarkerPromise = create('GPU').catch(() => create('CPU'));
    landmarkerPromise.catch(() => { landmarkerPromise = null; });
  }
  return landmarkerPromise;
}

export function openVideo(file) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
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

/** Runs pose on every frame. Returns {times, frames, size}; frames[i] maps landmark index to [x, y, vis] in analysis pixels. */
export async function analyseVideo(video, onProgress, fps = 30) {
  const landmarker = await loadPoseModel();
  const dur = video.duration;
  const step = Math.max(1 / fps, dur / 900); // at most ~900 frames
  const times = [], frames = [];
  let size = null, ts = 0;
  for (let t = 0; t < dur - 1e-3; t += step) {
    await seek(video, t);
    const c = grab(video, ANALYSIS_WIDTH);
    size = [c.width, c.height];
    let lm = null;
    landmarker.detectForVideo(c, (ts += 34), r => {
      const p = r.landmarks?.[0];
      if (p) lm = p.map(q => [q.x * c.width, q.y * c.height, q.visibility ?? 1]);
    });
    times.push(t); frames.push(lm);
    onProgress?.(Math.min(1, t / dur));
  }
  return { times, frames, size };
}
