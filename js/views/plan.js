import { esc, fmtDayShort, diffDays, iso } from '../util.js';
import { I } from '../icons.js';
import { importStravaRuns, weekOf, planWeeks, validatePlan, replacePlan, exportPlanForClaude, importStrongHistory, unmappedStrongNames, allPlanExerciseNames } from '../model.js';
import { parseStrongCSV } from '../strong.js';
import { parseStravaCSV } from '../runs.js';

let showImport = false;
let planText = '';

const PROMPT_HEAD = 'Este es mi plan de entrenamiento actual en el formato de mi app (tracker-plan/1). Devuélvemelo modificado en el mismo formato JSON, completo:\n\n';

function download(name, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: name }).catch(() => {});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  return Promise.resolve();
}

export default {
  render(ctx) {
    const { state, today } = ctx;
    const p = state.plan;
    const W = planWeeks(state);
    const w = Math.min(W, Math.max(0, weekOf(state, today) || 0));
    const unmapped = unmappedStrongNames(state);
    const names = allPlanExerciseNames(state);
    const historyBlock = `    <div class="mx mt16 col" style="gap:8px"><span class="caps">Historial de Strong</span>
      <label class="btn dark" style="cursor:pointer">${I.upload()} Importar CSV de Strong${state.importedCSV ? ' (ya importado)' : ''}<input type="file" accept=".csv,text/csv,text/plain" class="hidden" data-act="csv" data-on="change"></label>
      <span class="sub" style="line-height:1.4">En Strong: Ajustes → Exportar datos. Guarda el archivo y elígelo aquí.</span>
      ${unmapped.length ? `<div class="card"><div class="card-head"><span class="label">${unmapped.length} ejercicios de Strong sin emparejar</span></div><div class="list">
        ${unmapped.slice(0, 30).map((n) => `<div class="col" style="padding:10px 14px;gap:6px"><span style="font-size:13px">${esc(n)}</span>
        <select class="input" data-act="mapName" data-on="change" data-n="${esc(n)}"><option value="">Sin emparejar</option>${names.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}</select></div>`).join('')}
      </div></div>` : ''}
    </div>
`;
    return `
    <div class="pad col" style="gap:8px">
      <a class="link-btn" href="#/hoy">${I.back()} Hoy</a>
      <h1 class="title">Plan y objetivo</h1>
    </div>
    ${state.importedCSV ? '' : historyBlock}
    <div class="card mx mt12 card-pad col" style="gap:10px">
      <span class="label">Plan activo</span>
      <span class="h2" style="font-size:22px">${esc(p.name)}</span>
      <span style="font-size:14px;color:var(--text2)">${esc(fmtDayShort(p.start))} – ${esc(fmtDayShort(p.end))} · ${p.description ? esc(p.description) : `${W} semanas`}</span>
      <div class="col" style="gap:6px"><div class="between label"><span>Semana ${w} de ${W}</span><span>${Math.round((w / W) * 100)} %</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${Math.round((w / W) * 100)}%"></div></div></div>
    </div>
    <div class="card mx mt12 card-pad col" style="gap:10px">
      <span class="label">Objetivo de la cuenta atrás</span>
      <label class="field">Nombre<input class="input" value="${esc(p.goal?.name || '')}" data-act="goalName" data-on="change"></label>
      <label class="field">Fecha<input class="input" type="date" value="${esc(p.goal?.date || '')}" data-act="goalDate" data-on="change"></label>
      ${p.goal?.date ? `<span class="sub">${diffDays(today, p.goal.date) >= 0 ? `Faltan ${diffDays(today, p.goal.date)} días.` : 'Fecha pasada: pon tu próximo objetivo.'}</span>` : ''}
    </div>
    <div class="mx mt12 col" style="gap:8px">
      <button class="btn" data-act="toggleImport">${I.download()} Importar plan nuevo</button>
      ${showImport ? `<div class="card card-pad col" style="gap:8px">
        <label class="field">Pega aquí el plan que te dé Claude (JSON)<textarea class="input" data-act="planText" data-on="input" placeholder='{"format":"tracker-plan/1", ...}'>${esc(planText)}</textarea></label>
        <button class="btn" data-act="doImport">Revisar e importar</button></div>` : ''}
      <button class="btn ghost" data-act="copyPlan">${I.copy()} Copiar plan para Claude</button>
      <p class="sub" style="margin:0;line-height:1.4">Al importar un plan nuevo, el actual se archiva. Tu historial de pesos, gráficos y récords se mantiene: las sugerencias siguen desde tus últimas marcas.</p>
    </div>
    <div class="mx mt16 col" style="gap:6px"><span class="caps">Planes anteriores</span>
      <div class="card list">${state.archivedPlans.length ? state.archivedPlans.map((a) => `<div style="padding:10px 14px;font-size:14px">${esc(a.name)} <span class="muted">· ${esc(fmtDayShort(a.start))} – ${esc(fmtDayShort(a.end))}</span></div>`).join('') : '<span class="empty">Todavía no hay ninguno archivado.</span>'}</div></div>
    ${state.importedCSV ? historyBlock : ''}
    <div class="mx mt16 col" style="gap:8px"><span class="caps">Carreras de Strava</span>
      <label class="btn dark" style="cursor:pointer">${I.upload()} Importar activities.csv de Strava${state.importedStrava ? ' (ya importado)' : ''}<input type="file" accept=".csv,text/csv,text/plain" class="hidden" data-act="strava" data-on="change"></label>
      <span class="sub" style="line-height:1.4">En strava.com: Ajustes → Mi cuenta → Descargar o eliminar tu cuenta → Solicitar archivo. Del .zip que te llega por email, elige activities.csv. Puedes volver a importarlo: no duplica carreras.</span>
    </div>
    <div class="mx mt16 col" style="gap:8px"><span class="caps">Copia de seguridad</span>
      <div class="tiles" style="grid-template-columns:repeat(2,minmax(0,1fr))">
        <button class="btn dark" data-act="backup">${I.download(16)} Exportar copia</button>
        <label class="btn dark" style="cursor:pointer">${I.upload(16)} Restaurar copia<input type="file" accept=".json,application/json" class="hidden" data-act="restore" data-on="change"></label>
      </div>
      <span class="sub" style="line-height:1.4">Tus datos viven solo en este móvil. Exporta una copia de vez en cuando y antes de cambiar de teléfono.</span>
    </div>
    <div class="mx mt16 card card-pad col" style="gap:6px"><span class="label">Instalar en el iPhone</span>
      <span style="font-size:14px;color:var(--text2);line-height:1.45">Ábrela en Safari, pulsa Compartir → Añadir a pantalla de inicio. Se abrirá a pantalla completa y funciona sin internet.</span></div>`;
  },
  actions: {
    goalName(el, ev, ctx) { ctx.state.plan.goal = { ...(ctx.state.plan.goal || {}), name: el.value.trim() }; ctx.save(); },
    goalDate(el, ev, ctx) { ctx.state.plan.goal = { ...(ctx.state.plan.goal || {}), date: el.value }; ctx.save(); ctx.render(); },
    toggleImport(el, ev, ctx) { showImport = !showImport; ctx.render(); },
    planText(el) { planText = el.value; },
    doImport(el, ev, ctx) {
      try {
        const raw = planText.slice(planText.indexOf('{'), planText.lastIndexOf('}') + 1);
        const p = validatePlan(JSON.parse(raw));
        if (!confirm(`¿Sustituir el plan actual por "${p.name}" (${p.days.length} días, desde ${p.start})? El actual se archivará.`)) return;
        replacePlan(ctx.state, p);
        ctx.save(); showImport = false; planText = '';
        ctx.toast('Plan nuevo importado.');
        ctx.render();
      } catch (e) { ctx.toast(`No se pudo importar: ${e.message}`); }
    },
    async copyPlan(el, ev, ctx) {
      const txt = PROMPT_HEAD + exportPlanForClaude(ctx.state);
      try { await navigator.clipboard.writeText(txt); ctx.toast('Plan copiado. Pégalo en un chat con Claude.'); }
      catch (e) { download(`plan-${iso(new Date())}.json`, exportPlanForClaude(ctx.state)); }
    },
    async csv(el, ev, ctx) {
      const f = el.files?.[0]; if (!f) return;
      try {
        const workouts = parseStrongCSV(await f.text());
        const n = importStrongHistory(ctx.state, workouts);
        ctx.save();
        ctx.toast(`${n} entrenos importados.`);
        ctx.render();
      } catch (e) { ctx.toast(e.message); }
    },
    async strava(el, ev, ctx) {
      const f = el.files?.[0]; if (!f) return;
      try {
        const n = importStravaRuns(ctx.state, parseStravaCSV(await f.text()));
        ctx.save(); ctx.toast(`${n} carreras importadas de Strava.`); ctx.render();
      } catch (e) { ctx.toast(e.message); }
    },
    mapName(el, ev, ctx) {
      if (!el.value) return;
      ctx.state.mapping[el.dataset.n] = el.value;
      ctx.save(); ctx.render();
    },
    backup(el, ev, ctx) { download(`entreno-copia-${iso(new Date())}.json`, JSON.stringify(ctx.state)); },
    async restore(el, ev, ctx) {
      const f = el.files?.[0]; if (!f) return;
      try {
        const s = JSON.parse(await f.text());
        if (!s.plan || !Array.isArray(s.logs)) throw new Error('No es una copia de esta app.');
        if (!confirm('¿Restaurar esta copia? Sustituye todos los datos actuales.')) return;
        ctx.state = s; ctx.save(); ctx.toast('Copia restaurada.'); ctx.go('#/hoy');
      } catch (e) { ctx.toast(`No se pudo restaurar: ${e.message}`); }
    },
  },
};
