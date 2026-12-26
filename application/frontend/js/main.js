import { calibrate } from './screens/calibrate.js';
import { free } from './screens/free.js';
import { home } from './screens/home.js';
import { listen } from './screens/listen.js';
import { login } from './screens/login.js';
import { profile } from './screens/profile.js';
import { progress } from './screens/progress.js';
import { quiz } from './screens/quiz.js';
import { record } from './screens/record.js';
import { result } from './screens/result.js';

const ROUTES = {
  '': home, masuk: login, soal: quiz, rekam: record, hasil: result, bebas: free, progres: progress,
  dengar: listen, profil: profile, kalibrasi: calibrate,
};

const app = document.getElementById('app');
let cleanup = null;
let version = 0;

function go(hash) {
  // Layar rekam tidak disimpan di riwayat, supaya tombol Kembali tidak merekam lagi.
  location.replace(hash);
}

function render() {
  const [name, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const screen = (ROUTES[name] ?? home)(new URLSearchParams(query), { go });
  cleanup?.();
  cleanup = null;
  if (screen.redirect) return go(screen.redirect);

  const current = ++version;
  document.title = `${screen.title} · Tone Tone`;
  document.body.classList.toggle('dark', Boolean(screen.dark));
  app.innerHTML = screen.html;
  app.scrollTop = 0;
  window.scrollTo(0, 0);
  if (current > 1) app.focus({ preventScroll: true });
  cleanup = screen.mount?.(app, { go, render, alive: () => current === version }) ?? null;
}

window.addEventListener('hashchange', render);
render();
