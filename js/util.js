// Utilidades: fechas, formato y escape HTML.

export const DOW = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const DOW_SHORT = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];
export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Fechas como texto ISO local 'YYYY-MM-DD' (sin zonas horarias).
export function iso(d) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
export function parseISO(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
export function todayISO() { return iso(new Date()); }
export function addDays(s, n) { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); }
export function diffDays(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 86400000); }
export function weekday(s) { return (parseISO(s).getDay() + 6) % 7; } // 0 = lunes
export function mondayOf(s) { return addDays(s, -weekday(s)); }
export function fmtDayLong(s) { const d = parseISO(s); return `${cap(DOW[weekday(s)])} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`; }
export function fmtDayShort(s) { const d = parseISO(s); return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`; }
export function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

export function num(n, dec = 1) {
  if (n == null || Number.isNaN(n)) return '–';
  const r = Math.round(n * 10 ** dec) / 10 ** dec;
  return String(r).replace('.', ',');
}
export function parseNum(s) {
  if (s == null) return null;
  const v = parseFloat(String(s).trim().replace(',', '.'));
  return Number.isFinite(v) ? v : null;
}
export function fmtKg(kg) { return kg == null ? '–' : `${num(kg, 2)} kg`; }

export function fmtDuration(sec) {
  if (!sec && sec !== 0) return '–';
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
export function parseDuration(str) {
  if (!str) return null;
  const parts = String(str).trim().split(':').map((p) => parseInt(p, 10));
  if (parts.some((p) => Number.isNaN(p))) return null;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return null;
}
export function fmtPace(sec, km) {
  if (!sec || !km) return '–';
  const p = sec / km;
  return `${Math.floor(p / 60)}:${String(Math.round(p % 60)).padStart(2, '0')}/km`;
}

export function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
export function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}
