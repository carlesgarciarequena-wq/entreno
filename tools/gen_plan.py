"""Genera data/plan.json para la app con el plan vigente (todos los cambios hasta el 15 dic 2026)."""
import json, datetime as dt, sys

START = dt.date(2026, 11, 16)
OUT = sys.argv[1] if len(sys.argv) > 1 else "plan.json"
REVISION = "2026-12-16-vacaciones"  # súbela cada vez que cambie el plan publicado

# ---------------- ejercicios: notas y descansos ----------------
NOTES = {
 "Press de banca": "Tempo 3-1-1. Codos a 45°, tensión en las piernas.",
 "Press inclinado con mancuernas": "Retracción escapular, tensión en las piernas.",
 "Press inclinado con descenso controlado": "Mancuernas. Bajada en 2 s, retracción escapular.",
 "Press militar con mancuernas": "Glúteos activos, core apretado, codos hacia delante y arriba.",
 "Vuelos laterales": "Sin balanceo.",
 "Press francés": "Codos juntos. Si molesta el codo: tríceps en polea con barra recta.",
 "Peck deck": "Piensa en juntar los codos.",
 "Tríceps en polea": "Sin balanceo, codos quietos.",
 "Vuelos posteriores": "Banco inclinado o peck deck invertido.",
 "Remo con barra": "Enfoque en dorsales.",
 "Dorsalera agarre prono": "Codos abajo.",
 "Dorsalera agarre neutro": "Codos abajo.",
 "Remo T": "",
 "Dominadas": "Prono o neutro. Más de 8 reps: lastre. Menos de 6: goma o asistida.",
 "Remo a un brazo en máquina": "",
 "Bíceps cabeza larga": "Curl en banco inclinado o parado.",
 "Bíceps cabeza corta": "Scott, araña o barra con agarre abierto.",
 "Sentadilla": "Tempo 3-1-1. Profundidad, abdomen en tensión.",
 "Peso muerto rumano con mancuernas": "Tempo 3-1-1. Cadera atrás, estira femorales.",
 "Peso muerto rumano con barra": "Tempo 3-1-1. Cadera atrás.",
 "Prensa 45°": "Pies altos y algo abiertos, bajada profunda sin despegar la pelvis: foco glúteo.",
 "Curl femoral": "Tobillo flojo. Si el jueves notas isquios cargados, quítalo esa semana.",
 "Extensión de cuádriceps": "Pausa arriba de 1 s, excéntrica controlada.",
 "Gemelos de pie": "Estira abajo, sin rebotar.",
 "Press inclinado con barra": "",
 "Remo agarre supino": "",
 "Press militar con barra": "Aprieta glúteos y abdomen.",
 "Vuelos laterales pesados": "Mínimo balanceo, trabajo en el deltoides.",
 "Cruces de poleas": "Junta los codos, foco pectoral.",
 "Tríceps con soga": "Codos quietos. Quítalo si haces Brazos el domingo.",
 "Curl de bíceps con mancuernas": "Quítalo de Torso si haces Brazos el domingo.",
 "Crunch en máquina": "Enrolla la columna, sin tirar con los brazos.",
 "Elevación de piernas colgado": "Sin balanceo, sube la pelvis. Tope de reps: lastre.",
 "Curl con barra Z agarre cerrado": "",
 "Extensión de tríceps en polea barra recta": "",
 "Curl araña con mancuernas": "",
 "Extensión de tríceps a un brazo en polea": "",
}
BIG = {"Press de banca", "Remo con barra", "Sentadilla", "Press inclinado con barra", "Dominadas"}
MED = {"Press inclinado con mancuernas", "Press inclinado con descenso controlado", "Press militar con mancuernas", "Dorsalera agarre prono",
       "Dorsalera agarre neutro", "Remo T", "Peso muerto rumano con mancuernas", "Peso muerto rumano con barra", "Prensa 45°",
       "Remo agarre supino", "Press militar con barra"}
BODYWEIGHT = {"Dominadas", "Elevación de piernas colgado"}
def rest(n): return "2-3 min" if n in BIG else ("1-2 min" if n in MED else "1 min")

def ex(name, cell, rpe_override=None):
    sets, rest_ = cell.split("x", 1)
    reps, rpe = rest_.split("@")
    if rpe_override: rpe = rpe_override
    d = {"name": name, "sets": sets, "reps": reps, "rpe": rpe.replace(",", "."), "rest": rest(name), "notes": NOTES.get(name, "")}
    if name in BODYWEIGHT: d["bodyweight"] = True
    return d

# ---------------- datos de fuerza ----------------
ABS_T = [("Crunch en máquina", ["3x10-12@8", "3x10-12@8", "3x10-12@8", "3x10-12@8", "3x10-12@8,5"], ["3x10-12@8,5", "3x10-12@9", "3x10-12@9", "2x12@8"]),
         ("Elevación de piernas colgado", ["3x10-12@8", "3x10-12@8", "3x10-12@8", "3x10-12@8", "3x10-12@8,5"], ["3x10-12@8,5", "3x10-12@9", "3x10-12@9", "2x12@8"])]
R = {
 "Empuje": (
  [("Press de banca", ["3x8@7", "4x1x6 + 3x8@7,5", "4x6-8@8", "4x1x5 + 3x6@8,5", "4x5@9"]),
   ("Press inclinado con mancuernas", ["3x12@7", "3x10@7,5", "3x10@8", "4x8@8", "4x8@8,5"]),
   ("Press militar con mancuernas", ["3x10@7", "3x10@7,5", "4x8-10@8", "4x8@8", "4x8@8,5"]),
   ("Vuelos laterales", ["3x14@8", "3x14@8", "3x14@8,5", "4x12@9", "4x12@9"]),
   ("Press francés", ["3x10-12@7", "3x10-12@7,5", "3x10-12@8", "3x10@8,5", "3x10@9"]),
   ("Tríceps en polea", ["3x12@7", "3x12@8", "3x12@8", "3x12@9", "3x12@9"]),
   ("Vuelos posteriores", ["3x12@7", "3x12@8", "3x12@8", "3x15@9", "3x15@9"])],
  [("Press de banca", ["4x5@8", "4x4@8,5", "4x1x3 + 3x5@9", "3x4@8"]),
   ("Press inclinado con descenso controlado", ["3x8@8", "4x8@8,5", "4x6-8@9", "2x8@8"]),
   ("Press militar con mancuernas", ["3x10@8", "4x10@8", "4x8@9", "2x10@8"]),
   ("Vuelos laterales", ["3x12@9", "4x12@9", "4x12@9", "2x12@8"]),
   ("Peck deck", ["3x10-12@8", "3x10-12@8,5", "3x10-12@9", "2x12@8"]),
   ("Tríceps en polea", ["3x12@8", "4x12@8,5", "4x12@9", "2x12@8"]),
   ("Vuelos posteriores", ["3x12@8", "3x12@8,5", "3x12@9", "2x12@8"])]),
 "Tracción": (
  [("Remo con barra", ["3x8@7", "4x6-8@7,5", "4x6-8@8", "4x6@8,5", "4x6@9"]),
   ("Dorsalera agarre prono", ["3x10@7", "3x10@7,5", "4x10@8", "4x8@8", "4x8@8,5"]),
   ("REMO_O_DOMINADAS", ["3x8@7", "3x8@7,5", "3x8@8", "3x8@8,5", "3x6-8@9"]),
   ("Remo a un brazo en máquina", ["3x10@8", "3x10@8", "3x10@8", "3x10@8,5", "3x10@9"]),
   ("Bíceps cabeza larga", ["3x10@7", "3x10@7,5", "4x10@8", "4x10@8,5", "4x10@9"]),
   ("Bíceps cabeza corta", ["3x12@7", "3x12@8", "3x12@8", "3x12@9", "3x12@9-10"])],
  [("Remo con barra", ["4x6-8@8", "4x6@8,5", "4x5@9", "3x6@8"]),
   ("Dorsalera agarre neutro", ["3x10@8", "3x10@8,5", "4x10@9", "2x10@8"]),
   ("Dorsalera agarre prono", ["3x8@8", "4x2x8 + 2x6@8,5", "4x2x8 + 2x6@9", "2x8@8"]),
   ("Dominadas", ["3x6-8@9", "3x6-8@9", "3x6-8@9", "2x6@8"]),
   ("Remo a un brazo en máquina", ["3x10@8", "3x10@8,5", "4x10@9", "2x10@8"]),
   ("Bíceps cabeza larga", ["3x10@8", "4x10@8,5", "4x10@9", "2x10@8"]),
   ("Bíceps cabeza corta", ["3x12@8", "3x12@9", "4x12@9", "2x12@8"])]),
 "Pierna": (
  [("Sentadilla", ["3x10@7", "3x10@7", "2x8@7", "4x6@8", "4x6@8"]),
   ("Peso muerto rumano con mancuernas", ["3x12@7", "3x12@7", "3x10@7,5", "3x10@8", "3x10@8"]),
   ("Prensa 45°", ["3x12@7", "3x10-12@8", "2x10@7", "3x10-12@8", "3x10-12@8,5"]),
   ("Curl femoral", ["3x12@8", "3x12@8", "3x12@8,5", "3x12@9", "3x12@9"]),
   ("Extensión de cuádriceps", ["3x14@8", "3x14@8,5", "3x12@9", "3x12@9", "3x12@9"]),
   ("Gemelos de pie", ["3x14@8", "3x14@8", "3x12@8,5", "4x12@8,5", "4x12@9"])],
  [("Sentadilla", ["3x5@7,5", "3x5@8", "3x4@8", "2x5@7"]),
   ("Peso muerto rumano con barra", ["3x8@7,5", "3x6@8", "3x6@8", "2x8@7"]),
   ("Prensa 45°", ["3x10-12@8", "3x10-12@8,5", "3x10-12@8,5", "2x10@7"]),
   ("Curl femoral", ["2x12@8,5", "2x10@9", "2x10@9", "2x12@8"]),
   ("Extensión de cuádriceps", ["3x12@8,5", "3x12@9", "3x12@9", "2x12@8"]),
   ("Gemelos de pie", ["3x12@8,5", "3x12@9", "3x12@9", "2x12@8"])]),
 "Torso": (
  [("Press inclinado con barra", ["3x12@7", "4x10@7,5", "4x8@8", "4x8@8,5", "4x6@9"]),
   ("Remo agarre supino", ["3x14@7", "3x12@7,5", "4x12@8", "3x10@8,5", "3x10@8,5"]),
   ("Press militar con barra", ["3x8@7", "3x8@7,5", "4x6-8@8", "4x6@8,5", "4x6@8,5"]),
   ("Vuelos laterales pesados", ["3x14@8", "3x14@8", "3x12@8,5", "3x12@9", "3x12@9"]),
   ("Cruces de poleas", ["3x12@8", "3x12@8", "3x12@8,5", "3x12@9", "3x12@9"]),
   ("Tríceps con soga", ["3x12@8", "3x12@8,5", "3x12@9", "3x12@9", "3x12@9"]),
   ("Curl de bíceps con mancuernas", ["3x10-12@8", "3x10-12@8,5", "3x10-12@9", "3x10-12@9", "3x10-12@9"])] + [(n, a) for n, a, _ in ABS_T],
  [("Press inclinado con barra", ["4x8@8", "4x6@8,5", "4x6@9", "3x6@8"]),
   ("Remo agarre supino", ["3x10@8", "4x8@8,5", "4x8@9", "2x10@8"]),
   ("Press militar con barra", ["3x6@8", "3x6@8,5", "3x5@9", "2x6@8"]),
   ("Vuelos laterales pesados", ["3x12@9", "3x12@9", "4x12@9", "2x12@8"]),
   ("Cruces de poleas", ["3x12@9", "3x12@9", "3x12@9", "2x12@8"]),
   ("Tríceps con soga", ["3x12@9", "3x12@9", "4x12@9", "2x12@8"]),
   ("Curl de bíceps con mancuernas", ["3x10-12@9", "3x10-12@9", "4x10-12@9", "2x12@8"])] + [(n, b) for n, _, b in ABS_T]),
}
BR = [("Curl de bíceps con mancuernas", "10"), ("Extensión de tríceps con soga", "10"), ("Curl con barra Z agarre cerrado", "10"),
      ("Extensión de tríceps en polea barra recta", "12"), ("Curl araña con mancuernas", "12"), ("Extensión de tríceps a un brazo en polea", "14")]
NOTES["Extensión de tríceps con soga"] = ""

def abs_brazos(w):
    if w >= 10: return [ex(n, "2x12@8") for n in ("Crunch en máquina", "Elevación de piernas colgado")]
    rpe = "8,5" if w >= 7 else "8"
    return [ex(n, f"3x12-15@{rpe}") for n in ("Crunch en máquina", "Elevación de piernas colgado")]

def brazos(w):
    out = []
    for i, (n, r) in enumerate(BR):
        if w <= 5: rpe, s = ("9" if (w >= 4 or i >= 3) else "8"), "3"
        elif w <= 9: rpe, s = "9", "3"
        else:
            if i >= 4: continue
            rpe, s = "8", "2"
        out.append(ex(n, f"{s}x{r}@{rpe}"))
    return out + abs_brazos(w)

def gym(day, w):
    b1, b2 = R[day]
    out = []
    if w <= 5:
        for n, cells in b1:
            if n == "REMO_O_DOMINADAS": n = "Remo T" if w <= 4 else "Dominadas"
            out.append(ex(n, cells[w - 1]))
    else:
        for n, cells in b2: out.append(ex(n, cells[w - 7]))
    return out

def gsess(name, exs, optional=False, note=""):
    return {"type": "gym", "name": name, "optional": optional, "exercises": exs, "note": note}

def rsess(title, details, km, optional=False, milestone=None):
    d = {"type": "run", "title": title, "details": details, "km": km, "optional": optional}
    if milestone: d["milestone"] = milestone
    return d

Z2 = "Ritmo conversacional (5:55–6:20/km)."
CAL = "Calentamiento 2 km suaves + 4 pasadas de 20 s; vuelta a la calma 1,5 km."
UMB = "Umbral 4:50–5:00/km: cómodamente duro. " + CAL
RMM = "Ritmo de media (5:15/km de referencia; 5:00–5:05 si el test 10K sale en ≤ 47:30). " + CAL
PAS = "Pasadas: 20 s al 95 % con 45-60 s de trote, en la segunda mitad."
EZ = lambda km, pas: rsess(f"Rodaje suave {km} km" + (f" + {pas} pasadas" if pas else ""), Z2 + (" " + PAS if pas else ""), km)

RUN = {
 1: (rsess("4 × 1 km a umbral, 2 min de trote", UMB, 8), EZ(5, 4), rsess("Largo 10 km", Z2, 10)),
 2: (rsess("3 × 1,5 km a umbral, 2 min de trote", UMB, 8.5), EZ(6, 4), rsess("Largo 13 km", Z2 + " Prueba un gel.", 13)),
 5: (rsess("3 × 2 km a umbral, 2 min de trote", UMB, 10), EZ(6, 6), rsess("Largo 15 km: 12 suaves + 3 a ritmo MM", "Últimos 3 km a 5:15/km.", 15)),
 8: (rsess("4 × 2 km a umbral, 2 min de trote", UMB, 12.5), EZ(7, 4), rsess("Largo 17 km: 9 suaves + 6 a ritmo MM + 2 suaves", "Z2 de verdad hasta el bloque. Geles en el min 40 y 80.", 17)),
 9: (rsess("2 × 4 km a ritmo MM, 3 min de trote", RMM, 12), EZ(7, 4), rsess("Largo 19 km, últimos 3 a ritmo MM", Z2 + " Geles en el min 40 y 80.", 19)),
 10: (rsess("5 × 1 km a umbral, 90 s de trote", UMB, 9.5), EZ(6, 4), rsess("Largo 14 km: 7 suaves + 5 a ritmo MM + 2 suaves", "Ensayo general: desayuno, geles y equipación.", 14)),
}
PHASE = {1: "Base", 2: "Base", 3: "Base", 4: "Absorción", 5: "Base", 6: "Específico + Navidad", 7: "Descarga (vacaciones)", 8: "Específico", 9: "Específico (pico)", 10: "Afinado", 11: "Carrera"}
NOTE = {
 1: "Arrancamos con poco volumen. No te excedas en los rodajes suaves.",
 2: "Subimos el largo pensando en el 6 de diciembre.",
 3: "Semana del maratón con tu amigo. Pierna recortada y sin Brazos.",
 4: "Absorción tras los 25 km y viaje a Nápoles: todo de lunes a jueves.",
 5: "Última semana del Bloque 1, la más exigente. Primera toma de ritmo de media en el largo.",
 6: "Semana normal antes de irte: gimnasio de lunes a jueves, ritmo de media el día 25 y largo el 27 en el pueblo.",
 7: "Descarga aprovechando las vacaciones: rodajes suaves en el pueblo, una sesión ligera el 30 y del 31 al 3 descanso total.",
 8: "Vuelta tras la descarga: test 10K el lunes 4. Si después de 9 días sin pesas notas los básicos pesados, haz 1 serie menos en sentadilla y banca.",
 9: "Semana pico (~38 km). Si los bloques a ritmo MM salen cómodos, ese es tu ritmo de carrera.",
 10: "Afinado: menos volumen, misma intensidad.",
 11: "Semana de carrera. Confía en el trabajo hecho.",
}

def week_days(w):
    """Devuelve 7 listas de sesiones (lun..dom)."""
    D = [[] for _ in range(7)]
    tr_abs = lambda: gsess("Tracción + abdominales", gym("Tracción", w) + abs_brazos(w))
    if w == 3:
        D[0] = [rsess("Rodaje suave 25 min + 6 pasadas", Z2 + " " + PAS, 5), gsess("Empuje", gym("Empuje", w))]
        D[1] = [gsess("Tracción", gym("Tracción", w))]
        D[2] = [gsess("Pierna (recortada)", gym("Pierna", w))]
        D[3] = [EZ(5, 0)]
        D[4] = [gsess("Torso + abdominales", gym("Torso", w))]
        D[6] = [rsess("Largo con tu amigo: 25 km a 5:08/km", "Planificado 21 km suaves; hecho 25 km a 5:08/km.", 25, milestone="25 km")]
    elif w == 4:
        D[0] = [gsess("Empuje", gym("Empuje", w))]
        D[1] = [rsess("Largo 10 km (adelantado por el viaje)", Z2, 10), tr_abs()]
        D[2] = [gsess("Pierna", gym("Pierna", w))]
        D[3] = [rsess("4 × 1 km a umbral, 2 min de trote", UMB + " Si vienes cargado, córrelo suave.", 8), gsess("Torso + abdominales", gym("Torso", w))]
    elif w == 6:
        # Semana normal (inicio del bloque específico) antes de irse el 26
        D[0] = [EZ(6, 4), gsess("Empuje", gym("Empuje", 7))]
        D[1] = [gsess("Tracción + abdominales", gym("Tracción", 7) + abs_brazos(7))]
        D[2] = [gsess("Pierna", gym("Pierna", 7))]
        D[3] = [gsess("Torso + abdominales", gym("Torso", 7))]
        D[4] = [rsess("3 × 3 km a ritmo MM, 90 s de trote", RMM, 13)]
        D[6] = [rsess("Largo 16 km (pueblo)", Z2 + " Gel en el min 40 y 80.", 16)]
    elif w == 7:
        # Descarga: fuera del 26 al 29 (solo correr) y del 31 al 3 (nada)
        D[0] = [rsess("Opcional: rodaje suave 5 km (pueblo)", Z2, 5, optional=True)]
        D[1] = [rsess("Rodaje suave 6 km (pueblo)", Z2, 6)]
        D[2] = [gsess("Cuerpo completo (descarga)", [ex(n, c) for n, c in (("Sentadilla", "2x6@7"), ("Press de banca", "2x6@7"), ("Remo con barra", "2x8@7"), ("Press militar con barra", "2x6@7"), ("Crunch en máquina", "2x12@7"))]),
                rsess("Opcional: rodaje suave 5 km", Z2, 5, optional=True)]
    elif w == 11:
        D[0] = [EZ(5, 4), gsess("Empuje (suave)", [ex(n, "2x8@6-7") for n in ("Press de banca", "Press inclinado con mancuernas", "Press militar con mancuernas")] + [ex("Vuelos laterales", "2x12@6-7")])]
        D[1] = [gsess("Tracción (suave)", [ex("Remo con barra", "2x8@6-7"), ex("Dorsalera agarre prono", "2x10@6-7"), ex("Remo a un brazo en máquina", "2x10@6-7")])]
        D[2] = [{"type": "mobility", "title": "Movilidad + activación (15 min)", "details": "Sin pierna. Puente de glúteo, plancha.", "optional": True}]
        D[3] = [rsess("2 km + 3 × 1 km a ritmo MM (2 min) + 1,5 km", "Corta y controlada, para llegar afilado.", 7)]
        D[5] = [rsess("Opcional: 15 min de trote + 3 pasadas", "Solo para soltar piernas.", 2.5, optional=True)]
        D[6] = [rsess("MEDIA MARATÓN CASTELLÓN", "Km 0-5 a ritmo MM + 5 s · km 5-16 a ritmo MM · km 16-21 aprieta. Geles en el km 7 y 14.", 21.1, milestone="Media maratón")]
    else:
        q, ez, sa = RUN[w]
        mon, thu = (q, ez) if w == 1 else (ez, q)
        D[0] = [mon, gsess("Empuje", gym("Empuje", w))]
        D[1] = [gsess("Tracción", gym("Tracción", w))]
        D[2] = [gsess("Pierna", gym("Pierna", w))]
        D[3] = [thu]
        D[4] = [gsess("Torso + abdominales", gym("Torso", w))]
        D[5] = [sa]
        D[6] = [gsess("Brazos + abdominales", brazos(w), optional=True)]
        if w == 8:
            D[0][0] = rsess("Test 10K a fondo", "2 km de calentamiento + 10K a tope en llano + 1 km suave. Si sale en ≤ 47:30, el ritmo MM pasa a 5:00–5:05. Si el jueves vas cargado, haz 3 × 2 km.", 13, milestone="Test 10K")
    return D

days = []
for w in range(1, 12):
    D = week_days(w)
    for i in range(7):
        d = START + dt.timedelta((w - 1) * 7 + i)
        sess = []
        for j, s in enumerate(D[i]):
            s = dict(s); s["id"] = f"{d.isoformat()}-{j}"
            sess.append(s)
        days.append({"date": d.isoformat(), "week": w, "sessions": sess})

plan = {
 "format": "tracker-plan/1",
 "id": "hibrido-castellon-2027",
 "revision": REVISION,
 "name": "Híbrido · Media Castellón",
 "description": "11 semanas · 5 días de fuerza + 3 de running",
 "start": START.isoformat(), "end": (START + dt.timedelta(76)).isoformat(),
 "goal": {"name": "Media Maratón Castellón", "date": "2027-01-31"},
 "weeks": {str(w): {"phase": PHASE[w], "note": NOTE[w]} for w in range(1, 12)},
 "days": days,
}
json.dump(plan, open(OUT, "w"), ensure_ascii=False, indent=1)
g = sum(1 for d in days for s in d["sessions"] if s["type"] == "gym")
r = sum(1 for d in days for s in d["sessions"] if s["type"] == "run")
print("days", len(days), "gym", g, "run", r)
