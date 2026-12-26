import { getModels } from '../api.js';
import { getModel, getRange, isCalibrated, setModel } from '../store.js';
import { bottomNav, seal, toast } from '../ui.js';

const DETAIL = {
  M1: 'Tone.me yang sudah di-fine-tune',
  'M2 lama': 'M1 dengan augmentasi dan tuning awal',
  M2: 'Versi baru, 12 lapisan dilatih ulang',
};

function modelOptions({ models, default: fallback }) {
  const saved = getModel();
  const chosen = models.some((m) => m.id === saved && m.ready) ? saved : fallback;
  return `
  <fieldset class="models">
    <legend class="sr">Model penilai</legend>
    ${models.map(({ id, ready }) => `
      <label class="${ready ? '' : 'off'}">
        <input type="radio" name="model" value="${id}" ${ready ? '' : 'disabled'} ${ready && id === chosen ? 'checked' : ''}>
        <span><strong>${id}</strong>${DETAIL[id] ?? ''}</span>
        <b>${ready ? 'Siap' : 'File model belum ada'}</b>
      </label>`).join('')}
  </fieldset>`;
}

export function profile() {
  const [low, high] = getRange();
  return {
    title: 'Profil',
    html: `
    <div class="screen profile">
      <header class="progress-head"><div><p class="head-han" lang="zh-Hans">我的</p><h1 class="label">PROFIL</h1></div></header>
      <section class="paper">
        <h2>Akun</h2>
        <p>Anda memakai aplikasi tanpa akun. Progres tersimpan di perangkat ini.</p>
        <a class="button" href="#/masuk">Masuk</a>
      </section>
      <section class="paper">
        <h2>Kalibrasi suara <span lang="zh-Hans">校音</span></h2>
        <p>Menyesuaikan grafik saat merekam dengan tinggi suara Anda. Tidak memengaruhi penilaian.</p>
        <p class="current">${isCalibrated() ? 'Rentang tersimpan' : 'Rentang bawaan'}: <b>${low}–${high} Hz</b></p>
        <a class="button" href="#/kalibrasi">${isCalibrated() ? 'Kalibrasi ulang' : 'Mulai kalibrasi'}</a>
      </section>
      <section class="paper">
        <h2>Model penilai</h2>
        <div data-models role="status"><p>Memeriksa model…</p></div>
      </section>
      ${bottomNav('profil')}
    </div>`,
    mount(root, { alive }) {
      const box = root.querySelector('[data-models]');
      getModels().then((answer) => {
        if (!alive()) return;
        box.innerHTML = modelOptions(answer);
        box.addEventListener('change', ({ target }) => {
          setModel(target.value);
          toast(`Rekaman berikutnya dinilai oleh ${target.value}.`);
        });
      }, () => {
        if (alive()) box.innerHTML = `<div class="tip">${seal('注')}<p>Penilai belum berjalan. Jalankan <b>application/backend/server.py</b>, lalu muat ulang halaman.</p></div>`;
      });
    },
  };
}
