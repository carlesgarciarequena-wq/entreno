import { esc, addDays, mondayOf, fmtDayLong } from '../util.js';
import { I } from '../icons.js';
import { dayOf, editSession, moveSession, allPlanExerciseNames } from '../model.js';
import { targetLabel } from '../progression.js';

let draft = null; // { date, id, scope, openIdx, exercises, moveTo, name }

function load(ctx) {
  const { d, s } = ctx.params;
  if (draft && draft.date === d && draft.id === s) return true;
  const sess = dayOf(ctx.state, d)?.sessions.find((x) => x.id === s);
  if (!sess || sess.type !== 'gym') return false;
  draft = { date: d, id: s, scope: 'one', openIdx: -1, name: sess.name, moveTo: d,
    exercises: sess.exercises.map((e, i) => ({ ...e, _orig: i })) };
  return true;
}

export default {
  render(ctx) {
    if (!load(ctx)) return `<div class="pad"><a class="link-btn" href="#/hoy">${I.back()} Volver</a><p class="sub">No encuentro esa sesión.</p></div>`;
    const monday = mondayOf(draft.date);
    const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    const names = allPlanExerciseNames(ctx.state);
    const base = draft.name.replace(/\s*\(.*\)$/, '');
    const rows = draft.exercises.map((e, i) => `
      <div>
        <div class="row" style="padding:6px 8px 6px 12px">
          <div class="col" style="gap:0"><button class="icon-btn" style="width:32px;height:26px;border:0;background:none" data-act="upx" data-i="${i}" aria-label="Subir ${esc(e.name)}" ${i ? '' : 'disabled'}>${I.up(14)}</button>
          <button class="icon-btn" style="width:32px;height:26px;border:0;background:none" data-act="downx" data-i="${i}" aria-label="Bajar ${esc(e.name)}" ${i < draft.exercises.length - 1 ? '' : 'disabled'}>${I.down(14)}</button></div>
          <button class="ex-row grow" style="padding:6px 4px" data-act="open" data-i="${i}" aria-expanded="${draft.openIdx === i}">
            <span class="col" style="gap:1px"><span class="name">${esc(e.name || 'Nuevo ejercicio')}</span><span class="meta">${esc(targetLabel(e))}</span></span></button>
          <button class="icon-btn" style="border:0;background:none" data-act="del" data-i="${i}" aria-label="Quitar ${esc(e.name)}">${I.x()}</button>
        </div>
        ${draft.openIdx === i ? `<div class="col" style="gap:8px;padding:0 16px 14px">
          <label class="field">Ejercicio<input class="input" list="exnames" value="${esc(e.name)}" data-act="f" data-on="change" data-i="${i}" data-k="name"></label>
          <div class="tiles">
            <label class="field">Series<input class="input" inputmode="numeric" value="${esc(e.sets)}" data-act="f" data-on="change" data-i="${i}" data-k="sets"></label>
            <label class="field">Reps<input class="input" value="${esc(e.reps)}" data-act="f" data-on="change" data-i="${i}" data-k="reps"></label>
            <label class="field">RPE<input class="input" inputmode="decimal" value="${esc(String(e.rpe).replace('.', ','))}" data-act="f" data-on="change" data-i="${i}" data-k="rpe"></label>
          </div>
          <label class="field">Descanso<input class="input" value="${esc(e.rest || '')}" data-act="f" data-on="change" data-i="${i}" data-k="rest"></label>
          <label class="field">Notas<input class="input" value="${esc(e.notes || '')}" data-act="f" data-on="change" data-i="${i}" data-k="notes"></label>
        </div>` : ''}
      </div>`).join('');
    return `
    <div class="pad col" style="gap:8px">
      <a class="link-btn" href="#/hoy?d=${draft.date}" data-act="cancel">${I.back()} Cancelar</a>
      <h1 class="title">Editar ${esc(base)}</h1>
      <span class="sub">${esc(fmtDayLong(draft.date))}</span>
    </div>
    <div class="mx mt12 col" style="gap:6px">
      <span class="label">Aplicar cambios a</span>
      <div class="seg" role="group" aria-label="Alcance">
        <button class="${draft.scope === 'one' ? 'on' : ''}" data-act="scope" data-v="one">Solo esta sesión</button>
        <button class="${draft.scope === 'all' ? 'on' : ''}" data-act="scope" data-v="all">Todos los ${esc(base)}</button>
      </div>
      ${draft.scope === 'all' ? '<span class="sub">Cambios de ejercicio, altas y bajas se copian a las sesiones de este tipo que quedan. Cada semana conserva sus series y RPE salvo que los cambies aquí.</span>' : ''}
    </div>
    <datalist id="exnames">${names.map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>
    <div class="card mx mt12"><div class="list">${rows}</div>
      <button class="link-btn" style="width:100%;justify-content:center;border-top:1px solid var(--surface2)" data-act="add">${I.plus()} Añadir ejercicio</button></div>
    <div class="card mx mt12 card-pad between">
      <span style="font-size:14px;font-weight:600">Día de la sesión</span>
      <select class="input" style="width:auto" data-act="move" data-on="change" aria-label="Día de la sesión">
        ${days.map((d) => `<option value="${d}" ${d === draft.moveTo ? 'selected' : ''}>${esc(fmtDayLong(d))}</option>`).join('')}
      </select>
    </div>
    <div class="footer-bar"><div class="inner"><button class="btn" data-act="save">Guardar cambios</button></div></div>`;
  },
  actions: {
    cancel() { draft = null; },
    scope(el, ev, ctx) { draft.scope = el.dataset.v; ctx.render(); },
    open(el, ev, ctx) { const i = +el.dataset.i; draft.openIdx = draft.openIdx === i ? -1 : i; ctx.render(); },
    f(el) {
      const e = draft.exercises[+el.dataset.i];
      let v = el.value.trim();
      if (el.dataset.k === 'rpe') v = v.replace(',', '.');
      e[el.dataset.k] = v;
    },
    upx(el, ev, ctx) { const i = +el.dataset.i; const a = draft.exercises; [a[i - 1], a[i]] = [a[i], a[i - 1]]; draft.openIdx = -1; ctx.render(); },
    downx(el, ev, ctx) { const i = +el.dataset.i; const a = draft.exercises; [a[i + 1], a[i]] = [a[i], a[i + 1]]; draft.openIdx = -1; ctx.render(); },
    del(el, ev, ctx) { draft.exercises.splice(+el.dataset.i, 1); draft.openIdx = -1; ctx.render(); },
    add(el, ev, ctx) {
      draft.exercises.push({ name: '', sets: '3', reps: '10-12', rpe: '8', rest: '1-2 min', notes: '' });
      draft.openIdx = draft.exercises.length - 1; ctx.render();
    },
    move(el) { draft.moveTo = el.value; },
    save(el, ev, ctx) {
      const exs = draft.exercises.filter((e) => e.name);
      for (const e of exs) {
        if (!/^\d+$/.test(String(e.sets)) || !/^[\dx+\-\s]+$/.test(String(e.reps)) || !/^\d+(\.\d+)?(-\d+(\.\d+)?)?$/.test(String(e.rpe))) {
          ctx.toast(`Revisa series, reps o RPE de "${e.name}".`); return;
        }
      }
      editSession(ctx.state, draft.date, draft.id, { exercises: exs }, draft.scope);
      let goTo = draft.date;
      if (draft.moveTo !== draft.date) { moveSession(ctx.state, draft.date, draft.id, draft.moveTo); goTo = draft.moveTo; }
      ctx.save();
      draft = null;
      ctx.toast('Sesión actualizada.');
      ctx.go(`#/hoy?d=${goTo}`);
    },
  },
};
