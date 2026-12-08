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
