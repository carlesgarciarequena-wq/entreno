import { esc, num, parseNum, parseDuration, fmtDuration, fmtPace, fmtDayLong } from '../util.js';
import { I } from '../icons.js';
import { saveRun, runLogsOn, sessionsOf, isDone, setDone } from '../model.js';
import { ocrImage, parseRunText } from '../runs.js';

let form = null;   // { date, km, time, status }

function init(ctx) {
  const date = ctx.params.d || ctx.today;
  if (!form || form.date !== date) form = { date, km: '', time: '', status: '' };
}

export default {
  render(ctx) {
    init(ctx);
    const km = parseNum(form.km), sec = parseDuration(form.time);
    const planned = sessionsOf(ctx.state, form.date).filter((s) => s.type === 'run');
    const logs = runLogsOn(ctx.state, form.date);
    return `
    <div class="pad col" style="gap:8px">
      <a class="link-btn" href="#/hoy?d=${form.date}">${I.back()} Volver</a>
      <h1 class="title">Registrar carrera</h1>
      <span class="sub">${esc(fmtDayLong(form.date))}${planned.length ? ` · Plan: ${planned.map((s) => esc(s.title)).join(', ')}` : ''}</span>
    </div>
    <div class="mx mt12 col" style="gap:12px">
      <label class="btn ghost" style="cursor:pointer">${I.image()} Leer captura de Strava o Garmin
        <input type="file" accept="image/*" class="hidden" data-act="shot" data-on="change"></label>
      ${form.status ? `<span class="sub" role="status">${esc(form.status)}</span>` : ''}
      <div class="card card-pad col" style="gap:12px">
        <label class="field">Fecha<input type="date" class="input" value="${form.date}" data-act="date" data-on="change"></label>
        <div class="tiles" style="grid-template-columns:repeat(2,minmax(0,1fr))">
          <label class="field">Distancia (km)<input class="input" inputmode="decimal" placeholder="10,0" value="${esc(form.km)}" data-act="km" data-on="input"></label>
          <label class="field">Tiempo (h:mm:ss)<input class="input" inputmode="numeric" placeholder="52:30" value="${esc(form.time)}" data-act="time" data-on="input"></label>
        </div>
        <div class="between"><span class="label">Ritmo medio</span><span class="num" style="font-size:20px" id="pace">${km && sec ? fmtPace(sec, km) : '–'}</span></div>
      </div>
      ${logs.length ? `<div class="card"><div class="card-head"><span class="label">Ya registrado este día</span></div><div class="list">
        ${logs.map((r) => `<div class="between" style="padding:10px 16px"><span>${num(r.km, 2)} km · ${fmtDuration(r.seconds)} · ${fmtPace(r.seconds, r.km)}</span>
        <button class="icon-btn" data-act="del" data-id="${esc(r.id)}" aria-label="Borrar carrera">${I.x()}</button></div>`).join('')}</div></div>` : ''}
    </div>
    <div class="footer-bar"><div class="inner"><button class="btn" data-act="save">Guardar carrera</button></div></div>`;
  },
  actions: {
    date(el, ev, ctx) { form.date = el.value; ctx.go(`#/carrera?d=${el.value}`); },
    km(el) { form.km = el.value; updatePace(); },
    time(el) { form.time = el.value; updatePace(); },
    async shot(el, ev, ctx) {
      const f = el.files?.[0];
      if (!f) return;
      form.status = 'Leyendo la captura…'; ctx.render();
      try {
        const text = await ocrImage(f, (p) => { const s = document.querySelector('[role="status"]'); if (s) s.textContent = `Leyendo la captura… ${Math.round(p * 100)} %`; });
        const r = parseRunText(text);
        if (r.km) form.km = num(r.km, 2);
        if (r.seconds) form.time = fmtDuration(r.seconds);
        form.status = r.km || r.seconds ? 'Revisa los datos leídos y corrige lo que haga falta.' : 'No he encontrado distancia ni tiempo en la captura: escríbelos a mano.';
      } catch (e) { form.status = e.message; }
      ctx.render();
    },
    del(el, ev, ctx) {
      ctx.state.runs = ctx.state.runs.filter((r) => r.id !== el.dataset.id);
      if (!runLogsOn(ctx.state, form.date).length) sessionsOf(ctx.state, form.date).filter((s) => s.type === 'run').forEach((s) => setDone(ctx.state, form.date, s.id, false));
      ctx.save(); ctx.render();
    },
    save(el, ev, ctx) {
      const km = parseNum(form.km), seconds = parseDuration(form.time);
      if (!km || km <= 0) { ctx.toast('Escribe la distancia en km.'); return; }
      if (!seconds) { ctx.toast('Escribe el tiempo, por ejemplo 52:30 o 1:05:10.'); return; }
      saveRun(ctx.state, { date: form.date, km, seconds });
      ctx.save();
      const d = form.date; form = null;
      ctx.toast('Carrera guardada.');
      ctx.go(`#/hoy?d=${d}`);
    },
  },
};

function updatePace() {
  const el = document.getElementById('pace');
  const km = parseNum(form.km), sec = parseDuration(form.time);
  if (el) el.textContent = km && sec ? fmtPace(sec, km) : '–';
}
