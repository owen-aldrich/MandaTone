import { icon } from '../ui.js';

const NOT_READY = 'Akun belum tersedia di versi ini. Pilih “Lanjut tanpa akun”; progres tersimpan di perangkat ini.';

export function login() {
  return {
    title: 'Masuk',
    html: `
    <div class="screen login">
      <header class="login-head">
        <a class="icon-button" href="#/" aria-label="Kembali">${icon.back}</a>
        <p class="logo">Tone Tone</p>
      </header>
      <div class="login-intro">
        <div>
          <p class="label"><span lang="zh-Hans">欢迎</span> · SELAMAT DATANG</p>
          <h1>Masuk untuk simpan progres</h1>
          <p>Riwayat latihan dan skor nadamu tersimpan di akunmu.</p>
        </div>
        <p class="login-brush" lang="zh-Hans" aria-hidden="true">欢迎</p>
      </div>
      <form novalidate>
        <div class="field">
          <label for="email">EMAIL</label>
          <input id="email" name="email" type="email" autocomplete="username" placeholder="nama@email.com" aria-describedby="email-error">
          <p class="field-error" id="email-error" hidden></p>
        </div>
        <div class="field">
          <label for="password">KATA SANDI</label>
          <input id="password" name="password" type="password" autocomplete="current-password" placeholder="Minimal 8 karakter" aria-describedby="password-error">
          <p class="field-error" id="password-error" hidden></p>
        </div>
        <button class="link forgot" type="button" data-soon>Lupa kata sandi?</button>
        <button class="button solid wide spaced" type="submit">SIGN IN</button>
        <p class="form-status" role="status"></p>
      </form>
      <p class="divider"><span>atau</span></p>
      <a class="button wide" href="#/">Lanjut tanpa akun</a>
      <p class="signup">Belum punya akun? <button class="link" type="button" data-soon>Daftar</button></p>
      <svg class="mountains" viewBox="0 0 400 180" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <circle cx="304" cy="46" r="24" fill="var(--seal)"/>
        <path d="M0 180 L0 104 L44 70 L80 92 L132 34 L184 96 L214 78 L256 110 L304 58 L352 100 L400 74 L400 180 Z" fill="#B9A67F"/>
        <path d="M0 180 L0 134 L64 96 L104 120 L160 86 L222 136 L272 104 L334 140 L400 112 L400 180 Z" fill="var(--ink)"/>
        <path d="M30 150 C70 140 110 142 150 150 M176 160 C210 152 250 152 290 160 M300 146 C330 140 360 142 390 148" stroke="var(--paper)" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      </svg>
    </div>`,
    mount(root) {
      const form = root.querySelector('form');
      const status = root.querySelector('.form-status');
      const show = (input, message) => {
        const error = root.querySelector(`#${input.id}-error`);
        error.textContent = message;
        error.hidden = !message;
        input.setAttribute('aria-invalid', String(Boolean(message)));
      };
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const { email, password } = form.elements;
        show(email, email.value && email.validity.valid ? '' : 'Isi alamat email yang benar, misalnya nama@email.com.');
        show(password, password.value.length >= 8 ? '' : 'Kata sandi minimal 8 karakter.');
        const invalid = form.querySelector('[aria-invalid="true"]');
        // Belum ada layanan akun: isian tidak dikirim atau disimpan ke mana pun.
        status.textContent = invalid ? '' : NOT_READY;
        invalid?.focus();
      });
      root.querySelectorAll('[data-soon]').forEach((node) =>
        node.addEventListener('click', () => { status.textContent = NOT_READY; }));
    },
  };
}
