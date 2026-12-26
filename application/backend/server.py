"""Aplikasi Tone Tone lengkap: frontend dan penilai nada dalam satu alamat.

    .venv\\Scripts\\python application\\backend\\server.py [port]

Hanya bisa dibuka dari komputer ini. Rekaman diproses di memori dan tidak disimpan.
"""

import io
import json
import mimetypes
import sys
from pathlib import Path

import soundfile as sf
import uvicorn
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.staticfiles import StaticFiles

import speech
import tone_model

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"
MAX_BYTES = 2_000_000  # sekitar 60 detik WAV 16 kHz mono
MAX_SYLLABLES = 20

# Registry Windows kadang memberi tipe yang salah, sehingga browser menolak modul JavaScript.
for kind, suffix in (("text/javascript", ".js"), ("text/css", ".css"), ("image/webp", ".webp"), ("audio/wav", ".wav")):
    mimetypes.add_type(kind, suffix)

app = FastAPI(title="Tone Tone")


@app.get("/api/models")
def models():
    return {"default": tone_model.default_model(),
            "models": [{"id": name, "ready": tone_model.is_ready(name)} for name in tone_model.FOLDERS]}


def read_tones(target):
    try:
        items = json.loads(target)
        tones = [int(item["tone"]) for item in items]
    except (ValueError, TypeError, KeyError):
        raise HTTPException(422, "Daftar nada target tidak valid.") from None
    if not 1 <= len(tones) <= MAX_SYLLABLES or not set(tones) <= {1, 2, 3, 4, 5}:
        raise HTTPException(422, "Nada target harus 1 sampai 4, atau 5 untuk nada ringan.")
    return tones, [str(item.get("pinyin") or "") for item in items]


def read_audio(file):
    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Rekaman terlalu panjang.")
    try:
        audio, rate = sf.read(io.BytesIO(data), dtype="float32", always_2d=True)
    except sf.LibsndfileError:
        raise HTTPException(422, "Berkas audio tidak bisa dibaca.") from None
    if rate != tone_model.RATE:
        raise HTTPException(422, "Audio harus 16 kHz.")
    return audio.mean(axis=1)


@app.post("/api/score")
def score(audio: UploadFile = File(), target: str = Form(), model: str = Form("")):
    tones, pinyins = read_tones(target)
    name = model or tone_model.default_model()
    if name not in tone_model.FOLDERS:
        raise HTTPException(422, "Model tidak dikenal.")
    if not tone_model.is_ready(name):
        raise HTTPException(409, f"Model {name} belum tersedia di komputer ini. Pilih model lain di Profil.")
    try:
        samples = read_audio(audio)
        result = tone_model.score(name, samples, tones)
        if all(pinyins) and speech.is_ready():
            result["word"] = speech.compare_word(samples, pinyins)
            if result["word"]["status"] == "different":
                result["score"] = round(0.6 * result["score"])  # kata lain: selalu di bawah 70
        return result
    except tone_model.AudioError as error:
        raise HTTPException(422, str(error)) from None


@app.post("/api/transcribe")
def transcribe(audio: UploadFile = File()):
    if not speech.is_ready():
        raise HTTPException(501, "Pengenal ucapan (Paraformer) belum dipasang.")
    try:
        return speech.transcribe(read_audio(audio))
    except tone_model.AudioError as error:
        raise HTTPException(422, str(error)) from None


@app.middleware("http")
async def revalidate(request, call_next):
    response = await call_next(request)
    response.headers.setdefault("Cache-Control", "no-cache")
    return response


app.mount("/", StaticFiles(directory=FRONTEND, html=True))

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5173
    if tone_model.is_ready("M1"):
        print("Memuat model...")
        tone_model.load(tone_model.default_model())
        if speech.is_ready():
            speech.recognize(speech.PADDING)
    else:
        print("models/M1 belum lengkap. Jalankan `git lfs pull` supaya nada bisa dinilai.")
    print(f"Tone Tone: http://localhost:{port}  (Ctrl+C untuk berhenti)")
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")
