import { TONES } from '../data.js';
import { getStats, weakestTone } from '../store.js';
import { bottomNav, toneIcon } from '../ui.js';

const CARDS = [
  ['soal', 'soal', '做题', 'zuò tí', 'Mode Soal', 'Baca soal, nada dinilai'],
  ['bebas', 'bebas', '畅说', 'chàng shuō', 'Mode Bebas', 'Bicara apa saja, nada dinilai'],
  ['dengar', 'kalibrasi', '听力', 'tīng lì', 'Pendengaran', 'Dengar, lalu tebak nada'],
  ['progres', 'progres', '进度', 'jìndù', 'Progres', 'Riwayat & skor nada'],
];

export function home() {
  const weak = weakestTone(getStats());
  return {
    title: 'Beranda',
    html: `
    <div class="screen home">
      <section class="hero"><div class="hero-canvas">
        <p class="logo">Tone Tone</p>
        <a class="sign-in" href="#/masuk">SIGN IN</a>
        <div class="hero-card"></div>
        <img class="ginkgo" src="assets/img/ginkgo.webp" alt="" width="636" height="421">
        <div class="pipa" aria-hidden="true"><div><img src="assets/img/pipa.webp" alt=""></div></div>
        <h1 class="hero-title" lang="zh-Hans">声调学习</h1>
        <p class="hero-sub">SHĒNGDIÀO · BELAJAR NADA</p>
        <p class="hero-motto" lang="zh-Hans">字正腔圆</p>
        <p class="hero-seal" lang="zh-Hans">学习</p>
        <p class="hero-brush" lang="zh-Hans" aria-hidden="true">声调</p>
        <div class="hero-slogan">
          <p><span lang="zh-Hans">四声</span> · EMPAT NADA</p>
          <p>Mau Nada yang Pas?<br>Tone Tone Solusinya!</p>
        </div>
      </div></section>

      <nav class="cards" aria-label="Mode belajar">
        ${CARDS.map(([route, image, han, pinyin, name, detail]) => `
          <a class="card" href="#/${route}">
            <img src="assets/img/${image}.webp" alt="" width="66" height="66">
            <span class="card-text">
              <span class="card-han"><b lang="zh-Hans">${han}</b> <span>${pinyin}</span></span>
              <strong>${name}</strong>
              <span>${detail}</span>
            </span>
          </a>`).join('')}
      </nav>

      <section class="tones" aria-labelledby="tones-title">
        <h2 class="label" id="tones-title"><span lang="zh-Hans">四声</span> · LATIH PER NADA</h2>
        <div>
          ${[1, 2, 3, 4].map((tone) => `
            <a href="#/soal?nada=${tone}" aria-label="Latih nada ${tone}${tone === weak ? ', perlu latihan' : ''}">
              <span class="tone-disc">${toneIcon(tone)}${tone === weak ? '<i class="weak"></i>' : ''}</span>
              <b lang="zh-Hans">${TONES[tone].han}</b><span>${TONES[tone].pinyin}</span>
            </a>`).join('')}
        </div>
      </section>
      ${bottomNav('')}
    </div>`,
  };
}
