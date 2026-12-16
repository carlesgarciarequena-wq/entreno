// Lectura de entrenos de Strong: texto compartido y exportación CSV.
import { MONTHS, iso, parseNum, norm } from './util.js';

const EN_MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const SET_RE = /^(?:serie|set)\s+([^:]+):\s*(.*)$/i;
const LB = 0.45359237;

export function parseStrongDate(line) {
  const l = line.toLowerCase();
  let m = l.match(/(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})(?:[^\d]+(\d{1,2}):(\d{2}))?/);
  if (m) {
    const mi = MONTHS.indexOf(m[2]);
    if (mi >= 0) return { date: iso(new Date(+m[3], mi, +m[1])), time: m[4] ? `${m[4].padStart(2, '0')}:${m[5]}` : null };
  }
  m = l.match(/([a-z]+)\s+(\d{1,2}),\s*(\d{4})(?:[^\d]+(\d{1,2}):(\d{2}))?/);
  if (m) {
    const mi = EN_MONTHS.indexOf(m[1]);
    if (mi >= 0) return { date: iso(new Date(+m[3], mi, +m[2])), time: m[4] ? `${m[4].padStart(2, '0')}:${m[5]}` : null };
  }
  m = l.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: null };
  return null;
}

// "80 kg × 15", "12,5 kg x 8 @ 8", "15 rep.", "+10 kg × 8", "-20 kg × 6", "100 lb × 5"
export function parseSetBody(body) {
  const b = body.trim();
  let rpe = null;
  const r = b.match(/@\s*(\d+(?:[.,]\d+)?)/);
  if (r) rpe = parseNum(r[1]);
  let m = b.match(/^([+-]?\d+(?:[.,]\d+)?)\s*(kg|lb|lbs)\s*[×x*]\s*(\d+)/i);
  if (m) {
    let kg = parseNum(m[1]);
    if (/lb/i.test(m[2])) kg = Math.round(kg * LB * 100) / 100;
    return { kg, reps: parseInt(m[3], 10), rpe };
  }
  m = b.match(/^(\d+)\s*(rep|reps|repeticiones)?\.?/i);
  if (m && (m[2] || /^\d+\s*$/.test(b) || /rep/i.test(b))) return { kg: null, reps: parseInt(m[1], 10), rpe };
  return null; // cardio u otro formato
}

export function weightWarning(sets) {
  // Avisa de pesos que no son múltiplo de 0,25 kg o que se salen del resto de series por poco (errores de tecleo).
  const out = [];
  sets.forEach((s, i) => {
    if (s.kg == null) return;
    const q = Math.round(s.kg * 100);
    if (q % 25 !== 0) {
      const fix = Math.round(s.kg * 4) / 4;
      out.push({ set: i, kg: s.kg, fix: Number.isInteger(fix * 2) ? fix : Math.round(s.kg * 2) / 2 });
    }
  });
  return out;
}

export function parseStrongText(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n').map((l) => l.trim());
  const res = { name: null, date: null, time: null, exercises: [], errors: [] };
  let cur = null;
  let headerSeen = 0;
  for (const line of lines) {
    if (!line) { cur = null; continue; }
    if (/^https?:\/\//i.test(line)) continue;
    const sm = line.match(SET_RE);
    if (sm) {
      if (!cur) { res.errors.push(`Serie sin ejercicio: "${line}"`); continue; }
      const label = sm[1].trim();
      const parsed = parseSetBody(sm[2]);
      if (!parsed) continue;
      parsed.warmup = /^w/i.test(label);
      cur.sets.push(parsed);
      continue;
    }
    if (!res.name && headerSeen === 0) { res.name = line; headerSeen = 1; continue; }
    if (!res.date && headerSeen === 1) {
      const d = parseStrongDate(line);
      if (d) { res.date = d.date; res.time = d.time; headerSeen = 2; continue; }
    }
    cur = { strongName: line, sets: [] };
    res.exercises.push(cur);
  }
  res.exercises = res.exercises.filter((e) => e.sets.length);
  res.exercises.forEach((e) => { e.warnings = weightWarning(e.sets); });
  if (!res.exercises.length) res.errors.push('No he encontrado ejercicios con series. ¿Has pegado el texto completo de Strong?');
  return res;
}

// --- CSV de exportación de Strong ---
function splitCSVLine(line, sep) {
  const out = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur);
  return out;
}

export function parseStrongCSV(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n').filter((l) => l.trim());
  if (!lines.length) return [];
  const sep = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
  const head = splitCSVLine(lines[0], sep).map((h) => norm(h));
  // Admite cabeceras en inglés y en español ("Nombre de entrenamiento", "Rep.", etc.)
  const col = (...names) => head.findIndex((h) => names.map(norm).includes(h));
  const iDate = col('date', 'fecha'), iName = col('workout name', 'nombre de entrenamiento', 'nombre del entrenamiento', 'entrenamiento'),
    iEx = col('exercise name', 'nombre del ejercicio', 'nombre de ejercicio', 'ejercicio'), iOrder = col('set order', 'orden de la serie', 'serie'),
    iW = col('weight', 'peso'), iR = col('reps', 'rep', 'rep.', 'repeticiones'), iRpe = col('rpe'), iUnit = col('weight unit', 'unidad de peso');
  if (iDate < 0 || iEx < 0 || iR < 0) throw new Error('El CSV no parece una exportación de Strong (faltan columnas Date / Exercise Name / Reps).');
  const workouts = new Map();
  for (const line of lines.slice(1)) {
    const c = splitCSVLine(line, sep);
    const d = parseStrongDate(c[iDate] || '');
    if (!d) continue;
    const reps = Math.round(parseNum(c[iR]) || 0);
    if (!reps) continue;
    const key = `${c[iDate]}|${iName >= 0 ? c[iName] : ''}`;
    if (!workouts.has(key)) workouts.set(key, { name: iName >= 0 ? c[iName] : 'Strong', date: d.date, time: d.time, exercises: [] });
    const w = workouts.get(key);
    const exName = c[iEx].trim();
    let ex = w.exercises.find((e) => e.strongName === exName);
    if (!ex) { ex = { strongName: exName, sets: [] }; w.exercises.push(ex); }
    let kg = iW >= 0 ? parseNum(c[iW]) : null;
    if (kg === 0) kg = null;
    if (kg != null && iUnit >= 0 && /lb/i.test(c[iUnit] || '')) kg = Math.round(kg * LB * 100) / 100;
    const order = iOrder >= 0 ? String(c[iOrder] || '') : '';
    ex.sets.push({ kg, reps, rpe: iRpe >= 0 ? parseNum(c[iRpe]) : null, warmup: /^w/i.test(order) });
  }
  return [...workouts.values()].sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
}
