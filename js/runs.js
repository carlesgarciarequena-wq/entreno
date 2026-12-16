// Running: lectura de capturas de Strava / Garmin (OCR) y utilidades.
import { parseNum, parseDuration, norm, iso, uid } from './util.js';

const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
let loading = null;

function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = TESSERACT_URL;
    s.onload = () => resolve(window.Tesseract);
    s.onerror = () => { loading = null; reject(new Error('No se pudo cargar el lector de texto. Necesitas internet para leer capturas.')); };
    document.head.appendChild(s);
  });
  return loading;
}

export async function ocrImage(file, onProgress) {
  const T = await loadTesseract();
  const { data } = await T.recognize(file, 'spa+eng', {
    logger: (m) => { if (onProgress && m.status === 'recognizing text') onProgress(m.progress); },
  });
  return data.text || '';
}

// Saca distancia, tiempo y ritmo del texto de una captura.
export function parseRunText(text) {
  const t = String(text || '').replace(/[|]/g, ' ');
  let km = null;
  const kms = [...t.matchAll(/(\d{1,3}(?:[.,]\d{1,2})?)\s*km(?!\s*\/|\/h)/gi)].map((m) => parseNum(m[1])).filter((v) => v > 0.3 && v < 100);
  if (kms.length) km = kms[0];
  const paces = [...t.matchAll(/(\d{1,2}:\d{2})\s*(?:min)?\s*\/\s*km/gi)].map((m) => parseDuration(m[1]));
  const timeTokens = [...t.matchAll(/(?<![\d:])(\d{1,2}:\d{2}(?::\d{2})?)(?!\s*(?:min)?\s*\/\s*km)(?![\d:])/gi)].map((m) => parseDuration(m[1]));
  let seconds = null;
  const plausible = timeTokens.filter((s) => s && s >= 300 && (!km || (s / km > 150 && s / km < 600)));
  if (plausible.length) seconds = Math.max(...plausible);
  if (!seconds && km && paces.length) seconds = Math.round(paces[0] * km);
  return { km, seconds, pace: paces[0] || (km && seconds ? seconds / km : null) };
}

export function runKmFromSession(s) { return typeof s.km === 'number' ? s.km : null; }

// --- CSV de Strava (activities.csv del archivo de exportación) ---
const ES_M = { ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5, jul: 6, ago: 7, sep: 8, sept: 8, oct: 9, nov: 10, dic: 11 };
const EN_M = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };

function csvRows(text) {
  const rows = []; let row = []; let cur = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

// Strava guarda la hora en UTC: "13 dic 2025, 16:05:31" o "Dec 13, 2025, 4:05:31 PM"
export function parseStravaDate(s) {
  const t = String(s || '').trim().toLowerCase();
  let m = t.match(/^(\d{1,2})\s+([a-z]+)\.?\s+(\d{4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  let y, mo, d, h, mi;
  if (m && ES_M[m[2]] != null) { d = +m[1]; mo = ES_M[m[2]]; y = +m[3]; h = +m[4]; mi = +m[5]; }
  else {
    m = t.match(/^([a-z]+)\.?\s+(\d{1,2}),\s*(\d{4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?/);
    if (!m || EN_M[m[1]] == null) return null;
    mo = EN_M[m[1]]; d = +m[2]; y = +m[3]; h = +m[4] % 12 + (m[6] === 'pm' ? 12 : 0); mi = +m[5];
    if (!m[6]) h = +m[4];
  }
  return iso(new Date(Date.UTC(y, mo, d, h, mi))); // fecha local del móvil
}

const RUN_TYPES = ['carrera', 'run', 'carrera virtual', 'virtual run', 'trail run', 'carrera por montana', 'carrera en cinta'];

export function parseStravaCSV(text) {
  const rows = csvRows(String(text || '')).filter((r) => r.length > 3);
  if (!rows.length) return [];
  const head = rows[0].map(norm);
  const first = (...n) => head.findIndex((h) => n.includes(h));
  const last = (...n) => { for (let i = head.length - 1; i >= 0; i--) if (n.includes(head[i])) return i; return -1; };
  const iId = first('id de actividad', 'activity id'), iDate = first('fecha de la actividad', 'activity date'),
    iType = first('tipo de actividad', 'activity type'), iName = first('nombre de la actividad', 'activity name'),
    iMov = first('tiempo en movimiento', 'moving time'), iEl = first('tiempo transcurrido', 'elapsed time'),
    iDistKm = first('distancia', 'distance'), iDistM = last('distancia', 'distance');
  if (iDate < 0 || iType < 0 || iDistKm < 0) throw new Error('El archivo no parece el activities.csv de Strava.');
  const out = [];
  for (const r of rows.slice(1)) {
    if (!RUN_TYPES.includes(norm(r[iType]))) continue;
    const date = parseStravaDate(r[iDate]);
    if (!date) continue;
    let km = iDistM !== iDistKm ? parseFloat(r[iDistM]) / 1000 : NaN;
    if (!Number.isFinite(km) || km <= 0) km = parseNum(r[iDistKm]);
    const seconds = Math.round(parseFloat(r[iMov]) || parseFloat(r[iEl]) || 0);
    if (!km || !seconds) continue;
    out.push({ stravaId: iId >= 0 ? r[iId] : null, date, km: Math.round(km * 100) / 100, seconds, name: iName >= 0 ? r[iName] : '' });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// Estimación de marcas con la fórmula de Riegel (T2 = T1 · (D2/D1)^1.06) usando el mejor esfuerzo reciente de igual o mayor distancia.
export const TARGETS = [{ label: '5K', km: 5 }, { label: '10K', km: 10 }, { label: '15K', km: 15 }, { label: 'Media', km: 21.0975 }];
export function predictRaces(runs, today, days = 90) {
  const since = new Date(today); since.setDate(since.getDate() - days);
  const sinceISO = since.toISOString().slice(0, 10);
  const recent = runs.filter((r) => r.date >= sinceISO && r.km >= 3 && r.seconds > 0);
  if (!recent.length) return null;
  return TARGETS.map((t) => {
    let best = null;
    // Carreras de al menos el 80 % de la distancia objetivo: se puede estimar hacia abajo (de 21 a 15), no hacia arriba.
    let pool = recent.filter((r) => r.km >= t.km * 0.8);
    // Si no hay ninguna, la más cercana en distancia
    if (!pool.length) {
      const near = [...recent].sort((a, b) => Math.abs(Math.log(a.km / t.km)) - Math.abs(Math.log(b.km / t.km)))[0];
      pool = near ? [near] : [];
    }
    for (const r of pool) {
      const sec = r.seconds * (t.km / r.km) ** 1.06;
      if (!best || sec < best.sec) best = { sec, from: r };
    }
    return { ...t, ...(best || {}) };
  });
}
