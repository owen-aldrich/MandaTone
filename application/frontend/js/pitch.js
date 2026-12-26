// Deteksi tinggi nada (F0) dengan YIN. Fungsi murni, tanpa DOM.

export const PITCH_RATE = 16000;
const F_MIN = 60;
const F_MAX = 500;
const WINDOW = 400;
const MAX_APERIODICITY = 0.6;
const TAU_MAX = Math.ceil(PITCH_RATE / F_MIN);
export const FRAME_SIZE = WINDOW + TAU_MAX;

export function rms(frame) {
  let sum = 0;
  for (const value of frame) sum += value * value;
  return Math.sqrt(sum / (frame.length || 1));
}

/**
 * Kemungkinan F0 satu frame, masing-masing dengan biaya (makin kecil makin periodik).
 * Array kosong berarti frame tidak bersuara.
 */
function pitchCandidates(frame) {
  if (frame.length < FRAME_SIZE) return [];
  const diff = new Float32Array(TAU_MAX);
  for (let tau = 1; tau < TAU_MAX; tau++) {
    let sum = 0;
    for (let i = 0; i < WINDOW; i++) {
      const delta = frame[i] - frame[i + tau];
      sum += delta * delta;
    }
    diff[tau] = sum;
  }
  // Cumulative mean normalized difference.
  let running = 0;
  diff[0] = 1;
  for (let tau = 1; tau < TAU_MAX; tau++) {
    running += diff[tau];
    diff[tau] = running ? (diff[tau] * tau) / running : 1;
  }
  const found = [];
  for (let tau = Math.floor(PITCH_RATE / F_MAX); tau < TAU_MAX - 1; tau++) {
    const [a, b, c] = [diff[tau - 1], diff[tau], diff[tau + 1]];
    if (b > MAX_APERIODICITY || b > a || b >= c) continue;
    const curve = a - 2 * b + c;
    const shift = curve ? (a - c) / (2 * curve) : 0;
    // Kelipatan periode sama periodiknya; bias kecil memilih periode terpendek.
    found.push({ hz: PITCH_RATE / (tau + shift), cost: b + (0.12 * tau) / TAU_MAX });
  }
  return found;
}

const jumpCost = (from, to) => 2 * Math.abs(Math.log2(to / from));

/** F0 dalam Hz untuk tampilan langsung, atau null. `previous` menjaga garis tidak melompat oktaf. */
export function detectPitch(frame, previous = null) {
  if (rms(frame) < 0.006) return null;
  let best = null;
  for (const { hz, cost } of pitchCandidates(frame)) {
    const total = cost + (previous ? jumpCost(previous, hz) : 0);
    if (!best || total < best.total) best = { hz, total };
  }
  return best?.hz ?? null;
}

/** Memilih satu jalur F0 termurah di semua frame (Viterbi). */
function trackPitch(frames) {
  let previous = null;
  for (const frame of frames) {
    for (const option of frame.options) {
      option.total = option.cost;
      if (!previous) continue;
      const relax = 1 / (1 + (frame.t - previous.t) / 0.08); // jeda panjang boleh melompat
      let best = Infinity;
      for (const from of previous.options) {
        const total = from.total + relax * jumpCost(from.hz, option.hz);
        if (total < best) [best, option.from] = [total, from];
      }
      option.total += best;
    }
    previous = frame;
  }
  let node = previous?.options.reduce((a, b) => (b.total < a.total ? b : a));
  return [...frames].reverse().map(({ t }) => {
    const point = { t, hz: node.hz };
    node = node.from;
    return point;
  }).reverse();
}
export const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

export const semitones = (hz, reference) => 12 * Math.log2(hz / reference);

/** Membuang potongan pendek yang meloncat dari garis utama; pita suara tidak bergerak secepat itu. */
function steadyRuns(points) {
  const runs = [];
  points.forEach((p, i) => {
    const before = points[i - 1];
    if (!before || p.t - before.t > 0.035 || Math.abs(semitones(p.hz, before.hz)) > 2) runs.push([]);
    runs[runs.length - 1].push(p);
  });
  return runs.filter((run) => run.length >= 5).flat();
}

/**
 * Kontur nada dari sinyal mono 16 kHz.
 * Hasil: { points: [{ t: detik, x: 0..1, st, hz }], range: [low, high] } atau null.
 */
export function extractContour(samples) {
  const hop = Math.round(PITCH_RATE * 0.01);
  const levels = [];
  for (let i = 0; i + hop <= samples.length; i += hop) levels.push(rms(samples.subarray(i, i + hop)));
  if (!levels.length) return null;
  levels.sort((a, b) => a - b);
  const peak = levels[levels.length - 1];
  if (peak < 0.005) return null;
  // Batas relatif, supaya bagian nada 3 yang pelan dan serak tetap terbaca pada mikrofon yang pelan.
  const gate = Math.min(peak * 0.12, Math.max(peak * 0.08, 2.5 * levels[Math.floor(levels.length * 0.1)]));
  const frames = [];
  for (let start = 0; start + FRAME_SIZE <= samples.length; start += hop) {
    const frame = samples.subarray(start, start + FRAME_SIZE);
    if (rms(frame) < gate) continue;
    const options = pitchCandidates(frame);
    if (options.length) frames.push({ t: (start + FRAME_SIZE / 2) / PITCH_RATE, options });
  }
  if (frames.length < 8) return null;

  // Titik yang jauh dari tetangganya adalah salah deteksi, biasanya di tepi atau suara serak.
  const tracked = trackPitch(frames);
  const raw = tracked.filter((p, i) => {
    const near = median(tracked.slice(Math.max(0, i - 6), i + 7).map((q) => q.hz));
    return Math.abs(semitones(p.hz, near)) < 5;
  });
  if (raw.length < 8) return null;
  const evened = raw.map((p, i) => ({ t: p.t, hz: median(raw.slice(Math.max(0, i - 2), i + 3).map((q) => q.hz)) }));
  const smooth = steadyRuns(evened);
  if (smooth.length < 8) return null;
  const center = median(smooth.map((p) => p.hz));
  const first = smooth[0].t;
  const span = smooth[smooth.length - 1].t - first || 1;
  const sorted = smooth.map((p) => p.hz).sort((a, b) => a - b);
  const at = (q) => Math.round(sorted[Math.floor(q * (sorted.length - 1))]);
  return {
    points: smooth.map((p) => ({ t: p.t, x: (p.t - first) / span, st: semitones(p.hz, center), hz: p.hz })),
    range: [at(0.03), at(0.97)],
    span,
  };
}

const GAP = 0.035; // detik; frame berjarak 10 ms

/** Mengisi bagian yang tidak terbaca dengan perkiraan (guess: true) yang mengikuti arah garis di kedua sisinya. */
function fillGaps(points) {
  const slope = (from, to) => (to.t > from.t ? Math.max(-40, Math.min(40, (to.st - from.st) / (to.t - from.t))) : 0);
  return points.flatMap((p, i) => {
    const before = points[i - 1];
    const gap = before ? p.t - before.t : 0;
    if (gap <= GAP) return [p];
    const out = slope(points[Math.max(0, i - 5)], before);
    const into = slope(p, points[Math.min(points.length - 1, i + 4)]);
    const steps = Math.ceil(gap / 0.01);
    const fill = [];
    for (let k = 1; k < steps; k++) {
      const u = k / steps;
      const v = 1 - u;
      fill.push({
        t: before.t + u * gap,
        st: (1 + 2 * u) * v * v * before.st + u * v * v * gap * out + u * u * (3 - 2 * u) * p.st - u * u * v * gap * into,
        guess: true,
      });
    }
    return [...fill, p];
  });
}

/** Menempatkan kontur di kolom suku katanya, memakai batas waktu { start, end } dari penilai. */
export function alignContour(contour, segments) {
  const count = segments.length;
  const points = segments.flatMap(({ start, end }, part) => {
    const own = count === 1 ? contour.points : contour.points.filter((p) => p.t >= start && p.t < end);
    if (own.length < 4) return [];
    const first = own[0].t;
    const span = own[own.length - 1].t - first || 1;
    return fillGaps(own).map((p) => {
      const u = (p.t - first) / span;
      return { ...p, part, x: count === 1 ? u : (part + 0.06 + u * 0.88) / count };
    });
  });
  return { ...contour, points };
}

// Bentuk nada pada skala Chao 1-5, dipetakan ke semitone. Hanya pola, bukan rekaman.
const CHAO = { 1: [5, 5, 5], 2: [3, 3.6, 5], 3: [2, 1, 3.6], 4: [5, 3.4, 1] };

export function patternContour(tones) {
  const steps = 16;
  const points = [];
  tones.forEach((tone, index) => {
    const [a, b, c] = CHAO[tone];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const level = a * (1 - u) * (1 - 2 * u) + 4 * b * u * (1 - u) + c * u * (2 * u - 1);
      points.push({ x: (index + 0.06 + u * 0.88) / tones.length, st: (level - 3) * 2.4, part: index });
    }
  });
  return { points };
}
