"""Mengenali kata yang diucapkan dengan Paraformer (ONNX, berjalan di CPU).

Paraformer dipakai untuk katanya saja. Ia cenderung memilih kata yang umum walaupun nadanya salah
(ní hào tetap dikenali sebagai 你好), jadi nada tetap dinilai oleh M1/M2.
"""

import re
import threading

import numpy as np

from tone_model import HOP, RATE, ROOT, AudioError, envelope

FOLDER = ROOT / "models" / "paraformer"
FILES = ("model.int8.onnx", "tokens.txt")
MAX_SYLLABLES = 20
# Detik per suku kata. M2 dilatih dengan suku kata tunggal, dan ketepatannya jatuh pada ucapan cepat.
SLOW_ENOUGH = 0.3
PADDING = np.zeros(RATE // 2, dtype=np.float32)

# Bunyi awal yang sering tertukar pada kata pendek; perbedaan ini tidak dianggap kata lain.
SIMILAR_INITIALS = [set(group.split()) for group in (
    "b p", "d t", "g k h", "j q x zh ch sh z c s r", "m n", "l n r", "f h", "_ w y")]

_recognizer = None
_lock = threading.Lock()


def is_ready():
    if not all((FOLDER / file).is_file() for file in FILES):
        return False
    try:
        import pypinyin  # noqa: F401
        import sherpa_onnx  # noqa: F401
    except ImportError:
        return False
    return True


def recognize(audio):
    """Teks yang terdengar, tanpa spasi."""
    global _recognizer
    with _lock:
        if _recognizer is None:
            import sherpa_onnx

            _recognizer = sherpa_onnx.OfflineRecognizer.from_paraformer(
                paraformer=str(FOLDER / FILES[0]), tokens=str(FOLDER / FILES[1]), num_threads=4)
        stream = _recognizer.create_stream()
        stream.accept_waveform(RATE, np.concatenate([PADDING, audio, PADDING]))
        _recognizer.decode_stream(stream)
        return re.sub(r"\s", "", stream.result.text)


def is_han(text):
    return bool(re.fullmatch("[\u4e00-\u9fff]+", text))


def plain(pinyin):
    """Pinyin tanpa nada, dengan v untuk ü."""
    from pypinyin.contrib.tone_convert import to_normal

    return to_normal(pinyin, v_to_u=False).replace("ü", "v")


def alike(first, second):
    """(bunyi awal mirip, bunyi akhir mirip) untuk dua suku kata tanpa nada."""
    from pypinyin.contrib.tone_convert import to_finals, to_initials

    a, b = (to_initials(s, strict=False) or "_" for s in (first, second))
    c, d = (re.sub("ng$", "n", to_finals(s, strict=False) or s)[-2:] for s in (first, second))
    return a == b or any(a in group and b in group for group in SIMILAR_INITIALS), c == d


def compare_word(audio, pinyins):
    """Membandingkan ucapan dengan soal: status same, different, atau unsure.

    Satu suku kata terlalu pendek untuk dikenali dengan pasti, jadi "different" hanya diberikan
    bila bunyinya jelas berbeda. Aturan ini diukur pada data train dan validation.
    """
    from pypinyin import lazy_pinyin

    heard, target = recognize(audio), [plain(p) for p in pinyins]
    if not is_han(heard):
        return {"status": "unsure", "heard": ""}
    got = [plain(p) for p in lazy_pinyin(heard)]
    if got == target:
        status = "same"
    elif len(got) != len(target):
        near = any(all(alike(g, t)) for g in got for t in target)
        status = "unsure" if near else "different"
    elif len(target) == 1:
        status = "unsure" if any(alike(got[0], target[0])) else "different"
    else:
        status = "unsure" if all(all(alike(g, t)) for g, t in zip(got, target)) else "different"
    return {"status": status, "heard": heard}


def spoken_tones(text, tones):
    """Nada yang diucapkan setelah tone sandhi: 不 dan 一, lalu dua nada 3 berurutan."""
    spoken = list(tones)
    for i, following in enumerate(tones[1:]):
        number = text[i + 1] in "一二三四五六七八九十零百" or (i and text[i - 1] in "第十期")
        if text[i] == "不" and tones[i] == 4 and following == 4:
            spoken[i] = 2
        elif text[i] == "一" and tones[i] == 1 and not number:
            spoken[i] = 2 if following == 4 else 4
        elif tones[i] == 3 and following == 3:
            spoken[i] = 2
    return spoken


def transcribe(audio):
    from pypinyin import Style, pinyin
    from pypinyin.contrib.tone_convert import to_tone

    level = envelope(audio)
    if len(level) < 10 or level.max() < 0.005:
        raise AudioError("Suara belum terdengar. Dekatkan mikrofon, lalu coba lagi.")
    text = recognize(audio)
    if not is_han(text):
        raise AudioError("Ucapan belum dikenali sebagai kalimat Mandarin. Coba ulangi lebih jelas.")
    if len(text) > MAX_SYLLABLES:
        raise AudioError(f"Kalimatnya terlalu panjang. Coba paling banyak {MAX_SYLLABLES} suku kata.")
    numbered = [p[0] for p in pinyin(text, style=Style.TONE3, neutral_tone_with_five=True)]
    tones = [int(p[-1]) for p in numbered]
    spoken = spoken_tones(text, tones)
    loud = np.flatnonzero(level > 0.06 * level.max())
    pace = (loud[-1] - loud[0] + 1) * HOP / RATE / len(text)
    return {
        "text": text, "meaning": "", "too_fast": bool(pace < SLOW_ENOUGH),
        "syllables": [{
            "h": h, "p": to_tone(p), "tone": tone, "spoken": said, "spokenPinyin": to_tone(p[:-1] + str(said)),
        } for h, p, tone, said in zip(text, numbered, tones, spoken)],
    }
