import { esc, addDays, mondayOf, fmtDayShort, num, parseISO, DOW_SHORT } from '../util.js';
import { I } from '../icons.js';
import { sessionsOf, isDone, weekStats, weekOf, weekInfo, weekStrengthStatus, runLogsOn } from '../model.js';

function label(s) { return s.type === 'gym' ? s.name : s.title; }

export default {
  tab: 'semana',
  render(ctx) {
    const { state, today } = ctx;
    const monday = ctx.params.w || mondayOf(today);
    const sunday = addDays(monday, 6);
    const w = weekOf(state, monday);
    const info = w ? weekInfo(state, w) : null;
    const ws = weekStats(state, monday);
    const sc = weekStrengthStatus(state, monday);
    const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((d, i) => {
      const ss = sessionsOf(state, d);
      const chips = ss.map((s) => {
        const done = isDone(state, d, s.id);
        const past = d < today;
        const cls = done ? 'done' : (past && !s.optional ? 'warn' : '');
        return `<span class="chip ${cls}">${done ? '✓' : past && !s.optional ? '✕' : '○'} ${esc(label(s))}${s.optional ? ' (opc.)' : ''}</span>`;
      });
      const extra = runLogsOn(state, d).filter(() => !ss.some((s) => s.type === 'run')).map((r) => `<span class="chip done">✓ ${num(r.km, 1)} km extra</span>`);
      const all = [...chips, ...extra];
      return `<a class="row" href="#/hoy?d=${d}" style="gap:12px;padding:10px 14px;color:var(--text)">
        <span class="col" style="width:38px;align-items:center;gap:0"><span class="label" style="font-size:11px">${DOW_SHORT[i]}</span>
        <span class="num" style="font-size:18px;color:${d === today ? 'var(--red-text)' : 'var(--text)'}">${parseISO(d).getDate()}</span></span>
        <span class="row grow" style="flex-wrap:wrap;gap:6px">${all.length ? all.join('') : '<span class="chip off">Descanso</span>'}</span></a>`;
    }).join('');
    return `
    <div class="pad col" style="gap:2px">
      <div class="between"><h1 class="title">${w ? `Semana ${w}` : 'Semana'}</h1>
        <div class="row"><a class="icon-btn" href="#/semana?w=${addDays(monday, -7)}" aria-label="Semana anterior">${I.back(16)}</a>
        <a class="icon-btn" href="#/semana?w=${addDays(monday, 7)}" aria-label="Semana siguiente">${I.next(16)}</a></div></div>
      <span class="sub">${fmtDayShort(monday)} – ${fmtDayShort(sunday)}${info?.phase ? ` · ${esc(info.phase)}` : ''}</span>
    </div>
    <div class="mx mt16 tiles">
      <div class="tile"><span class="label">Gimnasio</span><span class="v">${ws.gymDone}<small>/${ws.gymReq}</small></span></div>
      <div class="tile"><span class="label">Running</span><span class="v">${num(ws.kmDone, 0)}<small>/${num(ws.kmPlan, 0)} km</small></span></div>
      <div class="tile hot"><span class="label">Cumplido</span><span class="v">${ws.pct == null ? '–' : `${Math.round(ws.pct * 100)}%`}</span></div>
    </div>
    <div class="card mx mt12 list">${days}</div>
    ${sc.up + sc.eq + sc.down ? `<div class="mx mt16 col" style="gap:8px"><span class="caps">Fuerza esta semana</span>
      <div class="row">
        <span class="card row grow" style="padding:10px 12px;border-radius:12px"><span class="sdot" style="background:var(--green)"></span><span style="font-size:13px;font-weight:600">${sc.up} suben</span></span>
        <span class="card row grow" style="padding:10px 12px;border-radius:12px"><span class="sdot" style="background:var(--muted)"></span><span style="font-size:13px;font-weight:600">${sc.eq} igual</span></span>
        <span class="card row grow" style="padding:10px 12px;border-radius:12px"><span class="sdot" style="background:var(--amber)"></span><span style="font-size:13px;font-weight:600">${sc.down} bajan</span></span>
      </div></div>` : ''}
    ${info?.note ? `<div class="card mx mt12 card-pad"><span class="label">Nota de la semana</span><p style="margin:6px 0 0;font-size:14px;color:var(--text2);line-height:1.45">${esc(info.note)}</p></div>` : ''}`;
  },
};
