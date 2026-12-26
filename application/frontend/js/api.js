import { getModel } from './store.js';

// Kontrak API backend. Lihat README.md di folder frontend.

const BASE = '/api';

export class BackendUnavailable extends Error {}

async function request(path, options = {}, timeout = 60000) {
  let response;
  try {
    response = await fetch(BASE + path, { ...options, signal: AbortSignal.timeout(timeout) });
  } catch (error) {
    if (error.name === 'TimeoutError') throw new Error('Model terlalu lama merespons. Coba rekam ulang.');
    throw new BackendUnavailable();
  }
  // 404/501/503 berarti server frontend berjalan, tetapi model belum terhubung.
  if ([404, 405, 501, 503].includes(response.status)) throw new BackendUnavailable();
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) throw new Error(body?.detail || `Penilaian gagal (kode ${response.status}).`);
  return body;
}

const withAudio = (blob, fields = {}) => {
  const body = new FormData();
  body.append('audio', blob, 'rekaman.wav');
  for (const [key, value] of Object.entries(fields)) body.append(key, value);
  return { method: 'POST', body };
};

/** Hasil: { model, score, syllables: [{ expected, predicted, correct, confidence, start?, end? }] } */
export async function scoreTones(blob, syllables) {
  const target = syllables.map(({ h, spokenPinyin, spoken }) => ({ hanzi: h, pinyin: spokenPinyin, tone: spoken }));
  const body = await request('/score', withAudio(blob, { target: JSON.stringify(target), model: getModel() ?? '' }));
  if (!Array.isArray(body.syllables) || body.syllables.length !== syllables.length || !Number.isFinite(body.score)) {
    throw new Error('Jawaban model tidak lengkap. Coba rekam ulang.');
  }
  return body;
}

/** Hasil: { default, models: [{ id, ready }] } */
export const getModels = () => request('/models');

/** Hasil: { text, meaning, syllables: [{ h, p, tone, spoken, spokenPinyin }] } */
export async function transcribe(blob) {
  const body = await request('/transcribe', withAudio(blob));
  if (!body.text || !body.syllables?.length) throw new Error('Ucapan belum dikenali. Coba ulangi lebih jelas.');
  return body;
}
