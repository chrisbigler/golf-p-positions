// Finds P1-P10 from the hand path measured by the pose model.
// Works on sample indices, so it does not care about frame rate or slow motion.
// Thresholds were tuned on three hand-picked swings (see test/events.test.mjs).

export const LM = { NOSE: 0, L_SHO: 11, R_SHO: 12, L_WRIST: 15, R_WRIST: 16, L_HIP: 23, R_HIP: 24, L_ANKLE: 27, R_ANKLE: 28 };

const mid = (lm, a, b) => (lm ? [(lm[a][0] + lm[b][0]) / 2, (lm[a][1] + lm[b][1]) / 2] : null);

function fillGaps(a) {
  const idx = a.map((v, i) => (v == null || Number.isNaN(v) ? -1 : i)).filter(i => i >= 0);
  if (!idx.length) throw new Error('No golfer found in the video.');
  return a.map((v, i) => {
    if (v != null && !Number.isNaN(v)) return v;
    let lo = -1, hi = -1;
    for (const j of idx) { if (j < i) lo = j; else { hi = j; break; } }
    if (lo < 0) return a[hi];
    if (hi < 0) return a[lo];
    return a[lo] + (a[hi] - a[lo]) * (i - lo) / (hi - lo);
  });
}

// median of 5, then mean of 3 (same as the Python prototype)
export function smooth(a) {
  const f = fillGaps(a), n = f.length;
  const med = f.map((_, i) => {
    const w = [];
    for (let k = -2; k <= 2; k++) w.push(f[Math.min(n - 1, Math.max(0, i + k))]);
    return w.sort((x, y) => x - y)[2];
  });
  return med.map((_, i) => (med[Math.max(0, i - 1)] + med[i] + med[Math.min(n - 1, i + 1)]) / 3);
}

function median(a) {
  const s = a.filter(v => v != null && !Number.isNaN(v)).sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : NaN;
}

/** frames: array (one per sample) of landmark maps {index: [x, y, visibility]} or null. */
export function detectPositions(frames) {
  const N = frames.length;
  if (N < 20) throw new Error('The clip is too short to find a swing.');
  const hy = smooth(frames.map(lm => mid(lm, LM.L_WRIST, LM.R_WRIST)?.[1]));
  const body = median(frames.map(lm => (lm ? (lm[LM.L_ANKLE][1] + lm[LM.R_ANKLE][1]) / 2 - lm[LM.NOSE][1] : null)));

  const shy = smooth(frames.map(lm => mid(lm, LM.L_SHO, LM.R_SHO)?.[1]));
  const seen = frames.map(Boolean);

  // The downswing is the fastest downward hand move that starts with the hands
  // above the shoulders, is tracked the whole way, and drops a good distance.
  // Checking that rules out people walking in or out of the shot.
  const vel = hy.map((v, i) => (i ? v - hy[i - 1] : 0));
  const order = vel.map((v, i) => i).filter(i => i > 0).sort((a, b) => vel[b] - vel[a]);
  const tried = [];
  let pick = null;
  for (const d of order) {
    if (tried.length >= 12) break;
    if (tried.some(t => Math.abs(t - d) < 6)) continue;
    tried.push(d);
    const c = swingAround(d);
    const tracked = seen.slice(c.tmin, c.imp + 1).every(Boolean);
    if (tracked && hy[c.tmin] < shy[c.tmin] && hy[c.imp] - hy[c.tmin] > 0.25 * body) { pick = c; break; }
  }
  const { imp, s, tmin, top } = pick ?? swingAround(tried[0] ?? 1);
  const ytop = hy[tmin];

  function swingAround(d) {
    // impact: lowest hands after the downswing
    let imp = d, j = d;
    while (j < N - 1 && hy[j + 1] > hy[imp] - 0.03 * body) { j++; if (hy[j] > hy[imp]) imp = j; }
    // backswing: walk back while hands are above their impact height
    let s = d;
    while (s > 0 && hy[s - 1] < hy[imp]) s--;
    let tmin = s;
    for (let i = s; i <= d; i++) if (hy[i] < hy[tmin]) tmin = i;
    let top = s;
    for (let i = s; i <= d; i++) if (hy[i] <= hy[tmin] + 0.015 * body) top = i;
    return { imp, s, tmin, top };
  }
  const D = Math.max(imp - top, 1);

  const lo = Math.max(0, s - 2 * (tmin - s) - 5);
  let yref = -Infinity;
  for (let i = lo; i <= s; i++) yref = Math.max(yref, hy[i]);
  const rise = f => (yref - hy[f]) / (yref - ytop);
  const drop = f => (hy[f] - ytop) / (hy[imp] - ytop);
  const first = (from, to, ok, fallback) => { for (let f = from; f < to; f++) if (ok(f)) return f; return fallback; };

  let p1 = lo;
  for (let f = lo; f < tmin; f++) if (rise(f) <= 0.03) p1 = f;
  p1 = Math.max(0, p1 - Math.max(6, Math.round(0.3 * D))); // step back into the still address
  const p2 = first(p1 + 1, tmin, f => rise(f) >= 0.11, p1 + 1);
  const p3 = first(p2 + 1, tmin + 1, f => rise(f) >= 0.62, p2 + 1);
  const p5 = first(top + 1, imp, f => drop(f) >= 0.55, top + 1);
  const p6 = first(p5 + 1, imp, f => drop(f) >= 0.91, p5 + 1);
  const p8 = imp + Math.max(1, Math.round(0.2 * D));
  const p9 = Math.max(p8 + 1, imp + Math.round(0.44 * D));
  let mpost = Infinity;
  for (let i = imp; i < N; i++) mpost = Math.min(mpost, hy[i]);
  const fin = first(imp, N, f => hy[f] <= mpost + 0.03 * body, N - 1);
  const p10 = Math.min(N - 1, Math.max(p9 + 1, fin + 2 * D));

  const out = [p1, p2, p3, top, p5, p6, imp, p8, p9, p10].map(v => Math.min(N - 1, Math.max(0, v)));
  for (let i = 1; i < 10; i++) if (out[i] <= out[i - 1]) out[i] = Math.min(N - 1, out[i - 1] + 1);
  const warnings = [];
  if (new Set(out).size < 10) warnings.push('The clip ends too soon after impact; some positions repeat.');
  if (D < 4) warnings.push('Few frames between the top and impact. Slow-motion video gives sharper P5-P8.');
  return { positions: out, warnings, body, downswingSamples: D };
}
