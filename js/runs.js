// Running: lectura de capturas de Strava / Garmin (OCR) y utilidades.
import { parseNum, parseDuration } from './util.js';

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
