// Sobrecarga progresiva: 1RM estimado, historial por ejercicio y peso sugerido.
import { liftKey, defaultIncrement } from './exercises.js';
import { num, fmtDayShort as fmtShort } from './util.js';

export function rpeNum(rpe) {
  if (rpe == null || rpe === '') return null;
  const s = String(rpe).replace(',', '.');
  if (s.includes('-')) { const [a, b] = s.split('-').map(Number); return (a + b) / 2; }
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

// "6-8" -> {lo:6,hi:8}; esquemas "1x6 + 3x8" -> varios bloques.
export function parseScheme(sets, reps) {
  const r = String(reps || '').replace(/\s/g, '');
  if (r.includes('x')) {
    return r.split('+').map((p) => {
      const [s, rr] = p.split('x');
      const [lo, hi] = rr.split('-').map(Number);
      return { sets: Number(s), lo, hi: hi || lo };
    });
  }
  const [lo, hi] = r.split('-').map(Number);
  return [{ sets: Number(sets), lo: lo || 0, hi: hi || lo || 0 }];
}
export function mainBlock(blocks) { return blocks.reduce((a, b) => (b.sets > a.sets ? b : a), blocks[0]); }
export function targetLabel(ex) {
  return String(ex.reps).includes('x') ? `${ex.reps} @${String(ex.rpe).replace('.', ',')}` : `${ex.sets}×${ex.reps} @${String(ex.rpe).replace('.', ',')}`;
}

// Epley con repeticiones en reserva: e1RM = kg · (1 + (reps + RIR) / 30)
export function e1rm(kg, reps, rpe = 8) { return kg * (1 + (reps + (10 - rpe)) / 30); }
export function weightFor(e1, reps, rpe = 8) { return e1 / (1 + (reps + (10 - rpe)) / 30); }
export function roundTo(x, inc, mode = 'down') {
  const f = mode === 'down' ? Math.floor : Math.round;
  return Math.max(0, f(x / inc + 1e-9) * inc);
}

export function incrementFor(state, planName) {
  return (state.increments && state.increments[liftKey(planName)]) || defaultIncrement(planName);
}

function resolvedName(state, e) {
  return (state.mapping && state.mapping[e.strongName]) || e.exercise || null;
}

// Historial de un ejercicio (con su movimiento equivalente), ordenado por fecha.
export function history(state, planName, beforeDate = null) {
  const key = liftKey(planName);
  const out = [];
  for (const log of state.logs || []) {
    if (beforeDate && log.date >= beforeDate) continue;
    for (const e of log.exercises || []) {
      const n = resolvedName(state, e);
      if (!n || liftKey(n) !== key) continue;
      const work = (e.sets || []).filter((s) => !s.warmup);
      if (!work.length) continue;
      out.push({ date: log.date, sets: work, rpe: e.rpe ?? null, target: e.target || null, name: n });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export function entryE1(entry) {
  let best = null;
  for (const s of entry.sets) {
    if (s.kg == null || s.kg <= 0) continue;
    const r = s.rpe ?? entry.rpe ?? rpeNum(entry.target?.rpe) ?? 8;
    const v = e1rm(s.kg, s.reps, r);
    if (best == null || v > best) best = v;
  }
  return best;
}
export function topKg(entry) {
  const ks = entry.sets.map((s) => s.kg).filter((k) => k != null);
  return ks.length ? Math.max(...ks) : null;
}
export function entrySummary(entry) {
  const kg = topKg(entry);
  const reps = entry.sets.map((s) => s.reps).join('/');
  return kg == null ? `PC × ${reps}` : `${num(kg, 2)}×${reps}`;
}
export function entryVolume(entry) {
  return entry.sets.reduce((a, s) => a + (s.kg || 0) * s.reps, 0);
}

// Peso sugerido para un ejercicio del plan en una fecha.
export function suggest(state, ex, date) {
  const H = history(state, ex.name, date);
  const blocks = parseScheme(ex.sets, ex.reps);
  const main = mainBlock(blocks);
  const rpe = rpeNum(ex.rpe) ?? 8;
  const inc = incrementFor(state, ex.name);
  if (!H.length) return { kind: 'calibrate', label: 'Calibrar', status: 'new', last: 'sin historial' };
  const last = H[H.length - 1];
  const lastKg = topKg(last);
  const age = Math.round((new Date(date) - new Date(last.date)) / 86400000);
  const lastText = entrySummary(last) + (age > 21 ? ` (${fmtShort(last.date)})` : '');
  const allTop = last.sets.every((s) => s.reps >= main.hi);
  const below = last.sets.some((s) => s.reps < main.lo);
  const rpeHigh = last.rpe != null && last.rpe > rpe + 0.5;

  // Ejercicios con el propio peso (lastre opcional)
  if (ex.bodyweight || lastKg == null) {
    const extra = lastKg || 0;
    if (allTop && !rpeHigh) return { kind: 'bw', label: `+${num(extra + inc, 2)} kg`, kg: extra + inc, status: 'up', last: lastText, note: 'Lastre' };
    if (below && extra > 0) return { kind: 'bw', label: extra - inc > 0 ? `+${num(extra - inc, 2)} kg` : 'PC', kg: Math.max(0, extra - inc), status: 'down', last: lastText };
    return { kind: 'bw', label: extra ? `+${num(extra, 2)} kg` : 'PC', kg: extra, status: 'eq', last: lastText, note: 'Busca +1 rep' };
  }

  const sameTarget = last.target && String(last.target.reps) === String(ex.reps) && Math.abs((rpeNum(last.target.rpe) ?? rpe) - rpe) < 0.3;
  const e1 = entryE1(last);
  let kgMain;
  let note = null;
  if (sameTarget) {
    if (allTop && !rpeHigh) { kgMain = lastKg + inc; note = 'Sube peso'; }
    else if (below || rpeHigh) {
      const prev = H[H.length - 2];
      const prevBelow = prev && prev.sets.some((s) => s.reps < main.lo);
      kgMain = prevBelow ? roundTo(lastKg * 0.95, inc) : lastKg;
      note = prevBelow ? 'Baja un 5 %' : 'Mismo peso, completa las reps';
    } else { kgMain = lastKg; note = 'Mismo peso, +1 rep'; }
  } else {
    const repsMid = Math.round((main.lo + main.hi) / 2);
    kgMain = roundTo(weightFor(e1, repsMid, rpe), inc, 'round');
    // Si en la última sesión superó el rango con margen, no bajes del peso que ya movió
    if (allTop && kgMain < lastKg && main.hi <= (last.target ? Math.max(...parseScheme(last.target.sets, last.target.reps).map((b) => b.hi)) : 99)) kgMain = lastKg;
    note = 'Calculado con tu 1RM estimado';
  }
  const parts = blocks.length > 1
    ? blocks.map((b) => {
      const k = b === main ? kgMain : roundTo(weightFor(e1, b.hi, rpe), inc, 'round');
      return { label: `${b.sets}×${b.lo === b.hi ? b.lo : `${b.lo}-${b.hi}`}`, kg: k };
    })
    : null;
  const status = kgMain > lastKg + 1e-9 ? 'up' : (kgMain < lastKg - 1e-9 && sameTarget ? 'down' : 'eq');
  return { kind: 'kg', kg: kgMain, label: `${num(kgMain, 2)} kg`, parts, status, last: lastText, note, e1 };
}

// Tendencia: puntos de 1RM estimado y estado (sube / mantiene / baja) con aviso de estancamiento.
export function trend(state, planName) {
  const H = history(state, planName);
  const pts = H.map((e) => ({ date: e.date, e1: entryE1(e), entry: e })).filter((p) => p.e1 != null);
  let status = 'eq';
  if (pts.length >= 2) {
    const a = pts[pts.length - 1].e1, b = pts[pts.length - 2].e1;
    if (a > b * 1.01) status = 'up';
    else if (pts.length >= 3 && a < b * 0.98 && b < pts[pts.length - 3].e1 * 0.98) status = 'down';
  } else if (pts.length === 1) status = 'new';
  let stalled = false;
  if (pts.length >= 4) {
    // Compara las 3 últimas sesiones con las 5 anteriores (no con récords de hace años)
    const before = Math.max(...pts.slice(-8, -3).map((p) => p.e1));
    const recent = Math.max(...pts.slice(-3).map((p) => p.e1));
    stalled = recent <= before * 1.005;
  }
  return { pts, status, stalled, history: H };
}

export const STALL_TIPS = [
  'Esta semana mantén el peso y busca solo +1 repetición por serie.',
  'Haz una mini-descarga: −10 % de peso y RPE 7 una sesión, y vuelve a empujar.',
  'Cambia a una variante cercana durante 3-4 semanas (por ejemplo, mancuernas en vez de barra).',
];
