// Operaciones sobre el estado: plan, sesiones, cumplimiento e importaciones.
import { addDays, mondayOf, diffDays, uid, iso } from './util.js';
import { resolveExercise } from './exercises.js';
import { history, trend } from './progression.js';

export function dayOf(state, date) { return state.plan.days.find((d) => d.date === date) || null; }
export function sessionsOf(state, date) { return dayOf(state, date)?.sessions || []; }
export function weekOf(state, date) {
  const d = dayOf(state, date);
  if (d) return d.week;
  const n = Math.floor(diffDays(state.plan.start, date) / 7) + 1;
  return n >= 1 ? n : null;
}
export function weekInfo(state, w) { return state.plan.weeks?.[String(w)] || { phase: '', note: '' }; }
export function planWeeks(state) { return Math.max(...state.plan.days.map((d) => d.week)); }

export function isDone(state, date, id) { return !!state.done?.[date]?.[id]; }
export function setDone(state, date, id, v) {
  state.done[date] = state.done[date] || {};
  if (v) state.done[date][id] = true; else delete state.done[date][id];
}

// Cumplimiento de un día: sesiones obligatorias hechas / obligatorias (las opcionales hechas suman, no restan).
export function dayStats(state, date) {
  const ss = sessionsOf(state, date);
  const req = ss.filter((s) => !s.optional);
  const doneReq = req.filter((s) => isDone(state, date, s.id)).length;
  const doneOpt = ss.filter((s) => s.optional && isDone(state, date, s.id)).length;
  return { total: req.length, done: doneReq, optDone: doneOpt, pct: req.length ? doneReq / req.length : null };
}

export function runLogsOn(state, date) { return (state.runs || []).filter((r) => r.date === date); }
export function gymLogsOn(state, date) { return (state.logs || []).filter((l) => l.date === date); }

export function weekStats(state, monday) {
  let gymReq = 0, gymDone = 0, kmPlan = 0, kmDone = 0, req = 0, done = 0;
  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i);
    for (const s of sessionsOf(state, date)) {
      if (s.type === 'gym' && !s.optional) { gymReq++; if (isDone(state, date, s.id)) gymDone++; }
      if (s.type === 'run' && !s.optional && typeof s.km === 'number') kmPlan += s.km;
      if (!s.optional) { req++; if (isDone(state, date, s.id)) done++; }
    }
    for (const r of runLogsOn(state, date)) kmDone += r.km || 0;
  }
  return { gymReq, gymDone, kmPlan, kmDone, pct: req ? done / req : null };
}

// Racha: días seguidos hasta ayer (u hoy si está completo) sin sesiones obligatorias pendientes.
export function streak(state, today) {
  let n = 0;
  let d = dayStats(state, today).pct === 1 ? today : addDays(today, -1);
  for (let i = 0; i < 400; i++) {
    const st = dayStats(state, d);
    if (!dayOf(state, d) && !runLogsOn(state, d).length && !gymLogsOn(state, d).length) break;
    if (st.total && st.pct < 1) break;
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function allPlanExerciseNames(state) {
  const set = new Set();
  for (const d of state.plan.days) for (const s of d.sessions) for (const e of s.exercises || []) set.add(e.name);
  return [...set].sort((a, b) => a.localeCompare(b, 'es'));
}
export function gymSessionsOn(state, date) { return sessionsOf(state, date).filter((s) => s.type === 'gym'); }

// Prepara la revisión de un entreno de Strong: a qué ejercicio del plan corresponde cada uno.
export function prepareImport(state, parsed, dateOverride) {
  const date = dateOverride || parsed.date;
  const sess = gymSessionsOn(state, date);
  const candidates = sess.flatMap((s) => (s.exercises || []).map((e) => e.name));
  const all = allPlanExerciseNames(state);
  return {
    date,
    name: parsed.name,
    time: parsed.time,
    sessions: sess,
    exercises: parsed.exercises.map((e) => ({
      ...e,
      exercise: resolveExercise(e.strongName, state.mapping, candidates, all),
      rpe: null,
    })),
  };
}

function targetFor(state, date, planName) {
  for (const s of gymSessionsOn(state, date)) {
    const e = (s.exercises || []).find((x) => x.name === planName);
    if (e) return { sets: e.sets, reps: e.reps, rpe: e.rpe };
  }
  return null;
}

export function saveGymImport(state, review, source = 'strong') {
  for (const e of review.exercises) if (e.exercise && e.strongName) state.mapping[e.strongName] = e.exercise;
  const log = {
    id: uid(), date: review.date, time: review.time || null, name: review.name || 'Entreno', source,
    exercises: review.exercises.map((e) => ({
      strongName: e.strongName, exercise: e.exercise || null, rpe: e.rpe ?? null,
      sets: e.sets.map((s) => ({ kg: s.kg, reps: s.reps, rpe: s.rpe ?? null, warmup: !!s.warmup })),
      target: e.exercise ? targetFor(state, review.date, e.exercise) : null,
    })),
  };
  // Sustituye un entreno ya importado del mismo día y hora (reimportar = corregir)
  state.logs = state.logs.filter((l) => !(l.date === log.date && l.time && l.time === log.time && l.source === source));
  state.logs.push(log);
  // Marca como hechas las sesiones de gimnasio de ese día cuyo ejercicio principal aparece (o todas si no hay coincidencias claras)
  const sess = gymSessionsOn(state, review.date);
  const names = new Set(log.exercises.map((e) => e.exercise).filter(Boolean));
  const matched = sess.filter((s) => (s.exercises || []).some((e) => names.has(e.name)));
  (matched.length ? matched : sess).forEach((s) => setDone(state, review.date, s.id, true));
  return log;
}

export function importStrongHistory(state, workouts) {
  const all = allPlanExerciseNames(state);
  let n = 0;
  for (const w of workouts) {
    if (state.logs.some((l) => l.date === w.date && l.time === w.time && l.source === 'csv')) continue;
    const candidates = gymSessionsOn(state, w.date).flatMap((s) => (s.exercises || []).map((e) => e.name));
    state.logs.push({
      id: uid(), date: w.date, time: w.time, name: w.name, source: 'csv',
      exercises: w.exercises.map((e) => ({
        strongName: e.strongName, exercise: resolveExercise(e.strongName, state.mapping, candidates, all),
        rpe: null, sets: e.sets, target: null,
      })),
    });
    // las sesiones de gimnasio de ese día quedan como hechas
    gymSessionsOn(state, w.date).forEach((s) => setDone(state, w.date, s.id, true));
    n++;
  }
  state.importedCSV = true;
  return n;
}

// Ejercicios de Strong sin emparejar de los últimos meses (lo antiguo no hace falta emparejarlo).
export function unmappedStrongNames(state, days = 120) {
  const since = addDays(iso(new Date()), -days);
  const set = new Set();
  for (const l of state.logs) {
    if (l.date < since) continue;
    for (const e of l.exercises) if (!state.mapping[e.strongName] && !e.exercise) set.add(e.strongName);
  }
  return [...set].sort();
}

export function importStravaRuns(state, runs) {
  let n = 0;
  for (const r of runs) {
    const dup = state.runs.some((x) => (r.stravaId && x.stravaId === r.stravaId) || (x.date === r.date && Math.abs(x.km - r.km) < 0.05));
    if (dup) continue;
    state.runs.push({ id: uid(), date: r.date, km: r.km, seconds: r.seconds, source: 'strava', stravaId: r.stravaId, note: r.name || '' });
    const s = sessionsOf(state, r.date).find((x) => x.type === 'run' && !isDone(state, r.date, x.id));
    if (s) setDone(state, r.date, s.id, true);
    n++;
  }
  state.importedStrava = true;
  return n;
}

export function saveRun(state, { date, km, seconds, source = 'manual', note = '' }) {
  const run = { id: uid(), date, km, seconds, source, note };
  state.runs.push(run);
  const s = sessionsOf(state, date).find((x) => x.type === 'run' && !isDone(state, date, x.id));
  if (s) setDone(state, date, s.id, true);
  return run;
}

// Ejercicios con historial, ordenados por el más reciente.
export function loggedExercises(state) {
  const last = new Map();
  for (const l of state.logs) for (const e of l.exercises) {
    const n = state.mapping[e.strongName] || e.exercise;
    if (!n) continue;
    if (!last.has(n) || last.get(n) < l.date) last.set(n, l.date);
  }
  return [...last.entries()].sort((a, b) => b[1].localeCompare(a[1])).map(([n]) => n);
}
export function weekStrengthStatus(state, monday) {
  const end = addDays(monday, 7);
  const names = new Set();
  for (const l of state.logs) if (l.date >= monday && l.date < end) for (const e of l.exercises) { const n = state.mapping[e.strongName] || e.exercise; if (n) names.add(n); }
  const c = { up: 0, eq: 0, down: 0 };
  for (const n of names) { const t = trend(state, n).status; if (t === 'up') c.up++; else if (t === 'down') c.down++; else c.eq++; }
  return c;
}
export function hasHistory(state, name) { return history(state, name).length > 0; }

// --- edición del plan ---
export function editSession(state, date, sessionId, newSession, scope) {
  const day = dayOf(state, date);
  const idx = day.sessions.findIndex((s) => s.id === sessionId);
  const old = day.sessions[idx];
  day.sessions[idx] = { ...old, ...newSession, id: old.id, exercises: (newSession.exercises || old.exercises).map(stripMeta) };
  if (scope === 'all' && old.type === 'gym') {
    const base = old.name.replace(/\s*\(.*\)$/, '');
    for (const d of state.plan.days) {
      if (d.date <= date) continue;
      for (const s of d.sessions) {
        if (s.type !== 'gym' || s.name.replace(/\s*\(.*\)$/, '') !== base) continue;
        s.exercises = applyExerciseChanges(s.exercises, old.exercises, newSession.exercises);
      }
    }
  }
}
// Traslada a otras sesiones los cambios de nombre, altas y bajas; conserva sus series/reps propias si el ejercicio sigue igual.
function applyExerciseChanges(target, before, after) {
  const beforeNames = before.map((e) => e.name);
  const out = [];
  after.forEach((e, i) => {
    const orig = e._orig != null ? before[e._orig] : null;
    const existing = orig ? target.find((t) => t.name === orig.name) : null;
    if (existing && orig.name === e.name && orig.sets === e.sets && orig.reps === e.reps && orig.rpe === e.rpe) out.push({ ...existing, notes: e.notes, rest: e.rest });
    else if (existing) out.push({ ...existing, name: e.name, notes: e.notes, rest: e.rest, ...(orig.sets !== e.sets || orig.reps !== e.reps || orig.rpe !== e.rpe ? { sets: e.sets, reps: e.reps, rpe: e.rpe } : {}) });
    else if (!orig) out.push(stripMeta(e));
  });
  // ejercicios de la sesión destino que no estaban en la original se mantienen
  for (const t of target) if (!beforeNames.includes(t.name) && !out.some((o) => o.name === t.name)) out.push(t);
  return out;
}
function stripMeta(e) { const { _orig, ...r } = e; return r; }

export function moveSession(state, fromDate, sessionId, toDate) {
  if (fromDate === toDate) return;
  const from = dayOf(state, fromDate);
  let to = dayOf(state, toDate);
  if (!to) { to = { date: toDate, week: weekOf(state, toDate), sessions: [] }; state.plan.days.push(to); state.plan.days.sort((a, b) => a.date.localeCompare(b.date)); }
  const i = from.sessions.findIndex((s) => s.id === sessionId);
  const [s] = from.sessions.splice(i, 1);
  const wasDone = isDone(state, fromDate, s.id);
  setDone(state, fromDate, s.id, false);
  s.id = `${toDate}-${uid().slice(0, 4)}`;
  to.sessions.push(s);
  if (wasDone) setDone(state, toDate, s.id, true);
}

// --- planes ---
export function validatePlan(p) {
  if (!p || typeof p !== 'object') throw new Error('No es un plan válido.');
  if (!Array.isArray(p.days) || !p.days.length) throw new Error('El plan no tiene días.');
  for (const d of p.days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) throw new Error(`Fecha no válida: ${d.date}`);
    if (!Array.isArray(d.sessions)) throw new Error(`El día ${d.date} no tiene lista de sesiones.`);
    d.sessions.forEach((s, j) => {
      if (!['gym', 'run', 'mobility'].includes(s.type)) throw new Error(`Tipo de sesión desconocido el ${d.date}: ${s.type}`);
      if (!s.id) s.id = `${d.date}-${j}`;
    });
  }
  p.days.sort((a, b) => a.date.localeCompare(b.date));
  p.start = p.start || p.days[0].date;
  p.end = p.end || p.days[p.days.length - 1].date;
  p.days.forEach((d) => { if (!d.week) d.week = Math.floor(diffDays(p.start, d.date) / 7) + 1; });
  p.weeks = p.weeks || {};
  p.goal = p.goal || { name: p.name || 'Objetivo', date: p.end };
  p.name = p.name || 'Plan';
  return p;
}
export function replacePlan(state, plan) {
  state.archivedPlans.push({ ...state.plan, archivedAt: new Date().toISOString() });
  state.plan = plan;
}
export function exportPlanForClaude(state) {
  return JSON.stringify({ ...state.plan, format: 'tracker-plan/1' }, null, 1);
}
export function currentWeekMonday(date) { return mondayOf(date); }

// Actualiza el plan con la versión publicada: conserva los días pasados (y lo marcado) y toma los de hoy en adelante.
export function mergePublishedPlan(state, pub, today) {
  const past = state.plan.days.filter((d) => d.date < today);
  const future = pub.days.filter((d) => d.date >= today);
  state.plan = { ...pub, goal: state.plan.goal || pub.goal, days: [...past, ...future] };
  // quita marcas de sesiones futuras que ya no existen
  for (const d of Object.keys(state.done)) {
    if (d < today) continue;
    const ids = new Set((future.find((x) => x.date === d)?.sessions || []).map((s) => s.id));
    for (const id of Object.keys(state.done[d])) if (!ids.has(id)) delete state.done[d][id];
  }
}
export function publishedIsNewer(state, pub) {
  return pub && pub.id === state.plan.id && (pub.revision || '') > (state.plan.revision || '');
}
