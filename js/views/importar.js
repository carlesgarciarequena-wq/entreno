import { esc, num, fmtDayLong } from '../util.js';
import { I } from '../icons.js';
import { parseStrongText } from '../strong.js';
import { prepareImport, saveGymImport, allPlanExerciseNames, gymSessionsOn } from '../model.js';
import { rpeNum } from '../progression.js';

let draft = null;   // revisión en curso
let text = '';

function targetRpe(ctx, name) {
  for (const s of gymSessionsOn(ctx.state, draft.date)) {
    const e = (s.exercises || []).find((x) => x.name === name);
    if (e) return rpeNum(e.rpe);
  }
  return null;
}

function step1(ctx) {
  return `
  <div class="pad col" style="gap:8px">
    <a class="link-btn" href="#/hoy${ctx.params.d ? `?d=${ctx.params.d}` : ''}">${I.back()} Volver</a>
    <h1 class="title">Pegar entreno</h1>
    <p class="sub" style="margin:0;line-height:1.4">En Strong abre el entreno terminado, pulsa <b>Compartir → Copiar texto</b> y pégalo aquí.</p>
  </div>
  <div class="mx mt12 col" style="gap:10px">
    <button class="btn ghost" data-act="paste">${I.clip()} Pegar del portapapeles</button>
    <label class="field">Texto de Strong<textarea class="input" data-act="text" data-on="input" placeholder="Torso&#10;jueves, 10 de diciembre de 2026, 7:08&#10;&#10;Overhead Press (Barbell)&#10;Serie 1: 40 kg × 9">${esc(text)}</textarea></label>
  </div>
  <div class="footer-bar"><div class="inner"><button class="btn" data-act="parse" ${text.trim() ? '' : 'disabled'}>Revisar</button></div></div>`;
}

function step2(ctx) {
  const all = allPlanExerciseNames(ctx.state);
  const sessNames = draft.sessions.flatMap((s) => (s.exercises || []).map((e) => e.name));
  const opts = (sel) => {
    const first = [...new Set(sessNames)];
    const rest = all.filter((n) => !first.includes(n));
    const o = (n) => `<option value="${esc(n)}" ${n === sel ? 'selected' : ''}>${esc(n)}</option>`;
    return `<option value="" ${!sel ? 'selected' : ''}>¿Qué ejercicio del plan es?</option>` +
      (first.length ? `<optgroup label="Sesión de este día">${first.map(o).join('')}</optgroup>` : '') +
      `<optgroup label="Resto del plan">${rest.map(o).join('')}</optgroup><option value="__skip" ${sel === '__skip' ? 'selected' : ''}>No es del plan (guardar sin emparejar)</option>`;
  };
  const warnings = draft.exercises.reduce((a, e) => a + e.warnings.length + (e.exercise ? 0 : 1), 0);
  const cards = draft.exercises.map((e, i) => {
    const sets = e.sets.filter((s) => !s.warmup);
    const kgs = [...new Set(sets.map((s) => s.kg))];
    const summary = sets.length && kgs.length === 1
      ? `${kgs[0] == null ? 'PC' : `${num(kgs[0], 2)} kg`} · ${sets.map((s) => s.reps).join('/')}`
      : sets.map((s) => (s.kg == null ? `${s.reps}` : `${num(s.kg, 2)}×${s.reps}`)).join(' · ');
    const tr = targetRpe(ctx, e.exercise);
    return `<div class="card" style="border-color:${e.warnings.length || !e.exercise ? '#6B4A12' : 'var(--line)'};padding:10px 12px;display:flex;flex-direction:column;gap:8px">
      <div class="between"><span style="font-size:12px;color:var(--muted)">${esc(e.strongName)}</span><span class="num" style="font-size:15px;color:var(--text2);white-space:nowrap">${esc(summary)}</span></div>
      <select class="input" data-act="map" data-on="change" data-i="${i}" aria-label="Ejercicio del plan para ${esc(e.strongName)}">${opts(e.exercise)}</select>
      ${e.warnings.map((w, j) => `<div class="between amber" style="font-size:13px"><span>Serie ${w.set + 1}: ${num(w.kg, 2)} kg. ¿Querías ${num(w.fix, 2)}?</span>
        <button class="pill" style="background:var(--amber);color:var(--bg);border:0" data-act="fix" data-i="${i}" data-j="${j}">Corregir</button></div>`).join('')}
      <div class="between"><span style="font-size:12px;color:var(--muted)">RPE de la última serie${tr ? ` (objetivo ${num(tr, 1)})` : ''}</span>
        <div class="rpe" role="group" aria-label="RPE">${[7, 8, 9, 10].map((v) => `<button class="${e.rpe === v ? 'on' : ''}" data-act="rpe" data-i="${i}" data-v="${v}" aria-pressed="${e.rpe === v}">${v}</button>`).join('')}</div></div>
    </div>`;
  }).join('');
  return `
  <div class="pad col" style="gap:8px">
    <button class="link-btn" data-act="back">${I.back()} Cambiar texto</button>
    <h1 class="title">Revisar entreno</h1>
    <div class="row" style="flex-wrap:wrap">
      <span class="chip">Strong · ${esc(draft.name || 'Entreno')}${draft.time ? ` · ${draft.time}` : ''}</span>
      ${warnings ? `<span class="chip warn">${warnings} ${warnings === 1 ? 'aviso' : 'avisos'}</span>` : ''}
    </div>
    <label class="field">Fecha del entreno<input type="date" class="input" value="${draft.date}" data-act="date" data-on="change"></label>
    <span class="sub">${draft.sessions.length ? `Se marcará como hecho: ${draft.sessions.map((s) => esc(s.name)).join(', ')} (${esc(fmtDayLong(draft.date))})` : 'Ese día no tiene sesión de gimnasio en el plan; se guardará igualmente en tu historial.'}</span>
  </div>
  <div class="mx mt12 col" style="gap:8px">${cards}</div>
  <div class="footer-bar"><div class="inner">
    <button class="btn" data-act="save">Guardar entreno</button>
    <span class="label" style="text-align:center">Se recalculan los pesos sugeridos de las próximas sesiones</span>
  </div></div>`;
}

export default {
  render(ctx) {
    if (ctx.params.new) { draft = null; text = ''; }
    return draft ? step2(ctx) : step1(ctx);
  },
  actions: {
    text(el) { text = el.value; const b = document.querySelector('[data-act="parse"]'); if (b) b.disabled = !text.trim(); },
    async paste(el, ev, ctx) {
      try { text = await navigator.clipboard.readText(); ctx.render(); }
      catch (e) { ctx.toast('No puedo leer el portapapeles: mantén pulsado el cuadro y elige Pegar.'); }
    },
    parse(el, ev, ctx) {
      const p = parseStrongText(text);
      if (!p.exercises.length) { ctx.toast(p.errors[0] || 'No he entendido el texto.'); return; }
      draft = prepareImport(ctx.state, p, p.date || ctx.params.d || ctx.today);
      ctx.render(); window.scrollTo(0, 0);
    },
    back(el, ev, ctx) { draft = null; ctx.render(); },
    date(el, ev, ctx) {
      const keep = draft;
      draft = prepareImport(ctx.state, { name: keep.name, time: keep.time, exercises: keep.exercises.map(({ exercise, rpe, ...r }) => r) }, el.value);
      draft.exercises.forEach((e, i) => { e.rpe = keep.exercises[i].rpe; if (keep.exercises[i].exercise) e.exercise = keep.exercises[i].exercise; });
      ctx.render();
    },
    map(el, ev, ctx) { draft.exercises[+el.dataset.i].exercise = el.value || null; ctx.render(); },
    fix(el, ev, ctx) {
      const e = draft.exercises[+el.dataset.i];
      const w = e.warnings[+el.dataset.j];
      e.sets[w.set].kg = w.fix;
      e.warnings.splice(+el.dataset.j, 1);
      ctx.render();
    },
    rpe(el, ev, ctx) {
      const e = draft.exercises[+el.dataset.i];
      const v = +el.dataset.v;
      e.rpe = e.rpe === v ? null : v;
      ctx.render();
    },
    save(el, ev, ctx) {
      const missing = draft.exercises.filter((e) => !e.exercise).length;
      draft.exercises.forEach((e) => { if (e.exercise === '__skip') e.exercise = null; });
      const date = draft.date;
      saveGymImport(ctx.state, draft);
      ctx.save();
      draft = null; text = '';
      ctx.toast(missing ? `Guardado. ${missing} ejercicio(s) sin emparejar.` : 'Entreno guardado y sesión marcada como hecha.');
      ctx.go(`#/hoy?d=${date}`);
    },
  },
};
