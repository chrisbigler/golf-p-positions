// Saved swing records, kept on the phone in IndexedDB.
// A record: {id, date, golfer, club, view, handed, times, metrics, feedback, collage (Blob), frames ([Blob x10])}

const DB = 'swing-app', STORE = 'swings';

function open() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' }).createIndex('date', 'date');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
  });
}

export const saveSwing = rec => tx('readwrite', s => s.put(rec));
export const getSwing = id => tx('readonly', s => s.get(id));
export const deleteSwing = id => tx('readwrite', s => s.delete(id));
export async function listSwings() {
  const all = await tx('readonly', s => s.getAll());
  return all.sort((a, b) => b.date.localeCompare(a.date));
}
export async function askPersistentStorage() {
  try { return await navigator.storage?.persist?.(); } catch { return false; }
}

const toDataUrl = blob => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
const fromDataUrl = async u => (await fetch(u)).blob();

/** One JSON file with every swing (images included), for backup or moving phones. */
export async function exportAll() {
  const swings = await listSwings();
  const out = [];
  for (const s of swings) out.push({ ...s, collage: await toDataUrl(s.collage), frames: await Promise.all(s.frames.map(toDataUrl)) });
  return new Blob([JSON.stringify({ app: 'swing-check', version: 1, exported: new Date().toISOString(), swings: out })], { type: 'application/json' });
}

/** Adds swings from an export file; ones already on the phone are skipped. Returns how many were added. */
export async function importAll(file) {
  const data = JSON.parse(await file.text());
  if (data.app !== 'swing-check' || !Array.isArray(data.swings)) throw new Error('That is not a Swing Check backup file.');
  const have = new Set((await listSwings()).map(s => s.id));
  let added = 0;
  for (const s of data.swings) {
    if (have.has(s.id)) continue;
    await saveSwing({ ...s, collage: await fromDataUrl(s.collage), frames: await Promise.all(s.frames.map(fromDataUrl)) });
    added++;
  }
  return added;
}
