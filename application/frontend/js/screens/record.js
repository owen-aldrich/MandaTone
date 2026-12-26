import { MIC_ERRORS, Recorder, stopPlayback } from '../audio.js';
import { LiveChart } from '../charts.js';
import { patternContour } from '../pitch.js';
import { practiceLink, session, setRecording } from '../session.js';
import { getRange } from '../store.js';
import { icon } from '../ui.js';

const BARS = 28;
const MODES = {
  soal: () => ({
    back: practiceLink(), next: '#/hasil',
    han: session.item.syllables.map((s) => s.h).join(''),
    pinyin: session.item.syllables.map((s) => s.spokenPinyin).join(' '),
    parts: session.item.syllables.map((s) => s.spokenPinyin),
    tones: session.item.syllables.map((s) => s.spoken),
    seconds: 0.55 * session.item.syllables.length,
  }),
  bebas: () => ({ back: '#/bebas', next: '#/bebas', han: '畅说', pinyin: 'Ucapkan kalimat apa saja', parts: [], seconds: 3 }),
  kalibrasi: () => ({
    back: '#/kalibrasi', next: '#/kalibrasi', han: '妈麻马骂', pinyin: 'mā má mǎ mà',
    parts: ['mā', 'má', 'mǎ', 'mà'], tones: [1, 2, 3, 4], seconds: 3,
  }),
};

export function record(params, { go }) {
  if (session.mode === 'soal' && !session.item) return { redirect: '#/soal' };
  const mode = MODES[session.mode]();
  const [low, high] = getRange();
  return {
    title: 'Merekam',
    dark: true,
    html: `
    <div class="screen recording">
      <svg class="mountains" viewBox="0 0 402 190" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 190 L0 112 L52 74 L92 104 L154 44 L216 112 L258 90 L308 122 L360 64 L402 94 L402 190 Z" fill="#35302A"/>
        <path d="M0 190 L0 150 L72 112 L124 142 L196 104 L268 152 L330 120 L402 142 L402 190 Z" fill="#3F3931"/>
      </svg>
      <header class="recording-head">
        <a class="icon-button" href="${mode.back}" aria-label="Batalkan rekaman">${icon.close}</a>
        <p><i class="rec-dot"></i><span data-status role="status">MENYIAPKAN</span> · <span data-time>00:00</span></p>
      </header>
      <h1 class="recording-word"><b lang="zh-Hans">${mode.han}</b><span>${mode.pinyin}</span></h1>
      <section class="live" aria-label="Tinggi nada langsung">
        <p class="label"><span>TINGGI NADA · LANGSUNG</span><span>${low}–${high} Hz</span></p>
        <svg viewBox="0 0 330 150" fill="none" aria-hidden="true">
          <path d="M0 30H330M0 75H330M0 120H330" stroke="#4A4237" stroke-dasharray="2 6"/>
          <path class="live-target" stroke="#8C7F68" stroke-width="2" stroke-dasharray="5 6" stroke-linecap="round"/>
          <path class="live-line" stroke="#E3BF73" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
          <circle class="live-dot" r="7" fill="#E3BF73" hidden/>
        </svg>
        <p class="live-parts">${mode.parts.map((p) => `<span>${p}</span>`).join('')}</p>
      </section>
      <div class="wave" aria-hidden="true">${'<i></i>'.repeat(BARS)}</div>
      <div class="mic-error" role="alert" hidden>
        <p></p>
        <button class="button light" type="button" data-retry>Coba lagi</button>
      </div>
      <div class="record-area">
        <button class="record stop" type="button" aria-label="Selesai merekam" disabled><i></i></button>
        <p class="record-han" lang="zh-Hans">听着呢</p>
        <p class="label">KETUK UNTUK SELESAI<br>BERHENTI OTOMATIS SAAT DIAM</p>
      </div>
    </div>`,
    mount(root, { render }) {
      stopPlayback();
      const status = root.querySelector('[data-status]');
      const time = root.querySelector('[data-time]');
      const stopButton = root.querySelector('.stop');
      const bars = [...root.querySelectorAll('.wave i')];
      const errorBox = root.querySelector('.mic-error');
      const chart = new LiveChart(root, {
        range: [low, high], seconds: mode.seconds, pattern: mode.tones ? patternContour(mode.tones) : null,
      });
      const levels = [];
      let finished = false;

      const recorder = new Recorder({
        onFrame({ level, hz, elapsed }) {
          const seconds = Math.floor(elapsed / 1000);
          time.textContent = `00:${String(seconds).padStart(2, '0')}`;
          chart.push(hz, elapsed);
          levels.push(level);
          const recent = levels.slice(-BARS);
          bars.forEach((bar, i) => {
            const value = recent[i];
            bar.style.transform = `scaleY(${value === undefined ? 0.1 : Math.min(1, 0.1 + Math.sqrt(value) * 2)})`;
            bar.classList.toggle('on', value > 0.012);
          });
        },
        onEnd: finish,
      });

      async function finish() {
        if (finished) return;
        finished = true;
        stopButton.disabled = true;
        status.textContent = 'MEMPROSES';
        try {
          setRecording(await recorder.stop());
          go(mode.next);
        } catch {
          fail(new Error('Rekaman tidak bisa diproses. Coba rekam ulang.'));
        }
      }

      function fail(error) {
        recorder.release();
        finished = true;
        stopButton.disabled = true;
        status.textContent = 'BERHENTI';
        errorBox.querySelector('p').textContent = MIC_ERRORS[error.name] ?? error.message;
        errorBox.hidden = false;
      }

      stopButton.addEventListener('click', finish);
      root.querySelector('[data-retry]').addEventListener('click', render);
      recorder.start().then(() => {
        if (recorder.closed) return;
        status.textContent = 'MEREKAM';
        stopButton.disabled = false;
        root.querySelector('.screen').classList.add('live-on');
      }, fail);
      return () => { finished = true; recorder.release(); };
    },
  };
}
