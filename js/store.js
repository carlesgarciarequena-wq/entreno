// Estado de la app guardado en IndexedDB (con copia en localStorage como respaldo).
const DB = 'tracker-entreno', STORE = 'kv', KEY = 'state', LS_KEY = 'tracker-entreno-state';

function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbGet() {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY);
    tx.onsuccess = () => res(tx.result || null);
    tx.onerror = () => rej(tx.error);
  });
}
async function idbSet(v) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(v, KEY);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

export function emptyState(plan) {
  return {
    version: 1,
    plan,
    archivedPlans: [],
    logs: [],      // entrenos de gimnasio importados
    runs: [],      // carreras registradas
    done: {},      // { 'YYYY-MM-DD': { sessionId: true } }
    mapping: {},   // nombre Strong -> nombre del plan
    increments: {},
    importedCSV: false,
    createdAt: new Date().toISOString(),
  };
}

export async function loadState() {
  try { const v = await idbGet(); if (v) return v; } catch (e) { /* sigue con localStorage */ }
  try { const s = localStorage.getItem(LS_KEY); if (s) return JSON.parse(s); } catch (e) { /* nada */ }
  return null;
}

let timer = null;
export function saveState(state) {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const copy = JSON.parse(JSON.stringify(state));
    try { await idbSet(copy); } catch (e) { /* respaldo abajo */ }
    try { localStorage.setItem(LS_KEY, JSON.stringify(copy)); } catch (e) { /* cuota llena: IndexedDB basta */ }
  }, 150);
}

export async function requestPersistence() {
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* opcional */ }
}
