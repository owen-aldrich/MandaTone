import { playUrl, speak, stopPlayback } from '../audio.js';
import { HAN_NUMBERS, TONES, buildDeck } from '../data.js';
import { session } from '../session.js';
import { icon, seal, toast, toneIcon } from '../ui.js';

export const playExample = (item, rate) =>
  item.audio ? playUrl(item.audio, rate) : speak(item.syllables.map((s) => s.h).join(''), rate);

export function nextQuestion() {
  session.index = (session.index + 1) % session.deck.length;
}

export function quiz(params) {
  const tone = Number(params.get('nada')) || null;
  const key = tone && TONES[tone] ? tone : 'campuran';
  if (session.deckKey !== key) Object.assign(session, { deckKey: key, deck: buildDeck(TONES[tone] ? tone : null), index: 0 });
  const item = session.deck[session.index];
  const [first] = item.syllables;
  const isPair = item.syllables.length > 1;
  const number = session.index + 1;
  const total = session.deck.length;
  const [lead, body, end] = item.note ?? [`Nada ${first.tone}:`, TONES[first.tone].how, ''];

  return {
    title: `Mode Soal, soal ${number} dari ${total}`,
    html: `
    <div class="screen quiz">
      <header class="head quiz-head">
        <a class="icon-button" href="#/" aria-label="Kembali ke beranda">${icon.back}</a>
        <div>
          <p class="label"><span><b lang="zh-Hans">做题</b> · MODE SOAL</span><span>${number} / ${total}</span></p>
          <progress max="${total}" value="${number}" aria-label="Soal ${number} dari ${total}"></progress>
        </div>
      </header>
      <p class="chip">${isPair ? `PASANGAN NADA · ${item.syllables.map((s) => s.tone).join(' + ')}` : `NADA ${first.tone} · 1 SUKU KATA`}</p>
      <section class="paper framed question">
        <p class="question-number" lang="zh-Hans" aria-hidden="true">第${HAN_NUMBERS[number]}题</p>
        <h1 class="hanzi">
          ${item.syllables.map((s) => `
            <span><b lang="zh-Hans">${s.h}</b><span>${s.p}</span>${toneIcon(s.tone, 32)}<span class="sr">nada ${s.tone}</span></span>`).join('')}
        </h1>
        <p class="meaning">“${item.meaning}”</p>
        <div class="tip">${seal('注')}<p><b>${lead}</b> ${body} <b>${end}</b></p></div>
        <div class="row">
          <button class="button grow" type="button" data-listen>${icon.speaker} Dengar contoh</button>
          <button class="button" type="button" data-slow aria-pressed="${session.slow}" aria-label="Putar setengah kecepatan">0,5×</button>
        </div>
      </section>
      <div class="record-area">
        <a class="record" href="#/rekam" aria-label="Mulai rekam">${icon.bigMic}</a>
        <p class="record-han" lang="zh-Hans">请开口</p>
        <p class="label">KETUK LALU UCAPKAN</p>
        <button class="link" type="button" data-skip>Lewati soal ini</button>
      </div>
    </div>`,
    mount(root, { render }) {
      Object.assign(session, { mode: 'soal', item });
      root.querySelector('[data-listen]').addEventListener('click', () =>
        playExample(item, session.slow ? 0.5 : 1).catch((error) => toast(error.message)));
      root.querySelector('[data-slow]').addEventListener('click', ({ currentTarget }) => {
        session.slow = !session.slow;
        currentTarget.setAttribute('aria-pressed', session.slow);
      });
      root.querySelector('[data-skip]').addEventListener('click', () => {
        nextQuestion();
        render();
      });
      return stopPlayback;
    },
  };
}
