import { confusionTable } from '../charts.js';
import { SAMPLE_STATS, TONES } from '../data.js';
import { getListening, getStats, topConfusion } from '../store.js';
import { bottomNav, esc, sampleBadge, seal, toneIcon } from '../ui.js';

const toneRow = (tone, score) => `
  <li>
    <span class="tone-disc small">${toneIcon(tone, 22)}</span>
    <div>
      <p><span><b lang="zh-Hans">${TONES[tone].han}</b> · ${TONES[tone].mark}</span><b class="${score !== null && score < 75 ? 'low' : ''}">${score === null ? 'Belum dilatih' : `${score}%`}</b></p>
      <div class="meter ${score !== null && score < 75 ? 'low' : ''}"><i style="width:${score ?? 0}%"></i></div>
    </div>
  </li>`;

const filled = (stats) => {
  const confusion = topConfusion(stats);
  return `
  <ul class="stats">
    <li><b>${stats.accuracy}%</b><span>AKURASI NADA</span></li>
    <li><b>${stats.total}</b><span>SUKU KATA</span></li>
    <li><b>${stats.streak}</b><span>HARI BERTURUT</span></li>
  </ul>
  <section class="paper">
    <h2>Akurasi per nada <span lang="zh-Hans">四声</span></h2>
    <ul class="tone-rows">${[1, 2, 3, 4].map((tone) => toneRow(tone, stats.matrix[tone - 1][tone - 1])).join('')}</ul>
  </section>
  <section class="paper">
    <h2>Nada yang sering tertukar</h2>
    ${confusionTable(stats.matrix)}
    ${confusion ? `
      <div class="tip">${seal('注')}<p>Nada ${confusion.expected} Anda <b>${confusion.value}%</b> terdengar sebagai nada ${confusion.heard}.
        <a class="link inline" href="#/soal?nada=${confusion.expected}">Latih nada ${confusion.expected}</a></p></div>` : ''}
  </section>
  <section class="paper history" aria-label="Riwayat latihan">
    <ul>${stats.history.map((h) => `
      <li><b lang="zh-Hans">${esc(h.text)}</b><div><strong>${esc(h.pinyin)}</strong><span>${esc(h.when)} · ${esc(h.mode)}</span></div>
        <b class="${(h.right ?? h.score === 100) ? 'good' : 'low'}"><span class="sr">Skor </span>${h.score}</b></li>`).join('')}
    </ul>
  </section>`;
};

const heardSection = ({ accuracy, total }) => `
  <section class="paper">
    <h2>Pendengaran <span lang="zh-Hans">听力</span></h2>
    <p>${accuracy}% tertebak benar dari ${total} suara.</p>
    <a class="link" href="#/dengar">Latih pendengaran</a>
  </section>`;

const empty = `
  <section class="paper empty-state">
    <img src="assets/img/progres.webp" alt="" width="132" height="132">
    <h2>Belum ada latihan yang dinilai</h2>
    <p>Setelah satu soal dinilai, akurasi tiap nada dan riwayatmu muncul di sini.</p>
    <a class="button solid" href="#/soal">Mulai Mode Soal</a>
    <a class="link" href="#/progres?contoh">Lihat contoh tampilan</a>
  </section>`;

export function progress(params) {
  const sample = params.has('contoh');
  const stats = sample ? SAMPLE_STATS : getStats();
  const listening = sample ? null : getListening();
  return {
    title: 'Progres belajar',
    html: `
    <div class="screen progress">
      <header class="progress-head">
        <div><p class="head-han" lang="zh-Hans">进度</p><h1 class="label">PROGRES BELAJAR</h1></div>
        <p class="motto" lang="zh-Hans" title="qín néng bǔ zhuō: rajin menutupi kekurangan">勤能补拙</p>
      </header>
      ${sample ? sampleBadge : ''}
      <div class="stack">${stats ? filled(stats) : empty}${listening ? heardSection(listening) : ''}</div>
      ${bottomNav('progres')}
    </div>`,
  };
}
