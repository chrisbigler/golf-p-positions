// Turns pose landmarks (and the P1 / P10 images) into the reference lines and
// the swing numbers. Pure functions so they can be tested without a browser.
import { LM } from './events.js';

const mid = (lm, a, b) => [(lm[a][0] + lm[b][0]) / 2, (lm[a][1] + lm[b][1]) / 2];
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

export function classifyView(lm) {
  const spread = Math.abs(lm[LM.L_SHO][0] - lm[LM.R_SHO][0]);
  const torso = Math.abs(mid(lm, LM.L_HIP, LM.R_HIP)[1] - mid(lm, LM.L_SHO, LM.R_SHO)[1]);
  return spread / Math.max(torso, 1) > 0.6 ? 'face-on' : 'down-the-line';
}

/**
 * Finds the club shaft at address. The shaft and clubhead are in the P1 frame
 * but gone from that spot by the finish, so the pixels that change between P1
 * and P10, in a fan below the hands towards the ball, trace the club.
 * a, b: RGBA pixel arrays (same size). Returns {hands, clubhead} or null.
 */
export function findShaft(a, b, width, height, lm) {
  const hands = mid(lm, LM.L_WRIST, LM.R_WRIST);
  const ankle = mid(lm, LM.L_ANKLE, LM.R_ANKLE);
  const body = ankle[1] - lm[LM.NOSE][1];
  const side = Math.sign(hands[0] - ankle[0]) || 1;
  const [lo, hi] = side > 0 ? [15, 75] : [105, 165];
  const bins = new Float64Array(72), pts = [];
  for (let y = Math.ceil(hands[1] + 0.05 * body); y < Math.min(height, ankle[1] + 0.15 * body); y++) {
    for (let x = 0; x < width; x++) {
      if ((x - ankle[0]) * side <= 0.05 * body) continue;
      const i = (y * width + x) * 4;
      const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
      if (d <= 30) continue;
      const ang = Math.atan2(y - hands[1], x - hands[0]) * 180 / Math.PI;
      if (ang <= lo || ang >= hi) continue;
      const dist = Math.hypot(x - hands[0], y - hands[1]);
      const k = Math.min(71, Math.floor((ang + 180) / 5));
      bins[k] += dist; pts.push([ang, dist]);
    }
  }
  if (pts.length < 20) return null;
  let k = 0;
  for (let i = 1; i < 72; i++) if (bins[i] > bins[k]) k = i;
  const a0 = k * 5 - 180 + 2.5;
  const ds = pts.filter(p => Math.abs(p[0] - a0) < 4.6).map(p => p[1]).sort((x, y) => x - y);
  if (ds.length < 10) return null;
  const far = ds[Math.floor(0.98 * (ds.length - 1))];
  const r = a0 * Math.PI / 180;
  return { hands, clubhead: [hands[0] + far * Math.cos(r), hands[1] + far * Math.sin(r)] };
}

/** Reference lines measured once at P1, in analysis pixels. */
export function referenceLines(lm, shaft, view) {
  const hands = mid(lm, LM.L_WRIST, LM.R_WRIST);
  const shoulders = mid(lm, LM.L_SHO, LM.R_SHO);
  const hips = mid(lm, LM.L_HIP, LM.R_HIP);
  const ankle = mid(lm, LM.L_ANKLE, LM.R_ANKLE);
  const side = Math.sign(hands[0] - ankle[0]) || 1;
  const torso = Math.abs(hips[1] - shoulders[1]);
  const ball = shaft?.clubhead ?? [hands[0] + side * 0.9 * torso, ankle[1]];
  const back = Math.min(side * lm[LM.L_HIP][0], side * lm[LM.R_HIP][0]) * side;
  return {
    view, side, torso, ball, hands, shoulders, shaftFound: !!shaft,
    shaftPlane: [ball, hands],            // red
    shoulderPlane: [ball, shoulders],     // yellow
    hipLineX: back - side * 0.35 * torso,  // cyan, vertical line behind the backside
    headX: lm[LM.NOSE][0], headY: lm[LM.NOSE][1],
  };
}

/** Swing numbers. pos = indices of P1..P10 into frames/times. */
export function measure(frames, times, pos, ref, downswingSamples) {
  const L = i => frames[pos[i]];
  const { side, torso } = ref;
  const out = {};
  const ok = i => !!L(i);
  if (ok(0) && ok(6)) {
    const back = lm => Math.min(side * lm[LM.L_HIP][0], side * lm[LM.R_HIP][0]);
    out.hipShift = (back(L(6)) - back(L(0))) / torso;           // + = hips moved toward the ball
    out.headRise = (L(0)[LM.NOSE][1] - L(6)[LM.NOSE][1]) / torso; // + = head moved up
  }
  if (ref.view === 'down-the-line') {
    const [b, s] = ref.shoulderPlane;
    const above = [s[0], s[1] - 100];
    const sign = Math.sign(cross(b, s, above));
    if (ok(3)) out.topVsShoulderPlane = sign * cross(b, s, mid(L(3), LM.L_WRIST, LM.R_WRIST)) / Math.hypot(s[0] - b[0], s[1] - b[1]) / torso;
    if (ok(5)) {
      const h = mid(L(5), LM.L_WRIST, LM.R_WRIST);
      const [b2, h1] = ref.shaftPlane;
      const aboveYellow = sign * cross(b, s, h) > 0;
      const belowRed = cross(b2, h1, h) * cross(b2, h1, s) < 0;
      out.p6Zone = aboveYellow ? 'above' : belowRed ? 'below' : 'between';
    }
  } else if (ok(3)) {
    out.headSwayTop = Math.abs(L(3)[LM.NOSE][0] - L(0)[LM.NOSE][0]) / torso;
  }
  const t = i => times[pos[i]];
  if (downswingSamples >= 20) out.tempo = (t(3) - t(0)) / Math.max(1e-6, t(6) - t(3));
  return out;
}
