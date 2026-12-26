import { BackendUnavailable, scoreTones, transcribe } from '../api.js';
import { playUrl, stopPlayback } from '../audio.js';
import { SAMPLE_SENTENCE, toneTip } from '../data.js';
import { session } from '../session.js';
import { addAttempt } from '../store.js';
import { esc, header, icon, loading, notice, sampleBadge, seal, toast } from '../ui.js';
import { heardSection, itemText } from './result.js';

const heardCard = (sentence, asking) => `
  <section class="paper framed heard">
    <p class="label">YANG KAMI DENGAR · <span lang="zh-Hans">识别结果</span></p>
    <h2 lang="zh-Hans">${esc(sentence.text)}</h2>
    <p class="heard-pinyin">${esc(sentence.syllables.map((s) => s.p).join(' '))}</p>
    ${sentence.meaning ? `<p class="meaning">“${esc(sentence.meaning)}”</p>` : ''}
    ${asking ? `
      <div class="confirm">
        <h3>Benar ini maksud Anda?</h3>
        <div class="row pair">
          <button class="button solid" type="button" data-yes><span><span lang="zh-Hans">是</span> · Ya, nilai</span></button>
          <a class="button" href="#/rekam"><span><span lang="zh-Hans">再说</span> · Ulang</span></a>
        </div>
      </div>` : ''}
  </section>`;

function scoredSection(sentence, result) {
  const wrong = result.syllables.findIndex((s) => s.correct === false);
  const sandhi = sentence.syllables.findIndex((s, i) => s.spoken !== s.tone && result.syllables[i].correct);
  return `
  <section class="scored">
    <h2>Penilaian per suku kata <span>${Math.round(result.score)} / 100</span></h2>
    <ul class="mini-syllables">
      ${sentence.syllables.map((s, i) => {
        const { correct } = result.syllables[i];
        const ok = correct !== false;
        return `<li class="${ok ? 'right' : 'wrong'}"><b lang="zh-Hans">${esc(s.h)}</b><strong>${esc(s.spokenPinyin)}</strong>${correct === null ? '' : seal(ok ? '对' : '错', ok ? 'green' : '')}<span>${correct === null ? 'Nada ringan, tidak dinilai' : ok ? 'Benar' : 'Salah'}</span></li>`;
      }).join('')}
    </ul>
    ${heardSection(sentence, result)}
    ${wrong >= 0 ? `<p class="remark wrong"><b lang="zh-Hans">${esc(sentence.syllables[wrong].h)}</b> <b>${esc(sentence.syllables[wrong].spokenPinyin)}</b>: ${toneTip(result.syllables[wrong].expected, result.syllables[wrong].predicted)}</p>` : ''}
    ${sandhi >= 0 ? `<p class="remark right"><b lang="zh-Hans">${esc(sentence.syllables[sandhi].h)}</b> <b>${esc(sentence.syllables[sandhi].p)} → ${esc(sentence.syllables[sandhi].spokenPinyin)}</b>: perubahan nadanya sudah tepat.</p>` : ''}
    <p class="trial"><b>Percobaan.</b> Model dilatih dengan suku kata tunggal, jadi penilaian kalimat bisa keliru. Ucapkan pelan dengan jeda kecil di antara suku kata.</p>
  </section>`;
}

const intro = `
  <section class="paper framed heard">
    <p class="label">CARA PAKAI · <span lang="zh-Hans">说明</span></p>
    <h2 class="intro-title">Ucapkan satu kalimat Mandarin</h2>
    <p>Kami kenali kalimatnya, Anda pastikan benar, lalu setiap suku kata dinilai nadanya. Ucapkan pelan, dengan jeda kecil di antara suku kata.</p>
  </section>`;

export function free(params) {
  const sample = params.has('contoh');
  const recording = sample ? null : session.mode === 'bebas' && session.recording;
  return {
    title: 'Mode Bebas',
    html: `
    <div class="screen free">
      ${header('畅说', 'MODE BEBAS · UCAPKAN APA SAJA')}
      ${sample ? sampleBadge : ''}
      <div class="stack" data-body>${recording || sample ? '' : intro}</div>
      <div class="record-area">
        <a class="record small" href="#/rekam" aria-label="Rekam kalimat">${icon.bigMic}</a>
        <p class="label">${recording || sample ? 'KETUK UNTUK KALIMAT BARU' : 'KETUK LALU UCAPKAN'}</p>
      </div>
    </div>`,
    mount(root, { alive }) {
      session.mode = 'bebas';
      const body = root.querySelector('[data-body]');
      const replay = '<button class="link" type="button" data-replay>Putar rekaman saya</button>';

      const fail = (error, title) => {
        if (!alive()) return;
        body.innerHTML = error instanceof BackendUnavailable
          ? notice('Model pengenal ucapan belum terhubung',
            'Rekaman Anda tersimpan sementara, tetapi kalimatnya belum bisa dikenali.',
            `${replay}<a class="link" href="#/bebas?contoh">Lihat contoh hasil</a>`)
          : notice(title, esc(error.message), replay);
        body.querySelector('[data-replay]').addEventListener('click', () =>
          playUrl(recording.url).catch(() => toast('Rekaman tidak bisa diputar.')));
      };

      const showScore = (sentence, result) => {
        body.innerHTML = heardCard(sentence, false) + scoredSection(sentence, result);
      };

      const tooFast = (sentence) => {
        body.innerHTML = heardCard(sentence, false) + notice('Kalimatnya dikenali, tetapi terlalu cepat untuk dinilai',
          'Ucapkan lagi lebih pelan, dengan jeda kecil di antara suku kata.', replay);
        body.querySelector('[data-replay]').addEventListener('click', () =>
          playUrl(recording.url).catch(() => toast('Rekaman tidak bisa diputar.')));
      };

      const ask = (sentence) => {
        if (sentence.too_fast) return tooFast(sentence);
        body.innerHTML = heardCard(sentence, true);
        body.querySelector('[data-yes]').addEventListener('click', () => {
          if (sample) return showScore(sentence, sentence.result);
          body.innerHTML = heardCard(sentence, false) + loading('Menilai nada…');
          return scoreTones(recording.blob, sentence.syllables).then((answer) => {
            if (session.recording !== recording) return;
            session.result = answer;
            addAttempt({ ...itemText(sentence), mode: 'Mode Bebas', result: answer });
            if (alive()) showScore(sentence, answer);
          }, (error) => fail(error, 'Nada belum bisa dinilai'));
        });
      };

      if (sample) ask(SAMPLE_SENTENCE);
      else if (recording && session.result) showScore(session.sentence, session.result);
      else if (recording && session.sentence) ask(session.sentence);
      else if (recording) {
        body.innerHTML = loading('Mengenali ucapan…');
        transcribe(recording.blob).then((sentence) => {
          if (session.recording !== recording) return;
          session.sentence = sentence;
          if (alive()) ask(sentence);
        }, (error) => fail(error, 'Ucapan belum dikenali'));
      }
      return stopPlayback;
    },
  };
}
