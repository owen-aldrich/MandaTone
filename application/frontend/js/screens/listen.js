import { playUrl, stopPlayback } from '../audio.js';
import { TONES, listeningClip, listeningDeck } from '../data.js';
import { addListening } from '../store.js';
import { header, icon, seal, toast, toneIcon } from '../ui.js';

const NAMES = { 1: 'Datar', 2: 'Naik', 3: 'Turun-naik', 4: 'Turun' };

const doneSection = (score, total) => `
  <section class="paper framed heard listen-done">
    <p class="label">SELESAI · <span lang="zh-Hans">听完了</span></p>
    <h2 class="intro-title">${score} dari ${total} nada tertebak</h2>
    <p>${score === total ? 'Telinga Anda sudah peka. Coba ucapkan di Mode Soal.' : 'Ulangi beberapa kali. Membedakan nada dengan telinga membantu saat mengucapkannya.'}</p>
  </section>
  <button class="button solid wide" type="button" data-again>Main lagi</button>
  <a class="button wide" href="#/soal">Lanjut ke Mode Soal</a>`;

const questionSection = ({ clip, answer }, number, total) => {
  const right = answer === clip.tone;
  return `
  <p class="label listen-count"><span>PILIH NADA YANG ANDA DENGAR</span><span>${number} / ${total}</span></p>
  <progress max="${total}" value="${number}" aria-label="Soal ${number} dari ${total}"></progress>
  <section class="paper framed listen-card">
    <button class="record small" type="button" data-play aria-label="Putar suara">${icon.speaker}</button>
    <p class="listen-word">${answer ? clip.pinyin[clip.tone - 1] : clip.base}</p>
    <p class="label">${answer ? `NADA ${clip.tone}` : 'KETUK UNTUK MENDENGAR LAGI'}</p>
  </section>
  <div class="choices" role="group" aria-label="Pilihan nada">
    ${[1, 2, 3, 4].map((tone) => {
      const state = !answer ? '' : tone === clip.tone ? 'right' : tone === answer ? 'wrong' : 'muted';
      return `<button class="choice ${state}" type="button" data-tone="${tone}" ${answer ? 'disabled' : ''}>
        ${toneIcon(tone, 36)}<strong>Nada ${tone}</strong><span>${NAMES[tone]}</span>
        ${state === 'right' ? seal('对', 'green') : state === 'wrong' ? seal('错') : ''}</button>`;
    }).join('')}
  </div>
  <div class="stack" role="status">${answer ? `
    <section class="tip">${seal('诀', 'dark')}<div>
      <h2>${right ? 'Benar' : `Belum tepat, ini nada ${clip.tone}`}</h2>
      <p>Nada ${clip.tone} ${TONES[clip.tone].how}</p>
    </div></section>` : ''}</div>
  ${answer ? `
    ${right ? '' : `
    <div class="row pair">
      <button class="button" type="button" data-compare="${answer}">${icon.play}${clip.pinyin[answer - 1]} (pilihan)</button>
      <button class="button" type="button" data-compare="${clip.tone}">${icon.play}${clip.pinyin[clip.tone - 1]} (benar)</button>
    </div>`}
    <button class="button solid wide" type="button" data-next>${number === total ? 'Lihat hasil' : 'Lanjut'}</button>` : ''}`;
};

export function listen() {
  let deck = listeningDeck();
  let index = 0;
  let score = 0;
  let answer = null;
  return {
    title: 'Latihan pendengaran',
    html: `<div class="screen listen">${header('听力', 'LATIHAN PENDENGARAN')}<div class="stack" data-body></div></div>`,
    mount(root) {
      const body = root.querySelector('[data-body]');
      const play = (tone) => playUrl(listeningClip(deck[index], tone)).catch(() => toast('Suara tidak bisa diputar. Ketuk tombol suara sekali lagi.'));
      const paint = (focus) => {
        body.innerHTML = index < deck.length
          ? questionSection({ clip: deck[index], answer }, index + 1, deck.length)
          : doneSection(score, deck.length);
        body.querySelector(focus)?.focus({ preventScroll: true });
      };

      body.addEventListener('click', ({ target }) => {
        const button = target.closest('button');
        if (!button) return;
        if ('play' in button.dataset) play(deck[index].tone);
        else if (button.dataset.compare) play(Number(button.dataset.compare));
        else if (button.dataset.tone) {
          answer = Number(button.dataset.tone);
          if (answer === deck[index].tone) score++;
          addListening(deck[index].tone, answer);
          paint('[data-next]');
        } else if ('next' in button.dataset) {
          stopPlayback();
          answer = null;
          index++;
          paint('[data-play], [data-again]');
          if (index < deck.length) play(deck[index].tone);
        } else if ('again' in button.dataset) {
          deck = listeningDeck();
          [index, score, answer] = [0, 0, null];
          paint('[data-play]');
          play(deck[0].tone);
        }
      });

      paint();
      // Browser menolak suara otomatis bila halaman dibuka langsung; pengguna tinggal mengetuk tombolnya.
      playUrl(listeningClip(deck[0], deck[0].tone)).catch(() => {});
      return stopPlayback;
    },
  };
}
