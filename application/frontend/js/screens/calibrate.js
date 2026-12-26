import { contourChart } from '../charts.js';
import { patternContour } from '../pitch.js';
import { session } from '../session.js';
import { getRange, isCalibrated, setRange } from '../store.js';
import { header, icon, notice, toast } from '../ui.js';

const MIN_SPREAD = 1.25; // sekitar 4 semitone

export function calibrate() {
  const recording = session.mode === 'kalibrasi' ? session.recording : null;
  const contour = recording?.contour;
  const range = contour?.range;
  const usable = range && range[1] / range[0] >= MIN_SPREAD;
  const [low, high] = getRange();

  let outcome = '';
  if (recording && !contour) {
    outcome = notice('Suara belum terdengar', 'Dekatkan mikrofon, lalu ucapkan keempat nada sekali lagi.');
  } else if (recording && !usable) {
    outcome = notice('Rentangnya terlalu sempit', 'Buat nada 1 lebih tinggi dan nada 3 lebih rendah, lalu rekam ulang.');
  } else if (recording) {
    outcome = `
      <section class="paper contour-card">
        <h2>Rentang suara Anda <span>${range[0]}–${range[1]} Hz</span></h2>
        ${contourChart({
          parts: ['mā', 'má', 'mǎ', 'mà'].map((label) => ({ label })),
          reference: patternContour([1, 2, 3, 4]), user: contour,
          description: 'Garis merah adalah nada Anda, garis putus-putus adalah pola keempat nada.',
        })}
        <button class="button solid wide" type="button" data-save>Simpan rentang ini</button>
      </section>`;
  }

  return {
    title: 'Kalibrasi suara',
    html: `
    <div class="screen calibrate">
      ${header('校音', 'KALIBRASI SUARA', '#/profil')}
      <section class="paper framed heard">
        <p class="label">UCAPKAN BERURUTAN</p>
        <h2 lang="zh-Hans">妈麻马骂</h2>
        <p class="heard-pinyin">mā má mǎ mà</p>
        <p>Tinggi suara tiap orang berbeda. Kalibrasi membuat grafik saat merekam pas dengan suara Anda.</p>
        <p class="current">${isCalibrated() ? 'Rentang tersimpan' : 'Rentang bawaan'}: <b>${low}–${high} Hz</b></p>
      </section>
      <div class="stack">${outcome}</div>
      <div class="record-area">
        <a class="record small" href="#/rekam" aria-label="Mulai rekam kalibrasi">${icon.bigMic}</a>
        <p class="label">${recording ? 'KETUK UNTUK REKAM ULANG' : 'KETUK LALU UCAPKAN'}</p>
      </div>
    </div>`,
    mount(root, { go }) {
      session.mode = 'kalibrasi';
      root.querySelector('[data-save]')?.addEventListener('click', () => {
        // Beri sedikit ruang di atas dan di bawah supaya garis tidak menempel di tepi.
        const saved = setRange([Math.round(range[0] * 0.92), Math.round(range[1] * 1.08)]);
        toast(saved ? 'Rentang suara tersimpan.' : 'Browser memblokir penyimpanan. Rentang hanya berlaku sampai halaman ditutup.');
        go('#/profil');
      });
    },
  };
}
