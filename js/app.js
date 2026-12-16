// Arranque, rutas y utilidades de interfaz.
import { loadState, saveState, emptyState, requestPersistence } from './store.js';
import { todayISO, esc } from './util.js';
import { publishedIsNewer } from './model.js';
import { I } from './icons.js';
import hoy from './views/hoy.js';
import importar from './views/importar.js';
import carrera from './views/carrera.js';
import editar from './views/editar.js';
import semana from './views/semana.js';
import mes from './views/mes.js';
import progreso from './views/progreso.js';
import plan from './views/plan.js';

const VIEWS = { hoy, importar, carrera, editar, semana, mes, progreso, plan };
const TABS = [['hoy', 'Hoy'], ['semana', 'Semana'], ['mes', 'Mes'], ['progreso', 'Progreso']];
const root = document.getElementById('app');
let state = null;
let current = null;

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '') || 'hoy';
  const [name, q] = h.split('?');
  const params = Object.fromEntries(new URLSearchParams(q || ''));
  return { name: VIEWS[name] ? name : 'hoy', params };
}

const ctx = {
  get state() { return state; },
  set state(v) { state = v; },
  today: todayISO(),
  save() { saveState(state); },
  go(hash) { if (location.hash === hash) render(); else location.hash = hash; },
  render() { render(); },
  toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  },
};

function render() {
  ctx.today = todayISO();
  const { name, params } = parseHash();
  const view = VIEWS[name];
  const changed = !current || current.name !== name;
  current = { name, params, view };
  ctx.params = params;
  const body = view.render(ctx);
  const tabName = view.tab || null;
  const nav = tabName ? `<nav class="nav" aria-label="Secciones">${TABS.map(([k, l]) =>
    `<a href="#/${k}" class="${k === tabName ? 'on' : ''}" ${k === tabName ? 'aria-current="page"' : ''}>${I[k]()}${l}</a>`).join('')}</nav>` : '';
  root.innerHTML = `<main class="app ${tabName ? '' : 'no-nav'}">${body}</main>${nav}`;
  if (view.mount) view.mount(ctx, root);
  if (changed) window.scrollTo(0, 0);
}

// Delegación de eventos: data-act="nombre" llama a view.actions[nombre](el, ev, ctx)
function dispatch(ev) {
  const el = ev.target.closest('[data-act]');
  if (!el || !current) return;
  const acts = (el.dataset.on || 'click').split(' ');
  if (!acts.includes(ev.type)) return;
  const fn = current.view.actions?.[el.dataset.act];
  if (fn) { if (ev.type === 'click' && el.tagName === 'A' && !el.getAttribute('href')) ev.preventDefault(); fn(el, ev, ctx); }
}
['click', 'change', 'input'].forEach((t) => root.addEventListener(t, dispatch));

async function boot() {
  try {
    state = await loadState();
    if (!state) {
      const res = await fetch('data/plan.json', { cache: 'no-cache' });
      state = emptyState(await res.json());
      saveState(state);
    }
  } catch (e) {
    root.innerHTML = `<main class="app pad"><h1 class="title">Error al arrancar</h1><p class="sub">${esc(e.message)}</p></main>`;
    return;
  }
  requestPersistence();
  checkPublishedPlan();
  window.addEventListener('hashchange', render);
  render();
  // Si cambia el día con la app abierta, refresca al volver
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx.today !== todayISO()) render(); });
}

// Comprueba si hay una versión nueva del plan publicada (cuando hay internet).
async function checkPublishedPlan() {
  try {
    const res = await fetch(`data/plan.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const pub = await res.json();
    if (publishedIsNewer(state, pub)) { ctx.pendingPlan = pub; render(); }
  } catch (e) { /* sin conexión */ }
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
