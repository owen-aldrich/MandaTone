// Progres disimpan di browser ini saja. Rekaman suara tidak disimpan.

const KEY = 'tonetone.v1';
const LIMIT = 1000;
const DEFAULT_RANGE = [80, 400];

let state = load();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.attempts)) return saved;
  } catch { /* penyimpanan diblokir atau rusak: mulai kosong */ }
  return { attempts: [], range: null };
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export const getRange = () => state.range ?? DEFAULT_RANGE;
export const isCalibrated = () => Boolean(state.range);
export function setRange(range) {
  state.range = range;
  return save();
}

/** Model pilihan pengguna, atau null untuk mengikuti bawaan backend. */
export const getModel = () => state.model ?? null;
export function setModel(model) {
  state.model = model;
  return save();
}

export function addListening(tone, answer) {
  state.listening = [...(state.listening ?? []), { at: Date.now(), tone, answer }].slice(-LIMIT);
  return save();
}

/** Persen tebakan benar, atau null bila belum pernah berlatih mendengar. */
export function getListening() {
  const all = state.listening ?? [];
  if (!all.length) return null;
  return { total: all.length, accuracy: Math.round((all.filter((a) => a.tone === a.answer).length / all.length) * 100) };
}

export function addAttempt({ text, pinyin, mode, result }) {
  state.attempts.push({
    at: Date.now(), text, pinyin, mode, score: Math.round(result.score),
    // Kata lain dan nada ringan tidak ikut statistik nada.
    tones: result.word?.status === 'different' ? [] : result.syllables.filter((s) => s.correct !== null).map((s) => [s.expected, s.predicted]),
  });
  state.attempts = state.attempts.slice(-LIMIT);
  return save();
}

const dayOf = (time) => {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
};
const dayGap = (from, to) => Math.round((dayOf(to) - dayOf(from)) / 86400000);

function streak(attempts, now) {
  const days = new Set(attempts.map((a) => dayGap(a.at, now)));
  let day = days.has(0) ? 0 : 1;
  let count = 0;
  while (days.has(day++)) count++;
  return count;
}

function when(time, now) {
  const gap = dayGap(time, now);
  if (gap === 0) return 'Hari ini';
  if (gap === 1) return 'Kemarin';
  return new Date(time).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

/** Statistik untuk layar Progres, atau null bila belum ada latihan yang dinilai. */
export function getStats(now = Date.now()) {
  const pairs = state.attempts.flatMap((a) => a.tones);
  if (!pairs.length) return null;
  const counts = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  const totals = [0, 0, 0, 0];
  let correct = 0;
  for (const [expected, predicted] of pairs) {
    totals[expected - 1]++;
    // Prediksi di luar nada 1-4 tetap dihitung salah.
    if (predicted >= 1 && predicted <= 4) counts[expected - 1][predicted - 1]++;
    if (expected === predicted) correct++;
  }
  return {
    accuracy: Math.round((correct / pairs.length) * 100),
    total: pairs.length,
    streak: streak(state.attempts, now),
    matrix: counts.map((row, i) => row.map((n) => (totals[i] ? Math.round((n / totals[i]) * 100) : null))),
    history: state.attempts.slice(-5).reverse().map((a) => ({ ...a, right: a.tones.length > 0 && a.tones.every(([e, p]) => e === p), when: when(a.at, now) })),
  };
}

/** Nada terlemah (di bawah 75%), untuk penanda di Beranda. */
export function weakestTone(stats) {
  if (!stats) return null;
  const scores = stats.matrix.map((row, i) => [row[i], i + 1]).filter(([score]) => score !== null);
  scores.sort((a, b) => a[0] - b[0]);
  return scores.length && scores[0][0] < 75 ? scores[0][1] : null;
}

/** Pasangan nada yang paling sering tertukar. */
export function topConfusion(stats) {
  let top = null;
  stats.matrix.forEach((row, i) => row.forEach((value, j) => {
    if (i !== j && value && (!top || value > top.value)) top = { expected: i + 1, heard: j + 1, value };
  }));
  return top;
}