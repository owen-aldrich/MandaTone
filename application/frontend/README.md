# Tone Tone: frontend

Antarmuka aplikasi MandaTone sesuai desain Figma "Tone Tone – Desain & Aset".
HTML, CSS, dan modul JavaScript biasa: tidak perlu Node atau proses build.

## Menjalankan

Lengkap dengan penilai nada (perlu PyTorch dan bobot `models/M1` atau `models/M2`):

```
.venv\Scripts\python application\backend\server.py
```

Hanya tampilan, tanpa instalasi apa pun (nada tidak bisa dinilai):

```
python application/frontend/serve.py
```

Buka http://localhost:5173. Mikrofon hanya diizinkan browser di `localhost` atau HTTPS.

## Model

| Model | Status |
|---|---|
| M1 | Bisa dipilih di Profil, dari `models/M1` |
| M2 lama | Bisa dipilih di Profil, dari `models/M2` |
| M2 | Dipakai, dari `models/M2_baru` (model bawaan) |

Kalau `models/M2_baru` tidak ada, aplikasi memakai M2 lama. Bobot M1 dan M2 lama diambil dengan `git lfs pull`; `models/M2_baru` belum ada di GitHub. Hasil pengujian M2 baru ada di `results/M2_baru`.

## Struktur

| Bagian | Isi |
|---|---|
| `css/tokens.css` | Warna dan font dari Figma |
| `js/main.js` | Perpindahan layar (`#/soal`, `#/hasil`, ...) |
| `js/screens/` | Satu berkas per layar |
| `js/audio.js`, `js/recorder-worklet.js` | Rekam, berhenti otomatis saat diam, WAV 16 kHz mono |
| `js/pitch.js` | Deteksi tinggi nada untuk grafik (bukan penilai) |
| `js/data.js` | Soal, tips, dan data contoh |
| `js/api.js` | Sambungan ke backend |
| `js/store.js` | Progres dan kalibrasi di `localStorage` |

`assets/audio` berisi rekaman penutur asli dari dataset proyek: 12 contoh Mode Soal dan 48 suara Pendengaran.

## Kontrak backend

Frontend memanggil alamat yang sama dengan halamannya. Balasan 404, 405, 501, atau 503
ditampilkan sebagai "model belum terhubung"; aplikasi tidak pernah mengarang nilai.

### `GET /api/models`

```json
{ "default": "M2", "models": [{ "id": "M1", "ready": true }, { "id": "M2 lama", "ready": true }, { "id": "M2", "ready": true }] }
```

### `POST /api/score`

Form multipart: `audio` (WAV 16 kHz mono) `target` (JSON), dan `model` (`M1`, `M2 lama`, atau `M2`; kosong berarti bawaan).

```json
[{ "hanzi": "你", "pinyin": "ní", "tone": 2 }, { "hanzi": "好", "pinyin": "hǎo", "tone": 3 }]
```

`tone` adalah nada yang diucapkan, setelah tone sandhi. Balasan, satu entri per suku kata dan berurutan:

```json
{ "model": "M1", "score": 85, "noisy": false, "syllables": [
  { "expected": 2, "predicted": 2, "correct": true, "confidence": 0.97 },
  { "expected": 3, "predicted": 2, "correct": false, "confidence": 0.81 } ] }
```

`score` 100 bila semua nada tepat; selain itu 75 + 20 × (nada tepat ÷ jumlah suku kata). `correct` bernilai `null` untuk nada ringan (`tone` 5), yang tidak dinilai. Bila Paraformer terpasang, balasan juga berisi `word`: `{ "status": "same" | "different" | "unsure", "heard": "你好" }`. Status `different` mengalikan nilai dengan 0,6, sehingga selalu di bawah 70. Status `unsure` tidak mengurangi nilai, karena satu suku kata sering tidak bisa dikenali dengan pasti. Model dilatih dengan satu suku kata per audio, jadi backend memotong ucapan berdasarkan energi suara. Potongan ini perkiraan; timestamp Paraformer akan lebih tepat.

### `POST /api/transcribe` (Paraformer)

Perlu `model.int8.onnx` dan `tokens.txt` di `models/paraformer` (tidak ada di GitHub), dari
https://huggingface.co/csukuangfj/sherpa-onnx-paraformer-zh-2023-09-14
Tanpa file itu, Mode Bebas nonaktif dan Mode Soal hanya menilai nada.

Form multipart: `audio`. Balasan:

```json
{ "text": "你好", "meaning": "", "too_fast": false, "syllables": [
  { "h": "你", "p": "nǐ", "tone": 3, "spoken": 2, "spokenPinyin": "ní" },
  { "h": "好", "p": "hǎo", "tone": 3, "spoken": 3, "spokenPinyin": "hǎo" } ] }
```

`meaning` boleh kosong. `too_fast` berarti di bawah 0,3 detik per suku kata; kalimatnya ditampilkan tetapi nadanya tidak dinilai, karena model dilatih dengan suku kata tunggal.

## Tampilan contoh

`#/hasil?contoh`, `#/bebas?contoh`, dan `#/progres?contoh` menampilkan data contoh yang diberi label "Contoh".