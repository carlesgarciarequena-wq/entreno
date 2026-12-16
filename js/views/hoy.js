import { esc, fmtDayLong, addDays, diffDays, num, fmtDuration, fmtPace, cap, DOW, weekday } from '../util.js';
import { I } from '../icons.js';
import { dayOf, weekOf, weekInfo, dayStats, isDone, setDone, runLogsOn, gymLogsOn, sessionsOf } from '../model.js';
import { suggest, targetLabel } from '../progression.js';
import { parseStrongCSV } from '../strong.js';
import { importStrongHistory, unmappedStrongNames, importStravaRuns, mergePublishedPlan } from '../model.js';
import { parseStravaCSV } from '../runs.js';

const open = new Set();
const ICON = { up: '▲', eq: '=', new: '?', down: '▼' };

function header(ctx, date) {
  const { state, today } = ctx;
  const w = weekOf(state, date);
  const info = w ? weekInfo(state, w) : null;
  const goal = state.plan.goal;
  const left = goal ? diffDays(today, goal.date) : null;
  const sub = `${fmtDayLong(date)}${w ? ` · Semana ${w}` : ''}${info?.phase ? ` · ${esc(info.phase)}` : ''}`;
  const title = date === today ? 'Hoy' : date === addDays(today, 1) ? 'Mañana' : date === addDays(today, -1) ? 'Ayer' : cap(DOW[weekday(date)]);
  return `
  <div class="pad between">
    <div class="col"><h1 class="title">${title}</h1><span class="sub">${sub}</span></div>
    ${left != null && left >= 0 ? `<a href="#/plan" class="card" style="padding:8px 12px;display:flex;flex-direction:column;align-items:flex-end;gap:3px;border-radius:12px" aria-label="Plan y objetivo: ${left} días para ${esc(goal.name)}">
      <span class="num red" style="font-size:22px;line-height:1">${left} <span style="font-size:15px">${left === 1 ? 'día' : 'días'}</span></span>
      <span style="font-size:12px;font-weight:600;color:var(--text2)">${esc(goal.name)}</span></a>` : `<a href="#/plan" class="icon-btn" aria-label="Plan y objetivo">${I.gear()}</a>`}
  </div>
  <div class="pad row mt12">
    <a class="icon-btn" href="#/hoy?d=${addDays(date, -1)}" aria-label="Día anterior">${I.back(16)}</a>
    ${date !== today ? `<a class="pill" href="#/hoy">Ir a hoy</a>` : ''}
    <div class="grow"></div>
    <a class="icon-btn" href="#/hoy?d=${addDays(date, 1)}" aria-label="Día siguiente">${I.next(16)}</a>
  </div>`;
}

function check(date, s, done) {
  return `<button class="check-wrap" data-act="toggle" data-id="${esc(s.id)}" aria-pressed="${done}" aria-label="Marcar ${esc(s.name || s.title)} como hecha">
    <span class="check ${done ? 'on' : ''}">${done ? I.check(14) : ''}</span>Hecho</button>`;
}

function runCard(ctx, date, s) {
  const done = isDone(ctx.state, date, s.id);
  const logs = runLogsOn(ctx.state, date);
  return `<section class="card mx mt12">
    <div class="card-head">
      <div class="row grow" style="gap:12px">${I.run()}<div class="col grow"><span class="h2" style="font-size:18px">${esc(s.title)}</span>
      ${s.optional ? '<span class="chip" style="align-self:flex-start">Opcional</span>' : ''}</div></div>
      ${check(date, s, done)}
    </div>
    <div class="card-pad col" style="gap:10px">
      <span style="font-size:14px;color:var(--text2);line-height:1.4">${esc(s.details || '')}</span>
      ${logs.map((r) => `<span class="chip done" style="align-self:flex-start">✓ ${num(r.km, 2)} km · ${fmtDuration(r.seconds)} · ${fmtPace(r.seconds, r.km)}</span>`).join('')}
      <a class="btn ghost" href="#/carrera?d=${date}">${I.image()} Registrar carrera</a>
    </div>
  </section>`;
}

function gymCard(ctx, date, s) {
  const { state } = ctx;
  const done = isDone(state, date, s.id);
  const logged = gymLogsOn(state, date);
  const loggedBy = {};
  for (const l of logged) for (const e of l.exercises) { const n = state.mapping[e.strongName] || e.exercise; if (n) loggedBy[n] = e; }
  const rows = (s.exercises || []).map((e, i) => {
    const sg = suggest(state, e, date);
    const key = `${s.id}:${i}`;
    const isOpen = open.has(key);
    const did = loggedBy[e.name];
    const didTxt = did ? did.sets.filter((x) => !x.warmup).map((x) => (x.kg != null ? `${num(x.kg, 2)}×${x.reps}` : `${x.reps}`)).join(' · ') : '';
    const meta = did ? `hecho ${didTxt}` : sg.kind === 'calibrate' ? 'sin historial' : `último ${sg.last}`;
    const right = did
      ? `<span class="dot up" aria-label="hecho">${I.check(12)}</span>`
      : `<span class="kg">${esc(sg.label)}</span><span class="dot ${sg.status}" aria-label="${sg.status}">${ICON[sg.status]}</span>`;
    return `<div>
      <button class="ex-row" data-act="ex" data-key="${esc(key)}" aria-expanded="${isOpen}">
        <span class="col grow" style="gap:1px"><span class="name">${esc(e.name)}</span>
        <span class="meta">${esc(targetLabel(e))} · ${esc(meta)}</span></span>
        <span class="row" style="gap:10px">${right}</span>
      </button>
      ${isOpen ? `<div class="ex-detail">
        ${sg.parts ? `<span>${sg.parts.map((p) => `${esc(p.label)}: <b>${num(p.kg, 2)} kg</b>`).join(' · ')}</span>` : ''}
        ${sg.kind === 'calibrate' ? '<span>Elige un peso con el que llegues a las reps con ese RPE. Desde la próxima vez te lo calculo yo.</span>' : ''}
        ${sg.note ? `<span class="muted">${esc(sg.note)}</span>` : ''}
        <span>Descanso: ${esc(e.rest || '–')}</span>
        ${e.notes ? `<span class="muted">${esc(e.notes)}</span>` : ''}
      </div>` : ''}
    </div>`;
  }).join('');
  return `<section class="card mx mt12">
    <div class="card-head">
      <div class="col grow" style="gap:2px"><span class="h2" style="font-size:18px">${esc(s.name)}</span>
      <span class="label">${(s.exercises || []).length} ejercicios · peso sugerido${s.optional ? ' · opcional' : ''}</span></div>
      <a class="icon-btn" href="#/editar?d=${date}&s=${encodeURIComponent(s.id)}" aria-label="Editar sesión">${I.edit()}</a>
      ${check(date, s, done)}
    </div>
    <div class="list">${rows}</div>
  </section>`;
}

function mobilityCard(ctx, date, s) {
  const done = isDone(ctx.state, date, s.id);
  return `<section class="card mx mt12"><div class="card-head"><div class="col grow"><span class="h2" style="font-size:18px">${esc(s.title)}</span>
    <span class="label">${esc(s.details || '')}</span></div>${check(date, s, done)}</div></section>`;
}

function summary(s) { return s.type === 'gym' ? s.name : s.title; }

export default {
  tab: 'hoy',
  render(ctx) {
    const { state } = ctx;
    const date = ctx.params.d || ctx.today;
    const day = dayOf(state, date);
    const st = dayStats(state, date);
    const sessions = day?.sessions || [];
    const hasGym = sessions.some((s) => s.type === 'gym');
    const next = addDays(date, 1);
    const nextS = sessionsOf(state, next);
    const w = weekOf(state, date);
    const note = w ? weekInfo(state, w).note : '';
    let html = header(ctx, date);
    if (ctx.pendingPlan) {
      html += `<section class="card mx mt12 card-pad col" style="gap:10px;border-color:var(--green)">
        <span style="font-size:14px;line-height:1.4"><b>Plan actualizado disponible.</b> Cambia los días desde hoy; lo que ya has hecho y marcado se mantiene.</span>
        <button class="btn" data-act="updatePlan">Actualizar plan</button></section>`;
    }
    if (sessions.length) {
      html += `<div class="pad mt16 col" style="gap:6px"><div class="between label"><span>Progreso del día</span><span style="color:var(--text)">${st.done} / ${st.total} sesiones${st.optDone ? ` (+${st.optDone} opcional)` : ''}</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.round((st.pct ?? 0) * 100)}%"></div></div></div>`;
    }
    if ((!state.importedCSV || !state.importedStrava) && date === ctx.today) {
      html += `<section class="card mx mt12 card-pad col" style="gap:10px">
        <span style="font-size:14px;line-height:1.4"><b>Primer paso:</b> importa tu historial para tener pesos sugeridos, km y gráficos desde hoy.</span>
        ${!state.importedCSV ? `<label class="btn" style="cursor:pointer">${I.upload()} Historial de Strong (CSV)<input type="file" accept=".csv,text/csv,text/plain,text/comma-separated-values" class="hidden" data-act="csv" data-on="change"></label>
        <span class="sub" style="line-height:1.4">Strong: Ajustes → Exportar datos.</span>` : ''}
        ${!state.importedStrava ? `<label class="btn ${state.importedCSV ? '' : 'ghost'}" style="cursor:pointer">${I.run(18)} Carreras de Strava (activities.csv)<input type="file" accept=".csv,text/csv,text/plain,text/comma-separated-values" class="hidden" data-act="strava" data-on="change"></label>
        <span class="sub" style="line-height:1.4">Strava web: Ajustes → Mi cuenta → Descargar o eliminar tu cuenta → Solicitar archivo. Del .zip, el archivo activities.csv.</span>` : ''}
      </section>`;
    }
    for (const s of sessions) html += s.type === 'run' ? runCard(ctx, date, s) : s.type === 'gym' ? gymCard(ctx, date, s) : mobilityCard(ctx, date, s);
    if (!sessions.length) html += `<section class="card mx mt12 card-pad"><span class="h2">Descanso</span><p class="sub" style="margin:4px 0 0">${day ? 'No hay nada planificado. Recupera bien.' : 'Este día está fuera del plan.'}</p></section>`;
    html += `<div class="mx mt12 col" style="gap:8px">
      <a class="btn" href="#/importar?d=${date}">${I.clip()} Pegar entreno de Strong</a>
    </div>`;
    if (nextS.length) {
      html += `<a class="card mx mt12 card-pad row" href="#/hoy?d=${next}" style="gap:12px;color:var(--text)">${I.run()}<span class="col grow"><span class="caps">${date === ctx.today ? 'Mañana' : 'Siguiente día'} · ${esc(fmtDayLong(next))}</span>
        <span style="font-size:14px;font-weight:600">${nextS.map((s) => esc(summary(s))).join(' + ')}</span></span></a>`;
    }
    if (note) html += `<details class="card mx mt12 card-pad"><summary class="label" style="cursor:pointer">Nota de la semana</summary><p style="margin:8px 0 0;font-size:14px;color:var(--text2);line-height:1.45">${esc(note)}</p></details>`;
    return html;
  },
  actions: {
    toggle(el, ev, ctx) {
      const date = ctx.params.d || ctx.today;
      const id = el.dataset.id;
      setDone(ctx.state, date, id, !isDone(ctx.state, date, id));
      ctx.save(); ctx.render();
    },
    updatePlan(el, ev, ctx) {
      mergePublishedPlan(ctx.state, ctx.pendingPlan, ctx.today);
      ctx.pendingPlan = null;
      ctx.save(); ctx.toast('Plan actualizado.'); ctx.render();
    },
    async strava(el, ev, ctx) {
      const f = el.files?.[0]; if (!f) return;
      try {
        const n = importStravaRuns(ctx.state, parseStravaCSV(await f.text()));
        ctx.save(); ctx.toast(`${n} carreras importadas de Strava.`); ctx.render();
      } catch (e) { ctx.toast(e.message); }
    },
    async csv(el, ev, ctx) {
      const f = el.files?.[0]; if (!f) return;
      try {
        const n = importStrongHistory(ctx.state, parseStrongCSV(await f.text()));
        ctx.save();
        const um = unmappedStrongNames(ctx.state).length;
        ctx.toast(`${n} entrenos importados.${um ? ` ${um} ejercicios por emparejar en Plan y objetivo.` : ''}`);
        ctx.render();
      } catch (e) { ctx.toast(e.message); }
    },
    ex(el, ev, ctx) {
      const k = el.dataset.key;
      if (open.has(k)) open.delete(k); else open.add(k);
      ctx.render();
    },
  },
};
