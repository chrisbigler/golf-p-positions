// Plain-English feedback from the swing numbers. Each check says what was
// measured, whether it looks fine, and one drill. Thresholds are starting
// points: adjust them here as we learn what is normal for each golfer.

const pct = v => `${Math.round(Math.abs(v) * 100)}%`;

export function feedback(m, view) {
  const out = [];
  if (m.hipShift != null) {
    const v = m.hipShift;
    out.push({
      key: 'hipLine', title: 'Hip line (posture through the ball)',
      status: v < 0.07 ? 'good' : v < 0.13 ? 'watch' : 'fix',
      value: `${v >= 0 ? 'toward ball' : 'away from ball'} by ${pct(v)} of torso length`,
      detail: v < 0.07
        ? 'Your backside stayed on the hip line through impact. Posture held.'
        : 'Your hips moved toward the ball by impact (early extension). That makes you stand up through the hit, which costs contact and face control.',
      drill: v < 0.07 ? null : 'Wall drill: set up with your backside touching a wall (or a chair) and make slow swings keeping it there through impact.',
    });
  }
  if (m.headRise != null) {
    const v = m.headRise;
    out.push({
      key: 'head', title: 'Head height',
      status: v > 0.1 ? 'fix' : v < -0.15 ? 'watch' : 'good',
      value: `${v >= 0 ? 'up' : 'down'} ${pct(v)} of torso length at impact`,
      detail: v > 0.1 ? 'Your head rose before impact, a sign of standing up.'
        : v < -0.15 ? 'Your head dropped quite a bit coming down. Fine if contact is good; watch for fat shots.'
        : 'Your head height stayed steady.',
      drill: v > 0.1 ? 'Chin on a shelf: feel your chin stay at the same height until the ball is gone.'
        : v < -0.15 ? 'Feel taller through the downswing, chest staying over the ball.' : null,
    });
  }
  if (m.topVsShoulderPlane != null) {
    const v = m.topVsShoulderPlane;
    out.push({
      key: 'top', title: 'Hands at the top vs the yellow line',
      status: v > 0.15 || v < -0.4 ? 'watch' : 'good',
      value: `${v >= 0 ? 'above' : 'below'} the line by ${pct(v)} of torso length`,
      detail: v > 0.15 ? 'Your hands finish above the yellow line, an upright, steep backswing. It works if you shallow the club coming down (see next check).'
        : v < -0.4 ? 'Your hands finish well under the yellow line, a flat, around-the-body backswing.'
        : 'Your hands finish near the yellow line, a neutral top position.',
      drill: v > 0.15 ? 'Take the club back wider and lower: feel the hands work more around you, less straight up.' : null,
    });
  }
  if (m.p6Zone) {
    const z = m.p6Zone;
    out.push({
      key: 'p6', title: 'Delivery (P6) between the lines',
      status: z === 'between' ? 'good' : z === 'above' ? 'fix' : 'watch',
      value: { between: 'between red and yellow', above: 'above yellow', below: 'below red' }[z],
      detail: z === 'between' ? 'Coming down, your hands are between the red and yellow lines. That is the on-plane window.'
        : z === 'above' ? 'Coming down, your hands are above the yellow line, an over-the-top move that tends to pull or slice.'
        : 'Coming down, your hands are under the red line, which can mean the club is stuck behind you (blocks or hooks).',
      drill: z === 'above' ? 'Pump drill: from the top, rehearse dropping the hands to hip height, then swing through.'
        : z === 'below' ? 'Feel the chest keep turning through impact so the arms can catch up.' : null,
    });
  }
  if (m.headSwayTop != null) {
    const v = m.headSwayTop;
    out.push({
      key: 'sway', title: 'Head sway in the backswing',
      status: v > 0.25 ? 'watch' : 'good',
      value: `${pct(v)} of torso length`,
      detail: v > 0.25 ? 'Your head moves a lot sideways going back, which makes the low point harder to repeat.' : 'Your head stays fairly centred going back.',
      drill: v > 0.25 ? 'Turn around your trail hip instead of sliding: feel the trail knee stay flexed.' : null,
    });
  }
  if (m.tempo != null) {
    const v = m.tempo;
    out.push({
      key: 'tempo', title: 'Tempo (backswing : downswing)',
      status: v >= 2.4 && v <= 3.6 ? 'good' : 'watch',
      value: `${v.toFixed(1)} : 1`,
      detail: `Tour players average about 3 : 1. ${v < 2.4 ? 'Your backswing is quick compared with your downswing.' : v > 3.6 ? 'Your backswing is slow compared with your downswing.' : 'Yours is in the normal range.'}`,
      drill: v < 2.4 ? 'Count "one-two-three" to the top and "four" at impact.' : null,
    });
  }
  if (view !== 'down-the-line') {
    out.push({ key: 'view', title: 'Camera angle', status: 'watch', value: 'face-on',
      detail: 'Plane checks need a down-the-line video (camera behind the hands, pointing at the target).', drill: null });
  }
  return out;
}

export function headline(items) {
  return items.find(i => i.status === 'fix') ?? items.find(i => i.status === 'watch') ?? null;
}
