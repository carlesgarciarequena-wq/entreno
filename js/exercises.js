// Equivalencias entre los nombres de Strong (inglés) y los del plan.
import { norm } from './util.js';

// Nombre del plan -> nombres habituales en Strong.
export const ALIASES = {
  'Press de banca': ['Bench Press (Barbell)'],
  'Press inclinado con mancuernas': ['Incline Bench Press (Dumbbell)'],
  'Press inclinado con descenso controlado': ['Incline Bench Press (Dumbbell)'],
  'Press militar con mancuernas': ['Overhead Press (Dumbbell)', 'Seated Overhead Press (Dumbbell)', 'Shoulder Press (Dumbbell)'],
  'Vuelos laterales': ['Lateral Raise (Dumbbell)', 'Lateral Raise (Cable)'],
  'Vuelos laterales pesados': ['Lateral Raise (Dumbbell)'],
  'Press francés': ['Skullcrusher (Barbell)', 'Skullcrusher (EZ Bar)', 'Skullcrusher (Dumbbell)', 'Lying Triceps Extension (Barbell)'],
  'Peck deck': ['Chest Fly', 'Chest Fly (Machine)', 'Pec Deck (Machine)', 'Butterfly (Pec Deck)'],
  'Tríceps en polea': ['Triceps Pushdown (Cable - Straight Bar)', 'Triceps Pushdown'],
  'Vuelos posteriores': ['Reverse Fly (Dumbbell)', 'Reverse Fly (Machine)', 'Rear Delt Fly (Machine)'],
  'Remo con barra': ['Bent Over Row (Barbell)'],
  'Dorsalera agarre prono': ['Lat Pulldown (Cable)', 'Lat Pulldown (Machine)', 'Lat Pulldown - Wide Grip (Cable)'],
  'Dorsalera agarre neutro': ['Lat Pulldown - Close Grip (Cable)', 'Lat Pulldown - Neutral Grip (Cable)'],
  'Remo T': ['T Bar Row'],
  'Dominadas': ['Pull Up', 'Chin Up', 'Pull Up (Assisted)', 'Pull Up (Weighted)', 'Neutral Grip Pull Up'],
  'Remo a un brazo en máquina': ['Seated Row (Machine)', 'Iso-Lateral Row (Machine)', 'Single Arm Row (Machine)'],
  'Bíceps cabeza larga': ['Incline Curl (Dumbbell)', 'Bicep Curl (Dumbbell)'],
  'Bíceps cabeza corta': ['Bicep Apoyado', 'Preacher Curl (Dumbbell)', 'Preacher Curl (Barbell)', 'Preacher Curl (Machine)', 'Concentration Curl (Dumbbell)', 'Spider Curl (Dumbbell)'],
  'Sentadilla': ['Squat (Barbell)'],
  'Peso muerto rumano con mancuernas': ['Romanian Deadlift (Dumbbell)'],
  'Peso muerto rumano con barra': ['Romanian Deadlift (Barbell)'],
  'Prensa 45°': ['Leg Press', 'Leg Press (Machine)'],
  'Curl femoral': ['Lying Leg Curl (Machine)', 'Seated Leg Curl (Machine)', 'Leg Curl (Machine)'],
  'Extensión de cuádriceps': ['Leg Extension (Machine)'],
  'Gemelos de pie': ['Standing Calf Raise (Barbell)', 'Standing Calf Raise (Machine)', 'Standing Calf Raise (Smith Machine)', 'Calf Press on Leg Press', 'Standing Calf Raise (Dumbbell)'],
  'Press inclinado con barra': ['Incline Bench Press (Barbell)'],
  'Remo agarre supino': ['Bent Over Row - Underhand (Barbell)'],
  'Press militar con barra': ['Overhead Press (Barbell)'],
  'Cruces de poleas': ['Cable Crossover', 'Cable Fly'],
  'Tríceps con soga': ['Triceps Pushdown (Cable - Rope)', 'Triceps Rope Pushdown'],
  'Curl de bíceps con mancuernas': ['Bicep Curl (Dumbbell)', 'Hammer Curl (Dumbbell)'],
  'Crunch en máquina': ['Crunch (Machine)'],
  'Elevación de piernas colgado': ['Hanging Leg Raise', 'Hanging Knee Raise'],
  'Extensión de tríceps con soga': ['Triceps Extension (Cable)', 'Overhead Triceps Extension (Cable)'],
  'Curl con barra Z agarre cerrado': ['Bicep Curl (EZ Bar)', 'EZ Bar Curl', 'Bicep Curl (Barbell)'],
  'Extensión de tríceps en polea barra recta': ['Triceps Pushdown (Cable - Straight Bar)'],
  'Curl araña con mancuernas': ['Spider Curl (Dumbbell)'],
  'Extensión de tríceps a un brazo en polea': ['Single Arm Triceps Pushdown (Cable)', 'Triceps Pushdown (Cable - Single Arm)'],
};

// Ejercicios que son el mismo movimiento con distinto nombre en el plan: comparten historial.
export const SAME_LIFT = {
  'Vuelos laterales pesados': 'Vuelos laterales',
  'Press inclinado con descenso controlado': 'Press inclinado con mancuernas',
  'Extensión de tríceps en polea barra recta': 'Tríceps en polea',
};
export function liftKey(planName) { return SAME_LIFT[planName] || planName; }

// Devuelve el nombre del plan para un ejercicio de Strong, o null si hay que preguntar.
// candidates: ejercicios de la sesión del día (se prefieren), allNames: todos los del plan.
export function resolveExercise(strongName, mapping, candidates = [], allNames = []) {
  if (mapping && mapping[strongName]) return mapping[strongName];
  const n = norm(strongName);
  const hits = Object.entries(ALIASES).filter(([, al]) => al.some((a) => norm(a) === n)).map(([p]) => p);
  const inSession = hits.filter((h) => candidates.includes(h));
  if (inSession.length) return inSession[0];
  if (hits.length === 1 && (!allNames.length || allNames.includes(hits[0]))) return hits[0];
  // coincidencia exacta con el nombre del plan
  const direct = allNames.find((a) => norm(a) === n);
  return direct || null;
}

// Escalón de peso por defecto; se cambia por ejercicio en Progreso.
export function defaultIncrement() { return 2.5; }
