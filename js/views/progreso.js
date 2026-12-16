import { esc, num, fmtDayShort, fmtDuration, fmtPace, addDays, mondayOf } from '../util.js';
import { I } from '../icons.js';
import { lineChart, barChart } from '../charts.js';
import { predictRaces } from '../runs.js';
import { loggedExercises, weekStats, planWeeks } from '../model.js';
import { trend, entrySummary, entryVolume, incrementFor, STALL_TIPS, suggest } from '../progression.js';
import { liftKey } from '../exercises.js';

const STATUS = { up: ['var(--green)', 'Subiendo'], eq: ['var(--muted)', 'Mantiene · bien en déficit'], down: ['var(--amber)', 'Baja 2 sesiones'], new: ['var(--muted)', 'Una sesión'] };

function nextSuggestion(ctx, name) {
  const { state, today } = ctx;
  for (const d of state.plan.days) {
    if (d.date < today) continue;
    for (const s of d.sessions) {
      const e = (s.exercises || []).find((x) => x.name === name || liftKey(x.name) === liftKey(name));
      if (e) return { date: d.date, sg: suggest(state, e, d.date) };
    }
  }
  return null;
}

function strength(ctx) {
  const { state } = ctx;
  const names = loggedExercises(state);
  if (!names.length) return `<div class="card mx mt16 card-pad"><span class="h2">Aún no hay datos</span>
    <p class="sub" style="margin:6px 0 12px;line-height:1.4">Pega tu primer entreno de Strong o importa tu historial y aquí verás tu 1RM estimado, récords y evolución.</p>
    <a class="btn ghost" href="#/plan">${I.upload()} Importar historial de Strong</a></div>`;
  const BASICS = ['Sentadilla', 'Remo con barra', 'Press de banca'];
  const basics = BASICS.filter((n) => names.includes(n));
  const sel = names.includes(ctx.params.e) ? ctx.params.e : (basics[0] || names[0]);
  const showAll = ctx.params.all === '1' || !BASICS.includes(sel);
  const range = ctx.params.r === 'all' ? 'all' : '90';
  const t = trend(state, sel);
  const since = new Date(ctx.today); since.setDate(since.getDate() - 90);
  const sinceISO = since.toISOString().slice(0, 10);
  const allPts = t.pts;
  const pts = range === 'all' ? allPts : allPts.filter((p) => p.date >= sinceISO);
  const chartPts = pts.length ? pts : allPts.slice(-1);
  const last = allPts[allPts.length - 1];
  const prev = allPts[allPts.length - 2];
  const delta = last && prev ? last.e1 - prev.e1 : null;
  const best = t.history.reduce((b, e) => { for (const s of e.sets) if (s.kg != null && (!b || s.kg > b.kg || (s.kg === b.kg && s.reps > b.reps))) b = { ...s, date: e.date }; return b; }, null);
  const inc = incrementFor(state, sel);
  const nx = nextSuggestion(ctx, sel);
  const chipNames = showAll ? [...basics, ...names.filter((n) => !BASICS.includes(n))] : basics;
  const q = (n, extra = '') => `#/progreso?e=${encodeURIComponent(n)}${extra}`;
  const chips = chipNames.map((n) => `<a class="pill ${n === sel ? 'on' : ''}" href="${q(n, showAll ? '&all=1' : '')}">${esc(n)}</a>`).join('') +
    (showAll ? `<a class="pill" href="${q(basics[0] || sel)}">Solo básicos</a>` : `<a class="pill" href="${q(sel, '&all=1')}">Más ejercicios</a>`);
  const statusList = (showAll ? names : basics).map((n) => {
    const tr = trend(state, n);
    const [c, txt] = STATUS[tr.status] || STATUS.eq;
    return `<a class="row" href="#/progreso?e=${encodeURIComponent(n)}" style="padding:10px 14px;gap:10px;color:var(--text)"><span class="sdot" style="background:${c}"></span>
      <span class="grow" style="font-size:14px;font-weight:600">${esc(n)}</span><span style="font-size:12px;color:${tr.stalled ? 'var(--amber)' : c}">${tr.stalled ? 'Estancado' : txt}</span></a>`;
  }).join('');
  return `
  <div class="mx mt12 row" style="flex-wrap:wrap;gap:6px">${chips}</div>
  <div class="card mx mt12 card-pad">
    ${last ? `<div class="between" style="align-items:flex-end">
      <div class="col" style="gap:2px"><span class="label">1RM estimado · ${esc(sel)}</span>
      <span class="num" style="font-size:40px;line-height:1.1">${num(last.e1, 1)}<span style="font-size:18px;color:var(--muted)"> kg</span></span></div>
      ${delta != null ? `<span class="chip ${Math.abs(delta) < 0.05 ? '' : delta > 0 ? 'done' : 'warn'}" style="font-size:13px">${Math.abs(delta) < 0.05 ? '= 0 kg' : delta > 0 ? `▲ +${num(delta, 1)} kg` : `▼ ${num(delta, 1)} kg`}</span>` : ''}
    </div>
    <div class="mt12">${lineChart(chartPts.map((p) => ({ date: p.date, y: p.e1 })), { label: `1RM estimado de ${sel}` })}</div>
    <div class="row mt8" style="justify-content:flex-end;gap:6px">
      <a class="pill ${range === '90' ? 'on' : ''}" href="${q(sel, `${showAll ? '&all=1' : ''}`)}">3 meses</a>
      <a class="pill ${range === 'all' ? 'on' : ''}" href="${q(sel, `${showAll ? '&all=1' : ''}&r=all`)}">Todo</a></div>
    <div class="tiles mt12">
      <div class="col"><span class="label">Mejor serie</span><span style="font-weight:700">${best ? `${num(best.kg, 2)} × ${best.reps}` : '–'}</span></div>
      <div class="col"><span class="label">Volumen último</span><span style="font-weight:700">${num(entryVolume(last.entry), 0)} kg</span></div>
      <div class="col"><span class="label">Próxima</span><span class="red" style="font-weight:700">${nx ? esc(nx.sg.label) : '–'}</span></div>
    </div>
    <span class="sub mt8" style="display:block">Última: ${esc(entrySummary(last.entry))} (${esc(fmtDayShort(last.date))}) · ${allPts.length} ${allPts.length === 1 ? 'sesión' : 'sesiones'}</span>`
    : `<span class="sub">Ejercicio con tu propio peso: ${esc(entrySummary(t.history[t.history.length - 1]))}. Próxima: ${nx ? esc(nx.sg.label) : '–'}</span>`}
    <div class="between mt12" style="border-top:1px solid var(--surface2);padding-top:12px">
      <span class="label">Escalón de peso</span>
      <div class="row"><button class="icon-btn" data-act="inc" data-v="-1" data-n="${esc(sel)}" aria-label="Menos">–</button>
      <span class="num" style="font-size:18px;min-width:64px;text-align:center">${num(inc, 2)} kg</span>
      <button class="icon-btn" data-act="inc" data-v="1" data-n="${esc(sel)}" aria-label="Más">+</button></div>
    </div>
  </div>
  ${t.stalled ? `<div class="warn-box mx mt12"><b>Sin progreso en 3 sesiones.</b> Prueba una de estas opciones:<ul style="margin:6px 0 0;padding-left:18px">${STALL_TIPS.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
  <div class="mx mt16 col" style="gap:6px"><span class="caps">Estado por ejercicio</span><div class="card list">${statusList}</div></div>`;
}

function running(ctx) {
  const { state, today } = ctx;
  const W = planWeeks(state);
  const bars = [];
  for (let w = 1; w <= W; w++) {
    const monday = addDays(state.plan.start, (w - 1) * 7);
    const ws = weekStats(state, monday);
    bars.push({ label: `S${w}`, plan: ws.kmPlan, done: ws.kmDone, current: monday === mondayOf(today) });
  }
  const runs = [...state.runs].sort((a, b) => b.date.localeCompare(a.date));
  const total = runs.reduce((a, r) => a + r.km, 0);
  const secs = runs.reduce((a, r) => a + r.seconds, 0);
  const pred = predictRaces(state.runs, today);
  const predHtml = pred ? `<div class="card mx mt12 card-pad">
    <span class="label">Marcas estimadas según tus carreras de los últimos 3 meses</span>
    <div class="tiles mt12" style="grid-template-columns:repeat(2,minmax(0,1fr))">
      ${pred.map((p) => `<div class="tile" style="background:var(--surface2)"><span class="label">${p.label}</span>
        <span class="v">${p.sec ? fmtDuration(p.sec) : '–'}</span><span class="sub">${p.sec ? `${fmtPace(p.sec, p.km)} · según ${num(p.from.km, 1)} km del ${fmtDayShort(p.from.date)}` : 'sin datos'}</span></div>`).join('')}
    </div>
    <span class="sub mt8" style="display:block;line-height:1.4">Cada marca sale de tu mejor carrera reciente de esa distancia o más larga (nunca de una más corta), con la fórmula de Riegel. Los rodajes suaves no cuentan como esfuerzo máximo, así que tus marcas reales a tope suelen ser algo mejores. Se afina con el test 10K.</span>
  </div>` : '';
  return `${predHtml}
  <div class="card mx mt12 card-pad">
    <span class="label">Km por semana del plan (gris: planificado)</span>
    <div class="mt12">${barChart(bars)}</div>
    <div class="tiles mt12">
      <div class="col"><span class="label">Total</span><span style="font-weight:700">${num(total, 1)} km</span></div>
      <div class="col"><span class="label">Carreras</span><span style="font-weight:700">${runs.length}</span></div>
      <div class="col"><span class="label">Ritmo medio</span><span style="font-weight:700">${runs.length ? fmtPace(secs, total) : '–'}</span></div>
    </div>
  </div>
  <div class="mx mt16 col" style="gap:6px"><span class="caps">Últimas carreras</span><div class="card list">
    ${runs.length ? runs.slice(0, 20).map((r) => `<a class="between" href="#/hoy?d=${r.date}" style="padding:10px 14px;font-size:14px;color:var(--text)"><span>${esc(fmtDayShort(r.date))}</span>
      <span class="muted">${num(r.km, 2)} km · ${fmtDuration(r.seconds)} · ${fmtPace(r.seconds, r.km)}</span></a>`).join('') : '<span class="empty">Todavía no has registrado carreras.</span>'}
  </div></div>`;
}

export default {
  tab: 'progreso',
  render(ctx) {
    const tab = ctx.params.t === 'run' ? 'run' : 'gym';
    return `
    <div class="pad between"><h1 class="title">Progreso</h1>
      <div class="seg" role="group" aria-label="Tipo"><button class="${tab === 'gym' ? 'on' : ''}" data-act="tab" data-v="gym">Fuerza</button>
      <button class="${tab === 'run' ? 'on' : ''}" data-act="tab" data-v="run">Running</button></div></div>
    ${tab === 'gym' ? strength(ctx) : running(ctx)}`;
  },
  actions: {
    tab(el, ev, ctx) { ctx.go(el.dataset.v === 'run' ? '#/progreso?t=run' : '#/progreso'); },
    inc(el, ev, ctx) {
      const n = el.dataset.n;
      const steps = [0.5, 1, 1.25, 2, 2.5, 5];
      const cur = incrementFor(ctx.state, n);
      let i = steps.indexOf(cur); if (i < 0) i = 4;
      i = Math.min(steps.length - 1, Math.max(0, i + Number(el.dataset.v)));
      ctx.state.increments[liftKey(n)] = steps[i];
      ctx.save(); ctx.render();
    },
  },
};
