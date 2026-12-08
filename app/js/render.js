// Draws the reference lines on each P frame and builds the P1-P10 collage.

export const COLORS = { red: '#eb1e1e', yellow: '#ffd600', hip: '#00e5ff', white: '#ffffff' };

function extend([a, b], w, h) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const ts = [];
  if (dx) ts.push(-a[0] / dx, (w - a[0]) / dx);
  if (dy) ts.push(-a[1] / dy, (h - a[1]) / dy);
  const inside = ts.map(t => [a[0] + t * dx, a[1] + t * dy])
    .filter(p => p[0] >= -1 && p[0] <= w + 1 && p[1] >= -1 && p[1] <= h + 1);
  return inside.length >= 2 ? [inside[0], inside[inside.length - 1]] : [a, b];
}

function line(ctx, p, q, color, width, dash = []) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = width;
  ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke();
  ctx.restore();
}

/** frame: canvas at output size; ref: lines in analysis pixels; scale: output / analysis. */
export function drawLines(frame, ref, scale, label) {
  const ctx = frame.getContext('2d');
  const w = frame.width, h = frame.height, lw = Math.max(2, Math.round(w / 270));
  const S = p => [p[0] * scale, p[1] * scale];
  if (ref.view === 'down-the-line') {
    const r = extend(ref.shaftPlane.map(S), w, h);
    const y = extend(ref.shoulderPlane.map(S), w, h);
    line(ctx, r[0], r[1], COLORS.red, lw);
    line(ctx, y[0], y[1], COLORS.yellow, lw);
    const x = ref.hipLineX * scale;
    line(ctx, [x, h * 0.3], [x, h * 0.98], COLORS.hip, lw, [lw * 4, lw * 3]);
  } else {
    line(ctx, [ref.ball[0] * scale, 0], [ref.ball[0] * scale, h], COLORS.white, lw);
    line(ctx, [ref.headX * scale, 0], [ref.headX * scale, h], COLORS.white, lw, [lw * 4, lw * 3]);
  }
  if (label) {
    const fs = Math.round(w * 0.075);
    ctx.font = `bold ${fs}px system-ui, sans-serif`;
    ctx.lineWidth = Math.max(2, fs / 10); ctx.strokeStyle = '#111'; ctx.fillStyle = '#fff';
    ctx.strokeText(label, fs * 0.4, fs * 1.2); ctx.fillText(label, fs * 0.4, fs * 1.2);
  }
  return frame;
}

export function collage(frames, tileW = 360) {
  const tileH = Math.round(tileW * frames[0].height / frames[0].width), g = 4;
  const c = document.createElement('canvas');
  c.width = 2 * tileW + g; c.height = 5 * tileH + 4 * g;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#121212'; ctx.fillRect(0, 0, c.width, c.height);
  frames.forEach((f, i) => ctx.drawImage(f, (i % 2) * (tileW + g), Math.floor(i / 2) * (tileH + g), tileW, tileH));
  return c;
}

export const toBlob = (canvas, q = 0.85) => new Promise(r => canvas.toBlob(r, 'image/jpeg', q));
