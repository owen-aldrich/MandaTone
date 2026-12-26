import { FRAME_SIZE, PITCH_RATE, detectPitch, extractContour, rms } from './pitch.js';

const SILENCE_MS = 1000;
const NO_SPEECH_MS = 6000;
const MAX_MS = 12000;

export const MIC_ERRORS = {
  NotAllowedError: 'Izin mikrofon ditolak. Klik ikon gembok di samping alamat situs, izinkan Mikrofon, lalu coba lagi.',
  NotFoundError: 'Mikrofon tidak ditemukan. Sambungkan mikrofon atau headset, lalu coba lagi.',
  NotReadableError: 'Mikrofon sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu coba lagi.',
};

export class Recorder {
  /**
   * onFrame({ level, hz, elapsed, speaking }) dipanggil tiap blok audio.
   * onEnd() dipanggil saat pengguna diam atau batas waktu tercapai.
   */
  constructor({ onFrame, onEnd }) {
    this.onFrame = onFrame;
    this.onEnd = onEnd;
    this.chunks = [];
    this.tail = new Float32Array(0);
    this.closed = false;
  }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Browser ini tidak mendukung rekaman. Buka lewat http://localhost atau HTTPS.');
    }
    // Pemrosesan suara dimatikan supaya tinggi nada tidak berubah.
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    this.context = new AudioContext();
    await this.context.audioWorklet.addModule(new URL('./recorder-worklet.js', import.meta.url));
    // Layar bisa sudah ditinggalkan selama menunggu izin.
    if (this.closed) return this.release();
    const source = this.context.createMediaStreamSource(this.stream);
    this.node = new AudioWorkletNode(this.context, 'capture-processor');
    this.node.port.onmessage = ({ data }) => this.receive(data);
    source.connect(this.node);
    this.startedAt = performance.now();
    this.lastSpeech = null;
    this.noise = 0.004;
    this.pitch = null;
  }

  receive(block) {
    if (this.closed) return;
    this.chunks.push(block);
    const now = performance.now();
    const elapsed = now - this.startedAt;
    const level = rms(block);
    const speaking = level > Math.max(0.012, this.noise * 3);
    if (speaking) this.lastSpeech = now;
    else this.noise = this.noise * 0.9 + level * 0.1;

    const joined = new Float32Array(this.tail.length + block.length);
    joined.set(this.tail);
    joined.set(block, this.tail.length);
    const factor = this.context.sampleRate / PITCH_RATE;
    const needed = Math.ceil(FRAME_SIZE * factor) + 2;
    this.tail = joined.slice(-needed);
    if (!speaking) this.pitch = null;
    const hz = speaking && this.tail.length >= needed ? detectPitch(decimate(this.tail, factor), this.pitch) : null;
    this.pitch = hz ?? this.pitch;
    this.onFrame({ level, hz, elapsed, speaking });

    const silent = this.lastSpeech ? now - this.lastSpeech > SILENCE_MS : elapsed > NO_SPEECH_MS;
    if (silent || elapsed > MAX_MS) this.onEnd();
  }

  release() {
    this.closed = true;
    this.stream?.getTracks().forEach((track) => track.stop());
    if (this.context && this.context.state !== 'closed') this.context.close();
  }

  /** Menghentikan rekaman dan mengembalikan WAV 16 kHz beserta kontur nadanya. */
  async stop() {
    const rate = this.context?.sampleRate;
    this.release();
    const length = this.chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    if (!length) return null;
    const joined = new Float32Array(length);
    let offset = 0;
    for (const chunk of this.chunks) {
      joined.set(chunk, offset);
      offset += chunk.length;
    }
    const samples = await resample(joined, rate);
    const blob = encodeWav(samples);
    return { blob, url: URL.createObjectURL(blob), contour: extractContour(samples), duration: length / rate };
  }
}

function decimate(samples, factor) {
  const out = new Float32Array(Math.floor(samples.length / factor));
  const width = Math.max(1, Math.round(factor));
  for (let i = 0; i < out.length; i++) {
    const start = Math.floor(i * factor);
    let sum = 0;
    let count = 0;
    for (let j = start; j < start + width && j < samples.length; j++, count++) sum += samples[j];
    out[i] = sum / count;
  }
  return out;
}

async function resample(samples, rate) {
  if (rate === PITCH_RATE) return samples;
  const offline = new OfflineAudioContext(1, Math.ceil((samples.length * PITCH_RATE) / rate), PITCH_RATE);
  const buffer = offline.createBuffer(1, samples.length, rate);
  buffer.copyToChannel(samples, 0);
  const source = offline.createBufferSource();
  source.buffer = buffer;
  source.connect(offline.destination);
  source.start();
  return (await offline.startRendering()).getChannelData(0);
}

export function encodeWav(samples) {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at, value) => [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, PITCH_RATE, true);
  view.setUint32(28, PITCH_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((value, i) => {
    const clipped = Math.max(-1, Math.min(1, value));
    view.setInt16(44 + i * 2, clipped * 0x7fff, true);
  });
  return new Blob([view], { type: 'audio/wav' });
}

/** Kontur dari file rekaman penutur asli. */
export async function contourFromUrl(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Audio tidak ditemukan: ${url}`);
  const offline = new OfflineAudioContext(1, 1, PITCH_RATE);
  const buffer = await offline.decodeAudioData(await response.arrayBuffer());
  return extractContour(buffer.getChannelData(0));
}

let player = null;

export function stopPlayback() {
  player?.pause();
  player = null;
  window.speechSynthesis?.cancel();
}

export async function playUrl(url, rate = 1) {
  stopPlayback();
  player = new Audio(url);
  player.playbackRate = rate;
  player.preservesPitch = true;
  try {
    await player.play();
  } catch (error) {
    // Dihentikan karena pindah layar atau suara lain diputar: bukan kegagalan.
    if (error.name !== 'AbortError') throw error;
  }
}

/** Membacakan teks dengan suara Mandarin bawaan perangkat. */
export async function speak(text, rate = 1) {
  stopPlayback();
  const synth = window.speechSynthesis;
  const voice = synth && (await mandarinVoice(synth));
  if (!voice) throw new Error('Suara Mandarin belum terpasang di perangkat ini, jadi contoh kata ini belum bisa diputar.');
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = rate;
  synth.speak(utterance);
}

async function mandarinVoice(synth) {
  if (!synth.getVoices().length) {
    await new Promise((resolve) => {
      synth.addEventListener('voiceschanged', resolve, { once: true });
      setTimeout(resolve, 1000);
    });
  }
  return synth.getVoices().find((voice) => /^(zh[-_](CN|Hans)|cmn)/i.test(voice.lang));
}
