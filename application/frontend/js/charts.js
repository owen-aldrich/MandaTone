import { esc } from './ui.js';

const LEFT = 48;
const WIDTH = 286;
const TOP = 18;
const HEIGHT = 128;
const SPAN = 8; // semitone di atas dan di bawah nilai tengah

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/** Path SVG; garis diputus bila ada jeda, lompatan mendadak, atau pindah suku kata. */
function linePath(points, toX, toY) {
  let previous = null;
  return points.map((p) => {
    const jump = !previous || p.x - previous.x > 0.12 || Math.abs(p.st - previous.st) > 6 || p.part !== previous.part;
    previous = p;
    return `${jump ? 'M' : 'L'}${toX(p.x).toFixed(1)} ${toY(p.st).toFixed(1)}`;
  }).join('');
}

/** Bagian perkiraan (guess) saja, disambung ke titik terukur di kedua sisinya. */
function guessPath(points, toX, toY) {
  const at = (p) => `${toX(p.x).toFixed(1)} ${toY(p.st).toFixed(1)}`;
  return points.map((p, i) => {
    const before = points[i - 1];
    if (!before || before.part !== p.part || !(p.guess || before.guess)) return '';
    return `M${at(before)}L${at(p)}`;
  }).join('');
}

/**
 * Grafik perbandingan nada.
 * parts: [{ label, wrong }]; reference/user: kontur { points }, boleh null.
 */
export function contourChart({ parts, reference, user, description }) {
  const toX = (x) => LEFT + 10 + x * (WIDTH - 20);
  // Suara dengan rentang lebar memperbesar skala, supaya garisnya tidak terpotong.
  const span = Math.max(SPAN, ...[reference, user].flatMap((c) => c?.points.map((p) => Math.abs(p.st)) ?? []));
  const toY = (st) => TOP + HEIGHT / 2 - (st / span) * (HEIGHT / 2);
  const width = WIDTH / parts.length;
  return `
  <svg class="contour" viewBox="0 0 334 172" fill="none" role="img" aria-label="${esc(description)}">
    ${parts.map((part, i) => (part.wrong
      ? `<rect x="${LEFT + i * width}" y="10" width="${width}" height="140" rx="10" fill="var(--wrong-soft)"/>` : '')).join('')}
    ${[0, 0.5, 1].map((q) => `<path d="M${LEFT} ${TOP + q * HEIGHT}H${LEFT + WIDTH}" stroke="var(--ground)"/>`).join('')}
    <g class="axis"><text x="0" y="22">Tinggi</text><text x="0" y="150">Rendah</text></g>
    ${reference ? `<path d="${linePath(reference.points, toX, toY)}" stroke="var(--ink-2)" stroke-width="2.4" stroke-dasharray="5 5" stroke-linecap="round"/>` : ''}
    ${user?.points.some((p) => p.guess) ? `<path d="${guessPath(user.points, toX, toY)}" stroke="var(--seal)" stroke-opacity=".4" stroke-width="2"/>` : ''}
    ${user ? `<path d="${linePath(user.points.filter((p) => !p.guess), toX, toY)}" stroke="var(--seal)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
    ${parts.map((part, i) => `<text class="part" x="${LEFT + (i + 0.5) * width}" y="168" text-anchor="middle">${esc(part.label)}</text>`).join('')}
  </svg>`;
}

/** Panel tinggi nada langsung di layar rekam. */
export class LiveChart {
  constructor(root, { range, pattern, seconds }) {
    this.line = root.querySelector('.live-line');
    this.dot = root.querySelector('.live-dot');
    this.low = Math.log2(range[0]);
    this.high = Math.log2(range[1]);
    this.seconds = seconds;
    this.points = [];
    this.start = null;
    if (pattern) {
      root.querySelector('.live-target').setAttribute(
        'd', linePath(pattern.points, (x) => 10 + x * 310, (st) => 75 - (clamp(st, -SPAN, SPAN) / SPAN) * 48));
    }
  }

  push(hz, elapsed) {
    if (!hz) return;
    this.start ??= elapsed;
    const x = (elapsed - this.start) / 1000 / this.seconds;
    const level = clamp((Math.log2(hz) - this.low) / (this.high - this.low), 0, 1);
    this.points.push({ x, y: 123 - level * 96 });
    // Ucapan yang lebih panjang dari perkiraan dipadatkan supaya tetap muat.
    const scale = 310 / Math.max(1, x);
    let previous = null;
    this.line.setAttribute('d', this.points.map((p) => {
      const jump = !previous || (p.x - previous.x) * this.seconds > 0.12;
      previous = p;
      return `${jump ? 'M' : 'L'}${(10 + p.x * scale).toFixed(1)} ${p.y.toFixed(1)}`;
    }).join(''));
    this.dot.setAttribute('cx', 10 + x * scale);
    this.dot.setAttribute('cy', this.points.at(-1).y);
    this.dot.removeAttribute('hidden');
  }
}

/** Tabel nada yang tertukar, dalam persen. */
export function confusionTable(matrix) {
  const han = ['一', '二', '三', '四'];
  const cell = (value, i, j) => {
    if (value === null) return '<td class="empty"><span class="sr">belum ada</span><span aria-hidden="true">–</span></td>';
    if (i === j) return `<td class="diag ${value >= 50 ? 'strong' : ''}" style="--fill:${value >= 50 ? 32 + value * 0.68 : 8 + value * 0.4}%">${value}%</td>`;
    return `<td class="${value >= 20 ? 'often' : ''}">${value}%</td>`;
  };
  return `
  <table class="matrix">
    <caption>Baris: nada target · Kolom: nada yang terdengar</caption>
    <thead><tr><td></td>${han.map((h, i) => `<th scope="col" lang="zh-Hans" aria-label="Terdengar nada ${i + 1}">${h}</th>`).join('')}</tr></thead>
    <tbody>${matrix.map((row, i) => `
      <tr><th scope="row" lang="zh-Hans" aria-label="Target nada ${i + 1}">${han[i]}声</th>${row.map((v, j) => cell(v, i, j)).join('')}</tr>`).join('')}
    </tbody>
  </table>`;
}
