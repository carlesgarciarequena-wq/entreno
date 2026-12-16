import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStrongText, parseStrongCSV } from '../js/strong.js';
import { suggest, parseScheme, trend } from '../js/progression.js';
import { emptyState } from '../js/store.js';
import { prepareImport, saveGymImport, dayStats, weekStats, saveRun } from '../js/model.js';
import { parseRunText } from '../js/runs.js';

const plan = JSON.parse(readFileSync(new URL('../data/plan.json', import.meta.url)));
const TORSO = `Torso
jueves, 10 de diciembre de 2026, 7:08

Crunch (Machine)
Serie 1: 80 kg × 15
Serie 2: 80 kg × 15
Serie 3: 80 kg × 15

Hanging Leg Raise
Serie 1: 15 rep.
Serie 2: 15 rep.
Serie 3: 15 rep.
Serie 4: 15 rep.

Incline Bench Press (Barbell)
Serie 1: 60 kg × 10
Serie 2: 60 kg × 10
Serie 3: 60 kg × 8

Bent Over Row - Underhand (Barbell)
Serie 1: 60 kg × 12
Serie 2: 60 kg × 12
Serie 3: 60 kg × 12

Overhead Press (Barbell)
Serie 1: 40 kg × 9
Serie 2: 40 kg × 9
Serie 3: 40 kg × 9

Lateral Raise (Dumbbell)
Serie 1: 12,5 kg × 15
Serie 2: 12,5 kg × 15
Serie 3: 12,5 kg × 15

Bicep Curl (Cable)
Serie 1: 12,5 kg × 14
Serie 2: 12,54 kg × 10
Serie 3: 12,5 kg × 8
https://link.strong.app/cdmmsblv`;

test('parsea el texto de Strong', () => {
  const p = parseStrongText(TORSO);
  assert.equal(p.name, 'Torso');
  assert.equal(p.date, '2026-12-10');
  assert.equal(p.time, '07:08');
  assert.equal(p.exercises.length, 7);
  assert.deepEqual(p.exercises[1].sets[0], { kg: null, reps: 15, rpe: null, warmup: false });
  assert.equal(p.exercises[5].sets[0].kg, 12.5);
  assert.equal(p.exercises[6].warnings.length, 1);
  assert.equal(p.exercises[6].warnings[0].fix, 12.5);
});

test('esquemas de series', () => {
  assert.deepEqual(parseScheme('4', '1x6 + 3x8'), [{ sets: 1, lo: 6, hi: 6 }, { sets: 3, lo: 8, hi: 8 }]);
  assert.deepEqual(parseScheme('3', '10-12'), [{ sets: 3, lo: 10, hi: 12 }]);
});

test('importa y sugiere pesos', () => {
  const st = emptyState(structuredClone(plan));
  const rev = prepareImport(st, parseStrongText(TORSO));
  const byStrong = Object.fromEntries(rev.exercises.map((e) => [e.strongName, e.exercise]));
  assert.equal(byStrong['Overhead Press (Barbell)'], 'Press militar con barra');
  assert.equal(byStrong['Lateral Raise (Dumbbell)'], 'Vuelos laterales pesados');
  assert.equal(byStrong['Crunch (Machine)'], 'Crunch en máquina');
  assert.equal(byStrong['Bicep Curl (Cable)'], null); // hay que emparejarlo
  rev.exercises.find((e) => e.strongName === 'Bicep Curl (Cable)').exercise = 'Curl de bíceps con mancuernas';
  saveGymImport(st, rev);
  assert.equal(dayStats(st, '2026-12-10').done, 1); // Torso hecho, umbral pendiente
  const torso18 = st.plan.days.find((d) => d.date === '2026-12-18').sessions.find((s) => s.type === 'gym');
  const get = (n) => suggest(st, torso18.exercises.find((e) => e.name === n), '2026-12-18');
  const militar = get('Press militar con barra');
  assert.equal(militar.kg, 42.5, JSON.stringify(militar));
  assert.equal(get('Remo agarre supino').kg, 62.5);
  assert.equal(get('Vuelos laterales pesados').status, 'up');
  assert.equal(get('Cruces de poleas').kind, 'calibrate');
  assert.equal(get('Elevación de piernas colgado').label, '+2,5 kg');
  const inc = get('Press inclinado con barra');
  assert.ok(inc.kg >= 60 && inc.kg <= 67.5, JSON.stringify(inc));
  // Empuje usa "Vuelos laterales": comparte historial
  const emp = st.plan.days.find((d) => d.date === '2026-12-14').sessions.find((s) => s.type === 'gym');
  assert.notEqual(suggest(st, emp.exercises.find((e) => e.name === 'Vuelos laterales'), '2026-12-14').kind, 'calibrate');
  assert.equal(trend(st, 'Press militar con barra').pts.length, 1);
});

test('semana y carreras', () => {
  const st = emptyState(structuredClone(plan));
  saveRun(st, { date: '2026-12-08', km: 10.1, seconds: 3600 });
  const w = weekStats(st, '2026-12-07');
  assert.equal(w.kmDone, 10.1);
  assert.equal(w.kmPlan, 18);
});

test('CSV de Strong', () => {
  const csv = 'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n' +
    '2026-11-20 07:00:00,"Torso",1h,"Overhead Press (Barbell)",1,37.5,8,0,0,,,\n' +
    '2026-11-20 07:00:00,"Torso",1h,"Overhead Press (Barbell)",2,37.5,8,0,0,,,8\n';
  const w = parseStrongCSV(csv);
  assert.equal(w.length, 1);
  assert.equal(w[0].exercises[0].sets[1].rpe, 8);
});

test('OCR de carrera', () => {
  const r = parseRunText('Distancia\n10,02 km\nRitmo medio\n5:12 /km\nTiempo en movimiento\n52:08\nDesnivel 45 m');
  assert.equal(r.km, 10.02);
  assert.equal(r.seconds, 52 * 60 + 8);
});

import { setDone } from '../js/model.js';
import { editSession, moveSession, importStrongHistory, isDone, dayOf } from '../js/model.js';
test('editar sesión para todas las semanas y mover', () => {
  const st = emptyState(structuredClone(plan));
  const d = '2026-12-18';
  const s = dayOf(st, d).sessions.find((x) => x.type === 'gym');
  const exs = s.exercises.map((e, i) => ({ ...e, _orig: i }));
  exs[4] = { ...exs[4], name: 'Peck deck' };            // cambia cruces por peck deck
  exs.splice(5, 1);                                     // quita tríceps con soga
  editSession(st, d, s.id, { exercises: exs }, 'all');
  const later = dayOf(st, '2027-01-08').sessions.find((x) => x.type === 'gym');
  const names = later.exercises.map((e) => e.name);
  assert.ok(names.includes('Peck deck') && !names.includes('Cruces de poleas') && !names.includes('Tríceps con soga'), names.join());
  assert.equal(later.exercises.find((e) => e.name === 'Press inclinado con barra').reps, '6'); // conserva su propio esquema (S8: 4x6)
  assert.ok(!dayOf(st, d).sessions[0].exercises.some((e) => '_orig' in e));
  moveSession(st, d, s.id, '2026-12-19');
  assert.equal(dayOf(st, '2026-12-19').sessions.filter((x) => x.type === 'gym').length, 1);
});
test('CSV marca sesiones como hechas', () => {
  const st = emptyState(structuredClone(plan));
  importStrongHistory(st, [{ name: 'Pierna', date: '2026-12-09', time: '07:00', exercises: [{ strongName: 'Squat (Barbell)', sets: [{ kg: 80, reps: 6 }] }] }]);
  const s = dayOf(st, '2026-12-09').sessions[0];
  assert.ok(isDone(st, '2026-12-09', s.id));
  assert.equal(st.logs[0].exercises[0].exercise, 'Sentadilla');
});

import { parseStravaCSV, parseStravaDate } from '../js/runs.js';
import { importStravaRuns } from '../js/model.js';
test('CSV de Strava', () => {
  const csv = 'ID de actividad,Fecha de la actividad,Nombre de la actividad,Tipo de actividad,Descripción de la actividad,Tiempo transcurrido,Distancia,Tiempo transcurrido,Tiempo en movimiento,Distancia\n' +
    '1,"6 dic 2026, 8:00:00",Maratón,Carrera,,7900,"25,04",7900.0,7709.0,25040.0\n' +
    '2,"6 dic 2026, 18:00:00",Pesas,Entrenamiento con pesas,,3600,0,3600.0,3600.0,0.0\n';
  const runs = parseStravaCSV(csv);
  assert.equal(runs.length, 1);
  assert.equal(runs[0].km, 25.04);
  assert.equal(runs[0].seconds, 7709);
  assert.match(parseStravaDate('Dec 13, 2025, 4:05:31 PM'), /^2025-12-1[34]$/);
  const st = emptyState(structuredClone(plan));
  assert.equal(importStravaRuns(st, runs), 1);
  assert.equal(importStravaRuns(st, runs), 0);
  assert.equal(dayStats(st, '2026-12-06').done, 1);
});

import { mergePublishedPlan, publishedIsNewer } from '../js/model.js';
test('actualizar al plan publicado conserva el pasado', () => {
  const st = emptyState(structuredClone(plan));
  st.plan.revision = '';
  const pub = structuredClone(plan);
  pub.revision = 'z';
  pub.days.find((d) => d.date === '2026-12-25').sessions = [];
  setDone(st, '2026-12-14', '2026-12-14-0', true);
  setDone(st, '2026-12-25', '2026-12-25-0', true);
  assert.ok(publishedIsNewer(st, pub));
  mergePublishedPlan(st, pub, '2026-12-16');
  assert.equal(dayOf(st, '2026-12-25').sessions.length, 0);
  assert.ok(isDone(st, '2026-12-14', '2026-12-14-0'));
  assert.ok(!isDone(st, '2026-12-25', '2026-12-25-0'));
  assert.ok(!publishedIsNewer(st, pub));
});
