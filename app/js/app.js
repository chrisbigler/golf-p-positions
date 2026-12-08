import { openVideo, analyseVideo, loadPoseModel, seek, grab, ANALYSIS_WIDTH } from './extract.js';
import { detectPositions } from './events.js';
import { classifyView, findShaft, referenceLines, measure } from './measure.js';
import { feedback, headline } from './feedback.js';
import { drawLines, collage, toBlob } from './render.js';
import { saveSwing, listSwings, getSwing, deleteSwing, askPersistentStorage } from './store.js';

const $ = s => document.querySelector(s);
const CLUBS = ['Driver', 'Wood', 'Iron', 'Wedge'];
const state = { club: localStorage.getItem('club') || 'Driver' };
const urls = [];
const url = blob => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
const freeUrls = () => { while (urls.length) URL.revokeObjectURL(urls.pop()); };

function show(id) {
  for (const s of document.querySelectorAll('main > section')) s.hidden = s.id !== id;
  window.scrollTo(0, 0);
}

function setProgress(label, frac) {
  $('#progress-label').textContent = label;
  $('#progress-bar').style.width = `${Math.round((frac ?? 0) * 100)}%`;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- home ----------
function renderClubs() {
  $('#clubs').innerHTML = CLUBS.map(c => `<button type="button" class="chip${c === state.club ? ' on' : ''}" data-club="${c}">${c}</button>`).join('');
}

async function renderHistory() {
  freeUrls();
  const swings = await listSwings();
  const names = [...new Set(swings.map(s => s.golfer).filter(Boolean))];
  $('#golfers').innerHTML = names.map(n => `<option value="${esc(n)}">`).join('');
  const filter = $('#history-filter').value;
  $('#history-filter').innerHTML = ['<option value="">Everyone</option>', ...names.map(n => `<option${n === filter ? ' selected' : ''}>${esc(n)}</option>`)].join('');
  const shown = swings.filter(s => !filter || s.golfer === filter);
  $('#history').innerHTML = shown.length ? shown.map(s => {
    const top = headline(s.feedback);
    const hip = s.metrics.hipShift;
    return `<button class="card swing" data-id="${s.id}">
      <img src="${url(s.frames[6])}" alt="">
      <div><b>${esc(s.golfer || 'Golfer')} · ${esc(s.club)}</b>
      <small>${new Date(s.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</small>
      <small>${top ? `<span class="dot ${top.status}"></span>${esc(top.title)}` : '<span class="dot good"></span>All checks look good'}</small>
      ${hip != null ? `<small>Hip line ${Math.round(hip * 100)}%${s.metrics.tempo ? ` · Tempo ${s.metrics.tempo.toFixed(1)}:1` : ''}</small>` : ''}</div>
    </button>`;
  }).join('') : '<p class="muted">No swings yet. Film one from behind your hands (down the line), then tap Analyze.</p>';
}

// ---------- analysis ----------
async function nearestPose(frames, i) {
  for (let k = 0; k < frames.length; k++) {
    if (frames[i + k]) return frames[i + k];
    if (frames[i - k]) return frames[i - k];
  }
  return null;
}

async function analyse(file) {
  show('working');
  const golfer = $('#golfer').value.trim();
  localStorage.setItem('golfer', golfer);
  setProgress('Loading the pose model (first time takes a moment)…', 0);
  const [video] = await Promise.all([openVideo(file), loadPoseModel()]);
  const { times, frames, size } = await analyseVideo(video, f => setProgress('Tracking your swing…', f * 0.85));
  setProgress('Finding P1-P10…', 0.87);
  const det = detectPositions(frames);
  const pos = det.positions;
  const lmP1 = await nearestPose(frames, pos[0]);
  if (!lmP1) throw new Error('Could not find the golfer at address.');

  const pixels = async i => {
    await seek(video, times[pos[i]]);
    const c = grab(video, ANALYSIS_WIDTH);
    return c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  };
  const view = classifyView(lmP1);
  const shaft = view === 'down-the-line' ? findShaft(await pixels(0), await pixels(9), size[0], size[1], lmP1) : null;
  const ref = referenceLines(lmP1, shaft, view);
  const metrics = measure(frames, times, pos, ref, det.downswingSamples);
  const fb = feedback(metrics, view);

  setProgress('Drawing lines…', 0.92);
  const outW = Math.min(1080, video.videoWidth);
  const drawn = [];
  for (let i = 0; i < 10; i++) {
    await seek(video, times[pos[i]]);
    const c = grab(video, outW);
    drawn.push(drawLines(c, ref, c.width / size[0], `P${i + 1}`));
  }
  const rec = {
    id: crypto.randomUUID?.() ?? String(Date.now()),
    date: new Date().toISOString(),
    golfer, club: state.club, view,
    handed: view === 'down-the-line' ? (ref.side > 0 ? 'right' : 'left') : null,
    times: pos.map(i => times[i]), metrics, feedback: fb,
    warnings: [...det.warnings, ...(view === 'down-the-line' && !shaft ? ['Could not see the club at address, so the red line is estimated from the hands.'] : [])],
    source: file.name,
    collage: await toBlob(collage(drawn)),
    frames: await Promise.all(drawn.map(c => toBlob(c, 0.8))),
  };
  URL.revokeObjectURL(video.src);
  await saveSwing(rec);
  askPersistentStorage();
  return rec;
}

// ---------- result ----------
function renderResult(rec) {
  freeUrls();
  const top = headline(rec.feedback);
  $('#result-title').textContent = `${rec.golfer || 'Golfer'} · ${rec.club}`;
  $('#result-meta').textContent = `${new Date(rec.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}${rec.handed ? ` · ${rec.handed}-handed` : ''} · ${rec.view}`;
  $('#focus').innerHTML = top
    ? `<span class="dot ${top.status}"></span><div><b>Focus: ${esc(top.title)}</b><p>${esc(top.detail)}</p>${top.drill ? `<p class="drill">Try: ${esc(top.drill)}</p>` : ''}</div>`
    : '<span class="dot good"></span><div><b>Nice swing</b><p>Every check is in the normal range.</p></div>';
  $('#warnings').innerHTML = (rec.warnings || []).map(w => `<p class="warn">${esc(w)}</p>`).join('');
  $('#collage').src = url(rec.collage);
  $('#checks').innerHTML = rec.feedback.map(f => `<details class="card check"${f.status !== 'good' ? ' open' : ''}>
    <summary><span class="dot ${f.status}"></span><b>${esc(f.title)}</b><small>${esc(f.value)}</small></summary>
    <p>${esc(f.detail)}</p>${f.drill ? `<p class="drill">Try: ${esc(f.drill)}</p>` : ''}</details>`).join('');
  $('#frames').innerHTML = rec.frames.map((b, i) => `<figure><img src="${url(b)}" alt="P${i + 1}" loading="lazy"></figure>`).join('');
  $('#result').dataset.id = rec.id;
  delete $('#delete').dataset.armed; $('#delete').textContent = 'Delete this swing';
  show('result');
}

async function share(rec) {
  const file = new File([rec.collage], `swing-${rec.date.slice(0, 10)}.jpg`, { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Swing check' }); } catch { /* cancelled */ }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  }
}

// ---------- wiring ----------
$('#golfer').value = localStorage.getItem('golfer') || '';
renderClubs();
renderHistory();
$('#clubs').addEventListener('click', e => {
  const c = e.target.dataset.club;
  if (c) { state.club = c; localStorage.setItem('club', c); renderClubs(); }
});
$('#history-filter').addEventListener('change', renderHistory);
$('#pick').addEventListener('click', () => $('#file').click());
$('#file').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    renderResult(await analyse(file));
  } catch (err) {
    console.error(err);
    $('#error-text').textContent = err.message || String(err);
    show('error');
  }
});
$('#history').addEventListener('click', async e => {
  const id = e.target.closest('[data-id]')?.dataset.id;
  if (id) renderResult(await getSwing(id));
});
for (const b of document.querySelectorAll('[data-home]')) b.addEventListener('click', () => { show('home'); renderHistory(); });
$('#share').addEventListener('click', async () => share(await getSwing($('#result').dataset.id)));
$('#delete').addEventListener('click', async e => {
  const b = e.currentTarget;
  if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Tap again to delete'; return; }
  delete b.dataset.armed; b.textContent = 'Delete this swing';
  await deleteSwing($('#result').dataset.id);
  show('home'); renderHistory();
});
$('#collage').addEventListener('click', () => $('#collage').classList.toggle('zoom'));
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
window.swingApp = { analyse, renderResult }; // used by the automated test
