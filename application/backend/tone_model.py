"""Memuat M1/M2 dan menilai nada dari satu rekaman."""

import json
import os
import threading
from pathlib import Path

os.environ.setdefault("USE_TF", "0")

import numpy as np
import torch
from scipy.ndimage import uniform_filter
from scipy.signal import butter, istft, sosfiltfilt, stft
from transformers import AutoFeatureExtractor, AutoModelForAudioClassification

ROOT = Path(__file__).resolve().parents[2]
RATE = 16000
HOP = RATE // 100  # 10 ms
MARGIN = 1  # frame hening di tepi ucapan; 10 ms paling akurat pada data validation
NOISY_DB = 25  # di bawah ini rekaman dianggap bising; dipilih pada data validation
RUMBLE_FILTER = butter(4, 60, "highpass", fs=RATE, output="sos")
FILES = ("model.safetensors", "config.json", "preprocessor_config.json")
FOLDERS = {
    "M1": ROOT / "models" / "M1",
    "M2 lama": ROOT / "models" / "M2",
    "M2": ROOT / "models" / "M2_baru",  # 12 lapisan dilatih; bukti di results/M2_baru
}

_loaded = {}
_lock = threading.Lock()


class AudioError(ValueError):
    """Rekaman tidak bisa dinilai; pesannya ditampilkan ke pengguna."""


def is_ready(name):
    folder = FOLDERS[name]
    if not all((folder / file).is_file() for file in FILES):
        return False
    # Penunjuk Git LFS yang belum diunduh hanya sekitar 130 byte.
    return (folder / "model.safetensors").stat().st_size > 1_000_000


def default_model():
    """M2 baru; kalau bobotnya tidak ada, M2 lama bila hasil tuning merekomendasikannya."""
    if is_ready("M2"):
        return "M2"
    selection = ROOT / "results" / "M2" / "selection.json"
    if is_ready("M2 lama") and selection.is_file():
        if json.loads(selection.read_text(encoding="utf-8")).get("recommended_model") == "M2":
            return "M2 lama"
    return "M1"


def load(name):
    with _lock:
        if name not in _loaded:
            folder = FOLDERS[name]
            model = AutoModelForAudioClassification.from_pretrained(
                folder, local_files_only=True, use_safetensors=True)
            labels = {int(index): str(label) for index, label in model.config.id2label.items()}
            if any(labels.get(tone) != str(tone) for tone in (1, 2, 3, 4)):
                raise RuntimeError(f"Label model {name} tidak cocok dengan nada 1-4: {labels}")
            processor = AutoFeatureExtractor.from_pretrained(folder, local_files_only=True)
            device = "cuda" if torch.cuda.is_available() else "cpu"
            _loaded[name] = (model.to(device).eval(), processor, device)
        return _loaded[name]


def predict(name, audio):
    """Probabilitas kelas 0-5 untuk satu suku kata, dengan protokol yang sama seperti evaluasi."""
    model, processor, device = load(name)
    values = processor(audio, sampling_rate=RATE, return_tensors="pt").input_values
    with torch.inference_mode():
        return model(input_values=values.to(device)).logits[0].float().softmax(-1).cpu().numpy()


def envelope(audio):
    frames = audio[: len(audio) // HOP * HOP].reshape(-1, HOP)
    return np.sqrt((frames.astype(np.float64) ** 2).mean(axis=1))


def clean(audio):
    """Meredam noise tetap (kipas, AC, dengung listrik). Mengembalikan (audio, bising).

    Memakai spectral gating seperti noisereduce, dengan profil noise dari bagian paling pelan.
    Rekaman jernih tidak disentuh, karena peredaman justru menurunkan akurasi pada audio jernih.
    """
    level = envelope(audio)
    if len(level) < 10:
        return audio, False
    loud, quiet = np.quantile(level, 0.95), np.quantile(level, 0.1)
    if 20 * np.log10((loud + 1e-9) / (quiet + 1e-9)) >= NOISY_DB:
        return audio, False
    _, _, spectrum = stft(sosfiltfilt(RUMBLE_FILTER, audio), RATE, nperseg=512, noverlap=384)
    size = np.abs(spectrum)
    decibels, power = 20 * np.log10(size + 1e-8), (size ** 2).sum(axis=0)
    noise = decibels[:, power <= np.quantile(power, 0.2)]
    limit = noise.mean(axis=1) + 1.5 * noise.std(axis=1)
    mask = uniform_filter((decibels > limit[:, None]).astype(np.float32), (17, 7))
    cleaned = istft(spectrum * mask, RATE, nperseg=512, noverlap=384)[1]
    return cleaned[: len(audio)].astype(np.float32), True


def split_syllables(audio, count):
    """Batas (awal, akhir) tiap suku kata dalam sampel.

    Perkiraan dari energi suara: tepi hening dibuang, lalu titik potong dipilih di bagian
    paling pelan dengan panjang suku kata yang wajar. Timestamp ASR akan lebih tepat.
    """
    level = envelope(audio)
    if len(level) < 10 or level.max() < 0.005:
        raise AudioError("Suara belum terdengar. Dekatkan mikrofon, lalu coba lagi.")
    loud = np.flatnonzero(level > max(0.06 * level.max(), 2.5 * np.percentile(level, 5)))
    if len(loud) < 8 * count:
        raise AudioError("Ucapan terlalu pendek atau terlalu bising. Coba rekam ulang.")
    first, last = max(0, loud[0] - MARGIN), min(len(level), loud[-1] + 1 + MARGIN)
    if count == 1:
        return [(first * HOP, last * HOP)]

    smooth = np.convolve(level[first:last], np.ones(5) / 5, mode="same")
    smooth /= np.median(smooth)
    size, ideal = len(smooth), len(smooth) / count
    shortest = max(5, int(ideal * 0.4))
    # best[k][t]: biaya termurah bila potongan ke-k berada di frame t.
    best = np.full((count + 1, size + 1), np.inf)
    back = np.zeros((count + 1, size + 1), dtype=int)
    best[0][0] = 0
    for part in range(1, count + 1):
        for end in ([size] if part == count else range(part * shortest, size)):
            starts = np.arange(0, end - shortest + 1)
            if not len(starts):
                continue
            total = best[part - 1][starts] + 0.8 * np.log((end - starts) / ideal) ** 2
            choice = int(total.argmin())
            best[part][end] = total[choice] + (0 if part == count else smooth[end])
            back[part][end] = starts[choice]
    if not np.isfinite(best[count][size]):
        raise AudioError("Suku katanya belum terpisah jelas. Ucapkan sedikit lebih pelan.")
    cuts = [size]
    for part in range(count, 0, -1):
        cuts.append(back[part][cuts[-1]])
    cuts.reverse()
    return [((first + a) * HOP, (first + b) * HOP) for a, b in zip(cuts, cuts[1:])]


def grade(syllables):
    """100 bila semua nada tepat; selain itu 75 sampai di bawah 95, menurut banyaknya nada yang tepat."""
    judged = [s["correct"] for s in syllables if s["correct"] is not None]
    if not judged:
        raise AudioError("Kalimat ini hanya berisi nada ringan, jadi belum ada nada yang bisa dinilai.")
    right, total = sum(judged), len(judged)
    return 100 if right == total else round(75 + 20 * right / total)


def score(name, audio, tones):
    audio, noisy = clean(audio)
    syllables = []
    for tone, (start, end) in zip(tones, split_syllables(audio, len(tones))):
        chance = predict(name, audio[start:end])
        predicted = int(chance.argmax())
        syllables.append({
            "expected": tone, "predicted": predicted,
            # Nada ringan (5) tidak ada di data latih, jadi tidak dinilai.
            "correct": None if tone == 5 else predicted == tone,
            "confidence": round(float(chance[predicted]), 4),
            "start": round(start / RATE, 3), "end": round(end / RATE, 3),
        })
    return {"model": name, "score": grade(syllables), "noisy": noisy,
            "syllables": syllables}
