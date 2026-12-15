// Gráficos SVG sencillos (sin librerías).
import { esc, num, fmtDayShort } from './util.js';

export function lineChart(points, { height = 150, unit = 'kg', label = 'Evolución' } = {}) {
  const W = 340, H = height, padL = 34, padR = 12, padT = 12, padB = 22;
  if (!points.length) return '';
  const ys = points.map((p) => p.y);
  let min = Math.min(...ys), max = Math.max(...ys);
  if (max - min < 2) { min -= 1; max += 1; }
  const span = max - min; min -= span * 0.1; max += span * 0.1;
  const x = (i) => padL + (points.length === 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (points.length - 1));
  const y = (v) => padT + (1 - (v - min) / (max - min)) * (H - padT - padB);
  const grid = [0, 0.5, 1].map((t) => {
    const v = min + (max - min) * (1 - t), yy = padT + t * (H - padT - padB);
    return `<line x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}" stroke="#1F2229"/><text x="${padL - 6}" y="${yy + 4}" fill="#9AA0AA" font-size="10" text-anchor="end">${num(v, 0)}</text>`;
  }).join('');
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ');
  const dots = points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.y)}" r="${i === points.length - 1 ? 5 : 3}" fill="${i === points.length - 1 ? '#FF5A6A' : '#C8102E'}"/>`).join('');
  const first = points[0], last = points[points.length - 1];
  const xl = `<text x="${padL}" y="${H - 4}" fill="#9AA0AA" font-size="10">${esc(fmtDayShort(first.date))}</text>` +
    (points.length > 1 ? `<text x="${W - padR}" y="${H - 4}" fill="#9AA0AA" font-size="10" text-anchor="end">${esc(fmtDayShort(last.date))}</text>` : '');
  return `<svg class="chart" role="img" aria-label="${esc(label)}: último ${num(last.y, 1)} ${unit}" viewBox="0 0 ${W} ${H}">${grid}<path d="${path}" fill="none" stroke="#C8102E" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${dots}${xl}</svg>`;
}

export function barChart(bars, { height = 150, label = 'Km por semana' } = {}) {
  const W = 340, H = height, padT = 14, padB = 22, gap = 6;
  if (!bars.length) return '';
  const max = Math.max(1, ...bars.map((b) => Math.max(b.plan || 0, b.done || 0)));
  const bw = (W - gap * (bars.length - 1)) / bars.length;
  const sy = (v) => (v / max) * (H - padT - padB);
  const g = bars.map((b, i) => {
    const x0 = i * (bw + gap);
    const ph = sy(b.plan || 0), dh = sy(b.done || 0);
    return `<rect x="${x0}" y="${H - padB - ph}" width="${bw}" height="${ph}" rx="4" fill="#1F2229"/>` +
      `<rect x="${x0 + bw * 0.2}" y="${H - padB - dh}" width="${bw * 0.6}" height="${dh}" rx="3" fill="${b.current ? '#FF5A6A' : '#C8102E'}"/>` +
      `<text x="${x0 + bw / 2}" y="${H - 6}" fill="#9AA0AA" font-size="10" text-anchor="middle">${esc(b.label)}</text>` +
      (b.done ? `<text x="${x0 + bw / 2}" y="${H - padB - Math.max(dh, ph) - 3}" fill="#C7CBD2" font-size="9" text-anchor="middle">${num(b.done, 0)}</text>` : '');
  }).join('');
  return `<svg class="chart" role="img" aria-label="${esc(label)}" viewBox="0 0 ${W} ${H}">${g}</svg>`;
}
