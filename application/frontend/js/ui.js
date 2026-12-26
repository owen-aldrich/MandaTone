import { TONES } from './data.js';

export const esc = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const svg = (size, box, body) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 ${box} ${box}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const icon = {
  back: svg(20, 24, '<path d="M15 6l-6 6 6 6"/>'),
  close: svg(20, 24, '<path d="M6 6l12 12M18 6L6 18"/>'),
  home: svg(22, 24, '<path d="M2 10 L12 3 L22 10 Z"/><rect x="5" y="11" width="14" height="10" rx="1"/>'),
  mic: svg(22, 24, '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  bars: svg(22, 24, '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  user: svg(22, 24, '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  speaker: svg(18, 24, '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>'),
  play: svg(16, 24, '<path d="M7 5v14l12-7z" fill="currentColor"/>'),
  bigMic: `<svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect x="14" y="4" width="12" height="20" rx="6" fill="currentColor"/><path d="M8 18a12 12 0 0 0 24 0M20 30v6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`,
};

export const toneIcon = (tone, size = 26) =>
  `<svg class="tone-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="${TONES[tone].path}"/></svg>`;

export const header = (han, title, back = '#/') => `
  <header class="head">
    <a class="icon-button" href="${back}" aria-label="Kembali">${icon.back}</a>
    <div>
      <p class="head-han" lang="zh-Hans">${han}</p>
      <h1 class="label">${title}</h1>
    </div>
  </header>`;

const NAV = [
  ['', 'home', '首页', 'Beranda'],
  ['soal', 'mic', '练习', 'Latihan'],
  ['progres', 'bars', '进度', 'Progres'],
  ['profil', 'user', '我的', 'Profil'],
];

export const bottomNav = (active) => `
  <nav class="nav" aria-label="Menu utama">
    ${NAV.map(([route, name, han, label]) => `
      <a href="#/${route}" ${route === active ? 'aria-current="page"' : ''}>
        ${icon[name]}<span><span lang="zh-Hans">${han}</span> ${label}</span>
      </a>`).join('')}
  </nav>`;

export const seal = (han, kind = '') => `<span class="seal ${kind}" lang="zh-Hans" aria-hidden="true">${han}</span>`;

export const sampleBadge = '<p class="sample-badge"><b>Contoh</b> Ini data contoh, bukan hasil dari suara Anda.</p>';

export const notice = (title, body, actions = '') => `
  <section class="notice" role="status">
    ${seal('注')}
    <div><h2>${title}</h2><p>${body}</p>${actions}</div>
  </section>`;

export const loading = (text) => `
  <section class="loading" role="status"><span class="loading-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>${text}</section>`;

/** Lingkar skor 0-100. */
export const scoreRing = (score) => {
  const length = 2 * Math.PI * 44;
  return `
  <div class="ring" role="img" aria-label="Skor ${score} dari 100">
    <svg width="96" height="96" viewBox="0 0 104 104" fill="none" stroke-width="8" aria-hidden="true">
      <circle cx="52" cy="52" r="44" stroke="var(--line)"/>
      <circle cx="52" cy="52" r="44" stroke="var(--ink)" stroke-linecap="round" transform="rotate(-90 52 52)"
        stroke-dasharray="${(length * score) / 100} ${length}" ${score ? '' : 'opacity="0"'}/>
    </svg>
    <span aria-hidden="true"><b>${score}</b>/ 100</span>
  </div>`;
};

/** Pesan singkat di bawah layar, dibacakan pembaca layar. */
let toastTimer;
export function toast(message) {
  const node = document.getElementById('toast');
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 5000);
}
