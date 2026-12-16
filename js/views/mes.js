import { esc, iso, parseISO, addDays, MONTHS, cap, num, fmtDayLong, weekday } from '../util.js';
import { I } from '../icons.js';
import { dayStats, sessionsOf, isDone, runLogsOn, streak } from '../model.js';

function monthStr(d) { return d.slice(0, 7); }
function shift(m, n) { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + n, 1); return iso(d).slice(0, 7); }

export default {
  tab: 'mes',
  render(ctx) {
    const { state, today } = ctx;
    const m = ctx.params.m || monthStr(today);
    const first = `${m}-01`;
    const [y, mo] = m.split('-').map(Number);
    const nDays = new Date(y, mo, 0).getDate();
    const goal = state.plan.goal;
    const cells = [];
    for (let i = 0; i < weekday(first); i++) cells.push('<span></span>');
    let km = 0, req = 0, done = 0;
    const keys = [];
    for (let d = 1; d <= nDays; d++) {
      const date = `${m}-${String(d).padStart(2, '0')}`;
      const st = dayStats(state, date);
      const ss = sessionsOf(state, date);
      runLogsOn(state, date).forEach((r) => { km += r.km || 0; });
      req += st.total; done += st.done;
      const ms = ss.find((s) => s.milestone);
      if (ms) keys.push({ date, text: ms.milestone, done: isDone(state, date, ms.id) });
      let cls = 'rest', tag = '';
      if (date > today) cls = st.total ? 'fut' : 'fut';
      else if (st.total) cls = st.pct === 1 ? 'full' : st.done ? 'part' : 'rest';
      if (ms) tag = ms.milestone.length > 6 ? ms.milestone.slice(0, 5).toUpperCase() : ms.milestone.toUpperCase();
      if (goal && goal.date === date) tag = 'META';
      if (date === today && !tag) tag = 'HOY';
      cells.push(`<a class="c ${cls} ${date === today ? 'today' : ''}" href="#/hoy?d=${date}" aria-label="${esc(fmtDayLong(date))}: ${st.total ? `${st.done} de ${st.total} sesiones` : 'sin sesiones'}">
        <span class="n">${d}</span><span class="t" style="color:${cls === 'full' ? '#0B3D1E' : cls === 'part' ? '#B8F0CE' : 'var(--muted)'}">${esc(tag)}</span></a>`);
    }
    if (goal && monthStr(goal.date) === m && !keys.some((k) => k.date === goal.date)) keys.push({ date: goal.date, text: goal.name, done: false });
    keys.sort((a, b) => a.date.localeCompare(b.date));
    const s = streak(state, today);
    return `
    <div class="pad between">
      <div class="col" style="gap:2px"><h1 class="title">${cap(MONTHS[mo - 1])}</h1><span class="sub">${y}</span></div>
      <div class="row"><a class="icon-btn" href="#/mes?m=${shift(m, -1)}" aria-label="Mes anterior">${I.back(16)}</a>
      <a class="icon-btn" href="#/mes?m=${shift(m, 1)}" aria-label="Mes siguiente">${I.next(16)}</a></div>
    </div>
    <div class="card mx mt16" style="padding:14px 12px">
      <div class="cal" style="margin-bottom:8px">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => `<span class="h">${d}</span>`).join('')}</div>
      <div class="cal">${cells.join('')}</div>
      <div class="row mt12" style="flex-wrap:wrap;gap:12px;font-size:12px;color:var(--text2)">
        <span class="row" style="gap:5px"><span class="sdot" style="background:var(--green);border-radius:3px"></span>Completo</span>
        <span class="row" style="gap:5px"><span class="sdot" style="background:#1E4D30;border-radius:3px"></span>Parcial</span>
        <span class="row" style="gap:5px"><span class="sdot" style="border:1px solid var(--line2);border-radius:3px"></span>Pendiente o descanso</span>
      </div>
    </div>
    <div class="mx mt12 tiles">
      <div class="tile"><span class="label">Racha</span><span class="v">${s} <small>${s === 1 ? 'día' : 'días'}</small></span></div>
      <div class="tile"><span class="label">Km del mes</span><span class="v">${num(km, 0)}</span></div>
      <div class="tile"><span class="label">Sesiones</span><span class="v">${done}<small>/${req}</small></span></div>
    </div>
    ${keys.length ? `<div class="mx mt16 col" style="gap:6px"><span class="caps">Fechas clave</span><div class="card list">
      ${keys.map((k) => `<a class="between" href="#/hoy?d=${k.date}" style="padding:10px 14px;font-size:14px;color:var(--text)"><span>${esc(fmtDayLong(k.date))} · ${esc(k.text)}</span>
      <span class="${k.done ? 'green' : 'muted'}" style="font-size:13px">${k.done ? 'hecho' : k.date < today ? 'sin marcar' : 'pendiente'}</span></a>`).join('')}</div></div>` : ''}`;
  },
};
