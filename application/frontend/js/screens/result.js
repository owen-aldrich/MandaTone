import { BackendUnavailable, scoreTones } from '../api.js';
import { contourFromUrl, playUrl, stopPlayback } from '../audio.js';
import { contourChart } from '../charts.js';
import { SAMPLE_SCORE, toneTip, toneTwin } from '../data.js';
import { alignContour, patternContour } from '../pitch.js';
import { practiceLink, session } from '../session.js';
import { addAttempt } from '../store.js';
import { esc, header, icon, loading, notice, sampleBadge, scoreRing, seal, toast } from '../ui.js';
import { nextQuestion, playExample } from './quiz.js';

export const itemText = (item) => ({
  text: item.syllables.map((s) => s.h).join(''),
  pinyin: item.syllables.map((s) => s.spokenPinyin).join(' '),
});

const isOther = (result) => result?.word?.status === 'different';

function verdict(result) {
  if (isOther(result)) return ['不是这个!', 'Katanya berbeda', 'Nilai di atas 70 didapat kalau katanya sesuai soal.'];
  const right = result.syllables.filter((s) => s.correct).length;
  const total = result.syllables.length;
  if (right === total) return ['太棒了!', 'Nada tepat', total > 1 ? 'Semua suku kata tepat. Lanjut ke soal berikutnya.' : 'Pertahankan bentuk nadanya di soal berikutnya.'];
  if (right > 0) return ['差一点!', 'Hampir benar', `${right} dari ${total} nada tepat. Nilai 100 didapat kalau semua nadanya tepat.`];
  return ['再试试!', 'Belum tepat', 'Nilai 100 didapat kalau nadanya tepat. Dengar contohnya, lalu ulangi pelan-pelan.'];
}

const syllableCard = (syllable, score) => {
  const sandhi = syllable.spoken !== syllable.tone ? ' (sandhi)' : '';
  const heard = score.predicted >= 1 && score.predicted <= 4 ? `terdengar nada ${score.predicted}` : 'nadanya tidak jelas';
  return `
  <li class="syllable ${score.correct ? 'right' : 'wrong'}">
    <b lang="zh-Hans">${esc(syllable.h)}</b>${seal(score.correct ? '对' : '错', score.correct ? 'green' : '')}
    <strong>${esc(syllable.spokenPinyin)}</strong>
    <p><b>${score.correct ? 'Benar' : 'Salah'}</b> · ${score.correct ? `nada ${score.expected}${sandhi} tepat` : `${heard}, seharusnya nada ${score.expected}${sandhi}`}</p>
  </li>`;
};

/** Menunjukkan kata yang terdengar akibat salah nada, misalnya 你好 menjadi 你号. */
export function heardSection(item, result) {
  if (result.syllables.every((s) => s.correct !== false)) return '';
  const heard = item.syllables.map((s, i) => {
    const { correct, predicted } = result.syllables[i];
    if (correct !== false) return { h: s.h, pinyin: s.spokenPinyin, correct: true };
    return predicted >= 1 && predicted <= 4 ? { ...toneTwin(s, predicted), tone: predicted } : { h: null, pinyin: '?' };
  });
  const why = heard.map((x, i) => {
    if (x.correct) return '';
    const s = item.syllables[i];
    const target = `<b lang="zh-Hans">${esc(s.h)}</b> <b>${esc(s.spokenPinyin)}</b> (nada ${s.spoken})`;
    if (!x.tone) return `<p>${target}: nadanya tidak jelas, jadi belum bisa dikenali.</p>`;
    // Nada kamusnya benar, tetapi perubahan nada (sandhi) belum dilakukan.
    if (x.h === s.h) return `<p>${target} terdengar <b>${esc(x.pinyin)}</b> (nada ${x.tone}). Itu nada aslinya, tetapi di kata ini berubah menjadi nada ${s.spoken}.</p>`;
    return `<p>${target} terdengar seperti ${x.h ? `<b lang="zh-Hans">${esc(x.h)}</b> ` : ''}<b>${esc(x.pinyin)}</b> (nada ${x.tone})${x.h ? `, artinya “${esc(x.meaning)}”` : ''}.</p>`;
  }).join('');
  return `
  <section class="paper heard-as">
    <h2>Yang terdengar <span lang="zh-Hans">听起来像</span></h2>
    <div class="versus">
      <p><small>Soal</small><b lang="zh-Hans">${esc(item.syllables.map((s) => s.h).join(''))}</b><span>${esc(itemText(item).pinyin)}</span></p>
      <i aria-hidden="true">→</i>
      <p><small>Ucapan Anda</small><b lang="zh-Hans">${heard.map((x) => (x.correct ? esc(x.h) : `<em>${esc(x.h ?? x.pinyin)}</em>`)).join('')}</b><span>${heard.map((x) => (x.correct ? esc(x.pinyin) : `<em>${esc(x.pinyin)}</em>`)).join(' ')}</span></p>
    </div>
    ${why}
  </section>`;
}

function contourSection(item, user, reference, result) {
  const native = Boolean(item.audio);
  return `
  <section class="paper contour-card">
    <h2>Kontur nada <span lang="zh-Hans">声调曲线</span></h2>
    <p class="legend"><span><i class="dash"></i>${native ? 'Penutur asli' : 'Pola nada'}</span>${user ? '<span><i></i>Suara Anda</span>' : ''}${user?.points.some((p) => p.guess) ? '<span><i class="guess"></i>Perkiraan</span>' : ''}</p>
    ${contourChart({
      parts: item.syllables.map((s, i) => ({ label: s.spokenPinyin, wrong: result && !result.syllables[i].correct })),
      reference, user,
      description: `Garis putus-putus adalah ${native ? 'nada penutur asli' : 'pola nada'}${user ? ', garis merah adalah nada Anda' : ''}.`,
    })}
  </section>`;
}

const tipSection = (item, result) => {
  const wrong = result?.syllables.findIndex((s) => !s.correct) ?? -1;
  if (result && wrong < 0) return '';
  const index = Math.max(0, wrong);
  const expected = item.syllables[index].spoken;
  return `<section class="tip">${seal('诀', 'dark')}<div><h2>Tips nada ${expected}</h2><p>${toneTip(expected, result?.syllables[index].predicted)}</p></div></section>`;
};

const otherWord = (item, heard) => `
  <section class="paper heard-as">
    <h2>Yang terdengar <span lang="zh-Hans">听起来像</span></h2>
    <div class="versus">
      <p><small>Soal</small><b lang="zh-Hans">${esc(itemText(item).text)}</b><span>${esc(itemText(item).pinyin)}</span></p>
      <i aria-hidden="true">→</i>
      <p><small>Ucapan Anda</small><b lang="zh-Hans"><em>${esc(heard)}</em></b></p>
    </div>
    <p>Bunyinya terdengar seperti kata lain, jadi nadanya belum dibahas. Dengar contohnya, lalu coba lagi. Kalau Anda yakin sudah benar, rekam sekali lagi dengan lebih jelas.</p>
  </section>`;

const scoreSection = (item, result) => {
  const [han, title, detail] = verdict(result);
  return `
  <section class="score">
    ${scoreRing(Math.round(result.score))}
    <div><p class="score-han" lang="zh-Hans">${han}</p><h2>${title}</h2><p>${detail}</p>${result.model ? `<p class="judge">Dinilai oleh ${esc(result.model)}</p>` : ''}${result.noisy ? '<p class="judge">Suara sekitar bising dan sudah diredam. Tempat yang lebih tenang membuat hasil lebih tepat.</p>' : ''}${result.word?.status === 'unsure' ? '<p class="judge">Katanya belum bisa dipastikan, jadi hanya nadanya yang dinilai.</p>' : ''}</div>
  </section>
  ${isOther(result) ? otherWord(item, result.word.heard) : `<ul class="syllables">${item.syllables.map((s, i) => syllableCard(s, result.syllables[i])).join('')}</ul>${heardSection(item, result)}`}`;
};

const actions = (hasRecording) => `
  <div class="row pair">
    <button class="button" type="button" data-mine ${hasRecording ? '' : 'disabled'}><span class="red">${icon.play}</span>Rekaman saya</button>
    <button class="button" type="button" data-example>${icon.play}Contoh asli</button>
  </div>
  <div class="row pair sticky-end">
    <a class="button tall" href="#/rekam"><span><span lang="zh-Hans">再来</span> · Coba lagi</span></a>
    <a class="button solid tall" href="${practiceLink()}" data-next><span><span lang="zh-Hans">下一题</span> · Lanjut</span></a>
  </div>`;

// Sedikit di bawah pola nada, supaya kedua garis tidak saling menutupi.
const sampleContour = () => ({ points: patternContour(SAMPLE_SCORE.spokenTones).points.map((p) => ({ ...p, st: p.st - 0.8 })) });

export function result(params) {
  const sample = params.has('contoh');
  if (!sample && !session.recording) return { redirect: '#/soal' };
  const item = sample ? SAMPLE_SCORE.item : session.item;
  if (sample) Object.assign(session, { mode: 'soal', item });
  const recording = sample ? null : session.recording;
  const user = sample ? sampleContour() : recording.contour;

  return {
    title: 'Hasil penilaian',
    html: `
    <div class="screen results">
      ${header('成绩', 'HASIL PENILAIAN', practiceLink())}
      ${sample ? sampleBadge : ''}
      <div class="stack" data-score></div>
      <div class="stack" data-contour></div>
      ${actions(Boolean(recording))}
    </div>`,
    mount(root, { alive }) {
      const scoreBox = root.querySelector('[data-score]');
      const contourBox = root.querySelector('[data-contour]');
      let reference = item.audio ? null : patternContour(item.syllables.map((s) => s.spoken));
      let outcome = sample ? SAMPLE_SCORE.result : session.result;

      const aligned = () => {
        const segments = outcome?.syllables;
        return user && !sample && segments?.every((s) => s.end > s.start) ? alignContour(user, segments) : user;
      };
      const paint = () => {
        contourBox.innerHTML = contourSection(item, aligned(), reference, isOther(outcome) ? null : outcome) + (isOther(outcome) ? '' : tipSection(item, outcome));
      };
      const paintScore = () => { scoreBox.innerHTML = scoreSection(item, outcome); };

      paint();
      if (item.audio) {
        contourFromUrl(item.audio).then((contour) => {
          reference = contour;
          if (alive()) paint();
        }, () => toast('Kontur penutur asli tidak bisa dimuat.'));
      }

      if (outcome) paintScore();
      else if (!user) {
        scoreBox.innerHTML = notice('Suara belum terdengar', 'Dekatkan mikrofon, cari tempat yang lebih tenang, lalu ucapkan sekali lagi.');
      } else {
        scoreBox.innerHTML = loading('Menilai nada…');
        scoreTones(recording.blob, item.syllables).then((answer) => {
          if (session.recording !== recording) return;
          outcome = session.result = answer;
          addAttempt({ ...itemText(item), mode: 'Mode Soal', result: answer });
          if (!alive()) return;
          paintScore();
          paint();
        }, (error) => {
          if (!alive()) return;
          scoreBox.innerHTML = error instanceof BackendUnavailable
            ? notice('Model penilai belum terhubung',
              'Rekaman dan kontur nada Anda di bawah ini asli, tetapi belum bisa dinilai. Jalankan application/backend/server.py.',
              '<a class="link" href="#/hasil?contoh">Lihat contoh hasil penilaian</a>')
            : notice('Nada belum bisa dinilai', esc(error.message));
        });
      }

      root.querySelector('[data-mine]').addEventListener('click', () =>
        playUrl(recording.url).catch(() => toast('Rekaman tidak bisa diputar.')));
      root.querySelector('[data-example]').addEventListener('click', () =>
        playExample(item).catch((error) => toast(error.message)));
      root.querySelector('[data-next]').addEventListener('click', () => { if (!sample) nextQuestion(); });
      return stopPlayback;
    },
  };
}
