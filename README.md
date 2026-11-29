> **Update roadmap:** M2 menggabungkan augmentation + tuning lanjutan dari best M1. M3 tidak digunakan. Kode M2 disiapkan untuk GPU teman; belum ada eksperimen M2 yang dijalankan. [Panduan M2](docs/M2_GPU_GUIDE.md).

# MandaTone

## Model M1 dan dataset processed melalui Git LFS

Model terbaik M1 dan dataset processed sekarang disertakan dalam repository. File besar disimpan melalui [Git LFS](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-git-large-file-storage): `models/M1/model.safetensors` dan 9.078 WAV di `datasets/processed/audio/`. Konfigurasi, processor, dan train/validation/test CSV juga disertakan. Total file model+processed sekitar 757 MiB. CSV dipertahankan byte-for-byte agar hash M1/M2 tetap cocok lintas OS.

```powershell
git lfs install
git clone https://github.com/owen-aldrich/MandaTone.git
cd MandaTone
git lfs pull
```

Untuk checkout lama, gunakan `git pull` lalu `git lfs pull`. Pastikan Git LFS terpasang; Download ZIP biasa belum tentu menyertakan payload LFS. Model harus berupa safetensors sekitar 378 MB, bukan file pointer teks kecil. Notebook M2 memeriksa SHA model dan manifest sebelum training. Buat `.venv` sendiri sesuai panduan; folder `.venv` tidak dibagikan.

Dataset raw, pretrained lain pada `models/M0`, hasil model M2, dan checkpoint resume M1 di C tetap lokal. Test CSV/audio ikut tersimpan untuk kelengkapan, tetapi tidak digunakan untuk memilih model M2. Sumber processed: [MCAE-Monosyllable](https://osf.io/h3uem/), dengan label nada dari metadata sumber; model M1 diturunkan dari [Tone.me](https://huggingface.co/cge7/wav2vec2-base-version3). Ketentuan sumber tetap berlaku.

Bagian instruksi transfer manual/lokasi C di bawah merupakan catatan sebelumnya. Untuk perangkat teman, model M1 dan dataset processed kini dapat diambil melalui clone + Git LFS; path default notebook M2 sudah sesuai. [GitHub menjelaskan kuota LFS](https://docs.github.com/en/billing/concepts/product-billing/git-lfs); penggunaan download dihitung pada akun pemilik repository.

## Struktur project dan tahapan

```text
MandaTone/
├── notebooks/
│   ├── 01_model_setup.ipynb
│   ├── 02_data_preparation.ipynb
│   ├── 03_baseline.ipynb
│   ├── 04_fine_tuning.ipynb
│   ├── 05_model_optimization.ipynb
│   ├── 06_final_evaluation.ipynb
│   ├── 07_model_integration.ipynb
│   └── archive/
├── datasets/
│   ├── raw/
│   │   ├── MCAE-Monosyllable/
│   │   └── OMPAL-corpus/
│   └── processed/
├── models/
│   ├── M0/
│   │   ├── toneme-wav2vec2-base-version3/
│   │   └── paraformer-zh/
│   ├── M1/
│   └── M2/
├── results/
│   ├── M0/
│   ├── M1/
│   ├── M2/
│   ├── final_evaluation/
│   └── data_preparation/
├── docs/
├── application/
├── .venv/
├── requirements.txt
├── README.md
└── .gitignore
```

| Notebook | Tahapan | Status |
| --- | --- | --- |
| `01_model_setup.ipynb` | Pretrained Model Setup dan Pretrained Model Testing | Sudah dijalankan; hasil aktual dipertahankan |
| `02_data_preparation.ipynb` | Data Validation dan Data Preprocessing | Selesai; hasil audio dan CSV tersimpan |
| `03_baseline.ipynb` | Baseline Evaluation (M0) | Selesai pada validation set bersih; test set belum dievaluasi |
| `04_fine_tuning.ipynb` | Fine-Tuning (M1) | Selesai: CPU FP32, 10 epoch, checkpoint terbaik epoch 10; artefak pada C: |
| `05_model_optimization.ipynb` | M2: lanjutan M1 + augmentation + hyperparameter tuning | Kode siap direview; belum dijalankan |
| `06_final_evaluation.ipynb` | Final Evaluation model terpilih | Placeholder, belum dijalankan |
| `07_model_integration.ipynb` | Integrasi model terpilih dan Paraformer | Placeholder, belum dijalankan |

Akuisisi dataset dilakukan manual dan tidak memerlukan notebook. `datasets/processed/` berisi audio hasil preprocessing serta manifest train/validation/test yang disimpan sekali untuk semua eksperimen. `models/M1` berisi model terbaik; M2 belum dijalankan, dan folder aplikasi menunggu tahap berikutnya; `results/data_preparation` berisi laporan analisis/validation/preprocessing aktual, bukan metrik baseline atau hasil training.

Notebook 01 dan 02 dapat dijalankan dari root project maupun folder `notebooks`; kode menentukan root project sebelum membuka dataset/checkpoint. Output tersimpan berasal dari run aktual sebelum penataan folder, sehingga beberapa log lama masih menunjukkan lokasi checkpoint sebelumnya; kode pemuatannya sudah mengarah ke `models/M0/`.


### Catatan penataan struktur

Nama proyek adalah MandaTone; folder kerja pada laptop ini tetap `D:/Mandarin-APP` agar interpreter `.venv`, kernel Jupyter, dan checkpoint resume tidak terganggu. Notebook aktif sudah berurutan 01–07. Template lama tersimpan di `notebooks/archive/`, bukan dihapus.

`models/M0/` menampung model pretrained Tone.me dan Paraformer asli; `models/M1/` berisi best M1. Laporan validation/preprocessing dipertahankan di `results/data_preparation/`. Folder `docs` dan `application` tetap dipertahankan sebagai pendukung. `results/M2/` dan `results/final_evaluation/` masih kosong (placeholder), bukan hasil eksperimen.

Manifest `train.csv`, `validation.csv`, `test.csv`, audio processed, bobot model, dan hasil M0/M1 tidak ditulis ulang. Karena itu hash manifest untuk M1/M2 dan resume tetap sama. Kolom `source_audio_path` pada manifest/laporan lama adalah provenance run sebelum migrasi; untuk menelusuri raw, ubah prefix `datasets/MCAE-Monosyllable/` menjadi `datasets/raw/MCAE-Monosyllable/`. Kolom `audio_path` yang dipakai training tetap valid dan tidak berubah. Notebook 02 memiliki resolver kompatibilitas saat membaca laporan raw lama; manifest yang sudah tersedia diprioritaskan agar provenance/hash tidak berganti hanya karena pemindahan folder.

Output notebook dan path di laporan lama tetap merekam lokasi ketika run dilakukan. Kode aktif memakai lokasi baru; tidak perlu mengulang setup/testing, preprocessing, training, atau evaluasi untuk penataan ini.

## Instalasi library

Gunakan Python 3.10 atau lebih baru. Jalankan instalasi melalui terminal. Gunakan lingkungan `.venv` yang sama sebagai kernel Jupyter:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m ipykernel install --prefix .venv --name mandatone --display-name "Python (MandaTone)"
.\.venv\Scripts\python.exe -m notebook
```

- `torch`: memuat tensor dan struktur neural network.
- `torchaudio`: komponen audio yang digunakan FunASR; versinya harus cocok dengan PyTorch.
- `transformers`: memuat konfigurasi, processor audio, dan model.
- `huggingface_hub`: dependensi akses Hugging Face Hub.
- `safetensors`: membaca file bobot model.
- `funasr`: memuat Paraformer beserta frontend dan tokenizer. Dependensinya mencakup PyYAML untuk membaca konfigurasi YAML.
- `soundfile` dan `scipy`: dependensi FunASR yang juga digunakan untuk membaca satu audio WAV dan menyesuaikan sample rate di memori pada uji fungsi Tone.me.
- `pandas` dan `openpyxl`: membaca ground truth dari Excel dan menampilkan tabel hasil smoke testing.
- `matplotlib`: tersedia untuk visualisasi hasil analisis/evaluasi saat diperlukan.
- `scikit-learn`: menghitung Accuracy, Macro Precision/Recall/F1, classification report, dan confusion matrix pada baseline.

NumPy dan UMAP dikunci pada versi yang kompatibel dengan lingkungan setup. Notebook menonaktifkan backend TensorFlow opsional pada Transformers karena kedua model menggunakan PyTorch.

Pilih kernel **Python (MandaTone)**. Pada workspace ini, `.venv` memanfaatkan paket PyTorch/Transformers yang sudah terpasang melalui `--system-site-packages`, lalu menambahkan FunASR di dalam project.

Notebook memilih `cuda` jika `torch.cuda.is_available()` bernilai `True`; selain itu memakai `cpu`. GPU pada komputer ini adalah RTX 3050 Laptop 6 GB, tetapi instalasi PyTorch saat setup ini masih `2.11.0+cpu`. Agar GPU digunakan, pasang ulang pasangan PyTorch dan torchaudio yang mendukung CUDA sesuai driver, mengikuti [pemilih instalasi resmi PyTorch](https://pytorch.org/get-started/locally/). Setelah itu restart kernel dan periksa `torch.cuda.is_available()`. Pemeriksaan pemuatan model bisa dilakukan di CPU; instalasi CUDA terpisah dari download checkpoint.

## Model Tone.me lokal

Pada workspace pengembangan, file model sudah tersedia di `models/M0/toneme-wav2vec2-base-version3/`:

- `model.safetensors`: bobot checkpoint.
- `config.json`: arsitektur dan label output.
- `preprocessor_config.json`: pengaturan processor audio.
- `README.md`: model card asli.

Sumber: [cge7/wav2vec2-base-version3](https://huggingface.co/cge7/wav2vec2-base-version3), revisi `80bcaaa38d30bc6160bb5737442d36745e61f841`.

Checkpoint adalah bobot model yang disimpan. File tersebut diperlukan untuk menggunakan pretrained model, tetapi **tidak perlu diunduh ulang setiap kali notebook dijalankan**. Download hanya diperlukan jika file lokal belum ada, hilang, rusak, atau sengaja ingin menggunakan revisi lain.

Notebook `notebooks/01_model_setup.ipynb` langsung membaca model lokal menggunakan `local_files_only=True`. Jalankan notebook dari folder project. Bagian A memuat model dan processor, memeriksa kecocokan bobot, lalu menampilkan informasi model dan menguji delapan audio pada Tone.me. Tidak ada instalasi, download, evaluasi seluruh dataset, atau fine-tuning di dalam notebook.

### Uji audio Tone.me

Bagian A menguji delapan sampel dari `datasets/raw/MCAE-Monosyllable/Audio files/neutral/`: `101001`, `401001`, `102006`, `402003`, `103004`, `403002`, `104002`, dan `404002` (semuanya `.wav`). Sampel mewakili nada 1–4 dari penutur 1 dan 4. Filename, pinyin, ground truth, penutur, serta ekspresi dibaca langsung dari metadata Excel; tidak ada penentuan ground truth berdasarkan prediksi model.

WAV sampel adalah PCM 16-bit, mono, 48 kHz. Kode membaca audio sebagai float32 dan menyesuaikan sample rate ke 16 kHz pada salinan di memori sebelum processor dan model dipanggil. File WAV asli tidak ditulis ulang dan durasi tidak dipotong.

Pemeriksaan memastikan output tiap sampel berbentuk `(1, 6)` dan tidak mengandung NaN/infinity. Notebook menampilkan filename, pinyin, ground truth, predicted tone, label checkpoint, dan confidence softmax. Confidence dihitung dari seluruh enam kelas dan belum tentu terkalibrasi. Fingerprint SHA-256 seluruh parameter dan buffer dibandingkan sebelum/sesudah inference. Tidak dihitung accuracy/F1/confusion matrix dari sampel kecil ini; ini bukan baseline M0.

### Mapping label Tone.me

Pemetaan ditelusuri pada [kode training pembuat Tone.me](https://github.com/tone-me/tone-me/blob/3349ccd72e9dacbd12cd351c9d0d6e61abb5aa54/model/train_data.py#L42-L54) dan [contoh inference untuk checkpoint yang sama](https://github.com/tone-me/tone-me/blob/3349ccd72e9dacbd12cd351c9d0d6e61abb5aa54/model/outside.py). Indeks/label 1–4 mewakili nada 1–4, 5 adalah nada netral, dan 0 adalah kelas cadangan untuk penomoran. Prediksi kelas 0 tidak dipaksakan menjadi nada, dan kelas 5 tidak dibuang. Tidak ada perubahan pada classifier atau konfigurasi pretrained. Ekspresi neutral MCAE tidak sama dengan nada netral.

## Model Paraformer-zh lokal

Model kedua dimuat pada bagian B dalam notebook yang sama. Folder `models/M0/paraformer-zh/` berisi:

- `model.pt`: bobot pretrained.
- `config.yaml`: konfigurasi model dan frontend audio.
- `configuration.json`: pemetaan file untuk loader FunASR.
- `tokens.json` dan `seg_dict`: vocabulary dan informasi tokenizer.
- `am.mvn`: statistik normalisasi fitur audio.
- `README.md`: model card asli.

Sumber: [funasr/paraformer-zh](https://huggingface.co/funasr/paraformer-zh), revisi `d7811ee3ac581fbcfdeb37c98c6ba674028433dc`. Bobot sekitar 880,5 MB, dan seluruh file yang digunakan sekitar 889 MB. Model dimuat melalui FunASR menggunakan path lokal dan `disable_update=True`.

Bagian Paraformer menampilkan ringkasan encoder/decoder, jumlah parameter, input mono 16 kHz, dan ukuran vocabulary. Jalur timestamp diperiksa pada implementasi FunASR 1.4.29 dan konfigurasi `CharTokenizer`, lalu diuji menggunakan audio kalimat lokal dengan `pred_timestamp=True`.

### Uji audio Paraformer

Bagian B menguji tiga audio native OMPAL: `00100101.wav`, `00100102.wav`, dan `00100103.wav` di `datasets/raw/OMPAL-corpus/wav/SPEAKER01001/`. Teks referensi dibaca dari `native_scores.json`. Audio asli adalah PCM 16-bit, mono, 16 kHz. Tidak ada audio atau checkpoint tambahan yang diunduh.

Notebook menampilkan transkripsi Hanzi, teks referensi, jumlah Hanzi dan timestamp, timestamp mentah, serta tabel karakter-waktu jika jumlahnya cocok. Format timestamp adalah `[start_ms, end_ms]` dalam milidetik relatif terhadap awal audio; pembagian dengan 1.000 menghasilkan detik. Pemeriksaan mencakup jumlah pasangan, urutan/rentang waktu, serta fingerprint parameter/buffer sebelum dan sesudah inference. Batas waktu ketat diperiksa terpisah dari toleransi 100 ms terhadap durasi audio. Selisih aktual ditampilkan dan timestamp tidak dikoreksi atau dipotong. Ini pemeriksaan bentuk dan konsistensi keluaran, bukan validasi ketepatan alignment akustik. Teks campuran bahasa dapat mempunyai unit token/kata berbeda.

### Hasil smoke testing lokal

Pengujian berjalan di CPU dengan checkpoint lokal. Seluruh forward pass Tone.me menghasilkan logits finite berukuran `(1, 6)`.

| Audio MCAE | Pinyin | Ground truth | Predicted tone | Confidence softmax |
| --- | --- | ---: | ---: | ---: |
| 101001.wav | a | 1 | 2 | 0,8541 |
| 401001.wav | a | 1 | 2 | 0,8046 |
| 102006.wav | ü | 2 | 2 | 0,9669 |
| 402003.wav | e | 2 | 2 | 0,9646 |
| 103004.wav | i | 3 | 2 | 0,9312 |
| 403002.wav | o | 3 | 3 | 0,8510 |
| 104002.wav | o | 4 | 4 | 0,9507 |
| 404002.wav | o | 4 | 4 | 0,9735 |

Prediksi yang berbeda dengan ground truth dipertahankan apa adanya. Hasil delapan sampel ini tidak digunakan untuk menyimpulkan akurasi atau performa baseline.

| Audio OMPAL | Transkripsi Paraformer aktual | Jumlah Hanzi/timestamp | Durasi WAV | Akhir timestamp | Melebihi durasi |
| --- | --- | ---: | ---: | ---: | ---: |
| 00100101.wav | 他 们 都 很 忙 | 5 / 5 | 2.500 ms | 2.580 ms | 80 ms |
| 00100102.wav | 我 家 有 四 口 人 | 6 / 6 | 2.600 ms | 2.639 ms | 39 ms |
| 00100103.wav | 爸 爸 妈 妈 哥 哥 和 我 | 8 / 8 | 2.700 ms | 2.760 ms | 60 ms |

Jumlah timestamp cocok dengan jumlah Hanzi dan intervalnya terurut pada tiga sampel. Namun, akhir timestamp melewati durasi WAV sebesar 39–80 ms. Dengan demikian dukungan timestamp per karakter berhasil diamati, sementara ketepatan alignment dan penanganan batas audio masih perlu diperiksa pada tahap integrasi mendatang; hasil ini tidak membuktikan segmentasi presisi. Contoh timestamp pertama `00100101.wav`: karakter `他` pada `[1109, 1170]` ms, yaitu mulai 1,109 detik dan berakhir 1,170 detik.

Fingerprint parameter/buffer kedua model sebelum dan sesudah inference tetap sama. SHA-256 kedua file checkpoint, metadata MCAE, dan sebelas file audio uji juga tidak berubah.

Kedua model diuji terpisah. Tidak ada keluaran Paraformer yang diteruskan ke Tone.me. Pretrained Model Testing telah selesai. `notebooks/02_data_preparation.ipynb` berisi Data Validation dan Data Preprocessing; tahap setup/testing tidak menjalankan preprocessing, splitting, baseline, fine-tuning, augmentation, tuning, atau integrasi. Data Preprocessing yang kemudian disetujui dikerjakan terpisah di bagian B notebook 02.

Paraformer tidak di-fine-tune. Tidak ada model tambahan VAD, punctuation, speaker diarization, atau NLLB yang diunduh pada tahap ini.

## Dataset utama: MCAE-Monosyllable, ekspresi netral

MCAE-Monosyllable menggantikan Tone Perfect sebagai dataset utama untuk eksperimen klasifikasi nada. Sumber dataset: [OSF MCAE-Monosyllable](https://osf.io/h3uem/).

File lokal MCAE berada di `datasets/raw/MCAE-Monosyllable/`, terpisah dari OMPAL:

```text
datasets/
├── MCAE-Monosyllable/
│   ├── Audio files/
│   ├── raw data/
│   ├── corpus information.xlsx
│   └── Files description.txt
└── OMPAL-corpus/
```

Isi folder MCAE:

- `Audio files/`: rekaman audio asli per suku kata, termasuk seluruh kategori emosi.
- `corpus information.xlsx`: metadata utama, termasuk nama audio, label nada, penutur, pinyin, emosi tervalidasi, dan fitur akustik.
- `Files description.txt`: dokumentasi struktur dan penamaan dataset; baca sebelum analisis.
- `raw data/tone and pinyin information.xlsx`: referensi tambahan nada, pinyin, dan contoh Hanzi.

### Kriteria subset eksperimen

- Pilih audio yang **awalnya direkam berekspresi neutral**, ditandai kode `01`, `02`, `03`, atau `04` pada digit kedua–ketiga `filename` sesuai `Files description.txt`, dan dikonfirmasi melalui kolom `original recording emotion type`.
- Audio tersebut juga harus memiliki `emotioncode = neutral` setelah validasi emosi.
- Gunakan kolom `tone` sebagai ground truth dengan nilai 1, 2, 3, atau 4.
- Sertakan seluruh enam penutur melalui kolom `actress`, selama datanya lolos validasi.
- Cocokkan `filename` dengan nama audio. Jangan mengambil label nada dari kode emosi pada nama file.

Ekspresi netral adalah keadaan emosi penutur, bukan nada kelima. Audio berekspresi netral tetap mencakup nada 1 sampai 4. Pemilihan ini bertujuan memfokuskan eksperimen pada karakteristik nada tanpa tambahan variasi emosional.

Filtering dilakukan di Python pada metadata dengan menggabungkan kedua kondisi neutral dan syarat `tone` 1–4. Data Filtering ini termasuk Data Preprocessing, tetapi pada pemeriksaan saat ini pemilihan hanya dilakukan di memori; tidak ada audio yang dikonversi atau dipindahkan. File audio emosional tetap berada di folder asli dan tidak dihapus. Subset yang memenuhi kriteria dan lolos Data Validation menjadi dasar training, validation, dan testing; pembagian data belum dilakukan.

### Hasil pemeriksaan lokal

Pembacaan metadata lokal dengan Python menemukan 18.089 baris data dan 18.089 file WAV. Filter **awalnya direkam neutral dan dinilai neutral**, dengan label nada 1–4, menghasilkan **9.081 kandidat audio dari enam penutur**; seluruh audio yang terpilih ditemukan di disk.

Angka 9.425 merupakan jumlah baris dengan `emotioncode = neutral` dan nada 1–4 tanpa syarat ekspresi rekaman awal. Sebanyak 344 di antaranya awalnya direkam dengan ekspresi lain, sehingga tidak termasuk kriteria gabungan yang dipilih untuk penelitian ini. Jumlah 9.081 masih merupakan kandidat sebelum validasi kualitas dan label.

| Label nada | Jumlah audio netral |
| --- | ---: |
| 1 | 2.500 |
| 2 | 1.945 |
| 3 | 2.460 |
| 4 | 2.176 |
| Total | 9.081 |

Ini merupakan pemeriksaan metadata dan keberadaan file, bukan hasil evaluasi model atau validasi kebenaran pengucapan nada. Validasi emosi oleh manusia juga tidak otomatis menjamin ketepatan pengucapan nada. Format audio, kualitas waveform, dan konsistensi label diperiksa pada bagian Data Validation.

Catatan untuk Data Validation: `101006.wav` memiliki `tone = 2` dan pinyin `ü` pada metadata utama; tabel referensi nada/pinyin juga mencantumkan nada 2. Namun, kode rekaman `01` dan kolom `original recording emotion type` menunjukkan `Neutral first tone`. Ketidaksesuaian informasi ini perlu ditelusuri, tanpa otomatis mengganti label atau menghapus audio. Ground truth yang dibaca untuk saat ini tetap kolom `tone`; distribusi di atas memasukkan entri tersebut sebagai nada 2.

### Roadmap aktif: optimasi aplikasi

Roadmap terbaru menggantikan ablation study: **M0 ? M1 ? M2 (augmentation + tuning) ? Final Evaluation ? Integration**. M3 tidak digunakan. M2 dimulai dari **best checkpoint M1**, bukan pretrained asli; tidak mengulang M1. Notebook lama 05/06 tetap menjadi arsip. Laporan M0/M1 dipertahankan sebagai hasil historis, tanpa ablation formal baru.

| Tahap | Bobot awal | Tujuan |
| --- | --- | --- |
| M0 | Pretrained asli | Baseline validation, selesai |
| M1 | Pretrained asli | Partial fine-tuning, selesai |
| M2 | Best M1 (`models/M1`) | Noise augmentation + tuning lanjutan pada GPU teman |
| Final Evaluation | Model terpilih | Generalisasi clean/noisy test; belum dijalankan |
| Integration | Model terpilih + Paraformer | Aplikasi; belum dijalankan |

M1 memakai batch 8. Kandidat M2: learning rate 5e-6/1e-5/3e-5, batch 4/8/16, weight decay 0.01/0.05/0.1. Enam kombinasi terencana, maksimal 6 epoch/trial, early stopping patience 3; maksimum 36 epoch total. Tiap trial memuat M1 yang sama dengan optimizer baru; hanya resume trial sendiri yang diperbolehkan. Parameter lain tetap sesuai partial freeze M1. Dynamic padding per batch, tidak ada truncation permanen. OOM dicatat tanpa perubahan hyperparameter otomatis.

Augmentation: semua 6.093 clean train dipertahankan ditambah 6.093 varian noisy per epoch, on-the-fly. Noise putih/pink sintetis, SNR 10/15/20/25 dB; ini pendekatan awal, belum mewakili semua lingkungan nyata. Tidak ada pitch shifting. Validation clean asli tidak diubah; salinan validation noisy konsisten 15 dB dipakai sebagai robustness check. Test tidak digunakan untuk tuning. Clean Macro F1 menentukan best M2; best M1 tetap cadangan bila M2 tidak membaik. Tidak ada hasil M2 yang tersedia sekarang.

Notebook M2: `notebooks/05_model_optimization.ipynb`. Seluruh kode augmentasi, tuning, training, evaluasi, dan resume berada langsung dalam cell notebook; tidak ada file Python pendukung. Flag `RUN_OPTIMIZATION=False`, `RUN_PREVIEW=False`; notebook belum dieksekusi. Panduan lengkap CUDA, daftar kiriman, struktur output, dan resume: [docs/M2_GPU_GUIDE.md](docs/M2_GPU_GUIDE.md). Model M1 dan processed dataset ikut GitHub melalui Git LFS; raw/pretrained lain/checkpoint resume tetap lokal. Jangan kirim `.venv`.

Mapping enam label output Tone.me telah ditelusuri melalui kode pembuat model seperti dijelaskan di atas. Evaluasi M0 seluruh dataset belum dijalankan dan tidak ada perubahan pada classifier atau konfigurasi pretrained.

Paraformer-zh tidak digunakan untuk segmentasi dataset ini karena audio sudah per suku kata. Paraformer tetap disiapkan untuk transkripsi dan timestamp rekaman pengguna pada tahap integrasi aplikasi.

## Data Validation MCAE

Bagian A `notebooks/02_data_preparation.ipynb` memeriksa metadata keseluruhan dan mendekode seluruh 18.089 WAV. Screening kualitas difokuskan pada 9.081 kandidat penelitian. Tidak ada penghapusan, perbaikan metadata, normalisasi, trimming, resampling, splitting, atau perubahan dataset asli.

| Pemeriksaan | Hasil aktual |
| --- | --- |
| Missing values pada kolom penting | 0 setelah pembacaan teks Excel diperiksa |
| Duplikasi baris metadata/filename | 0 |
| Audio hilang atau tanpa metadata | 0 |
| File kosong, gagal decode, frame tidak sesuai, NaN/infinity | 0 dari 18.089 WAV |
| Label di luar nada 1–4 / ID penutur di luar 1–6 | 0 |
| Perbedaan nada metadata dengan tabel referensi kandidat | 0 |
| Perbedaan durasi metadata > 1 ms | 0 |
| Audio identik | 1 pasangan; identik pada byte file dan waveform |
| Audio seluruhnya hening / level rendah / proporsi atau tepi silence berlebih | 0 kandidat menurut ambang screening |
| Indikasi clipping | 5 kandidat, memerlukan tinjauan |
| Durasi di luar ambang tinjauan | 23 kandidat, semuanya panjang 1,507–1,909 detik |

### Temuan yang perlu diputuskan

- `602282.wav` dan `603282.wav` merupakan audio identik, sama-sama penutur 6 dan pinyin `zhei`, tetapi berlabel nada 2 dan 3. Ini konflik label pada waveform yang sama; hash tidak menentukan label mana yang benar. Keduanya masih disimpan.
- `101006.wav` memiliki nada 2 di metadata utama dan tabel referensi, sedangkan informasi rekaman awal menyebut first tone. Ground truth belum diubah atau digantikan dengan kode filename; perlu konfirmasi pengucapan sebelum mengambil keputusan penanganan.
- Indikasi clipping: `103139.wav`, `304112.wav`, `404339.wav`, `603195.wav`, `603210.wav`. Run near-full-scale hanya 3–6 sampel, sehingga flag ini tidak otomatis berarti audio harus dibuang.
- Sebanyak 23 kandidat berdurasi lebih dari 1,50 detik ditandai untuk ditinjau. Tidak ada kandidat kurang dari 0,15 detik. Durasi panjang sendiri belum membuktikan audio invalid.

Total terdapat 31 filename kandidat unik dalam daftar temuan. Flag clipping/durasi mencakup 28 kandidat; angka ini tidak mencakup pasangan duplikat berlabel konflik dan catatan `101006.wav`. Seluruh kandidat **tetap 9.081 sebelum dan sesudah validation**. Pada waktu validation belum ada jumlah sesudah preprocessing; hasil tahap berikutnya kini dijelaskan pada bagian Data Preprocessing di bawah.

### Pembacaan pinyin dan ambang screening

Pembacaan pandas default sempat menafsirkan pinyin literal `nan` sebagai missing. Pemeriksaan sel Excel asli mengonfirmasi 48 baris berisi teks `nan`, termasuk 23 kandidat penelitian; nilai itu bukan sel kosong. Validation menggunakan `keep_default_na=False` dan tetap memeriksa nilai kosong/NA secara eksplisit. Ini penyesuaian parser, bukan pengisian atau perbaikan metadata sumber. Pembacaan CSV pada tahap berikutnya juga harus mempertahankan pinyin tersebut.

Ambang yang digunakan bersifat heuristik dan dicatat di notebook/JSON: RMS frame 20 ms <= -50 dBFS untuk silence, rasio frame silence >= 50%, silence awal/akhir >= 0,30 detik, RMS keseluruhan < -40 dBFS, dan durasi tinjauan < 0,15 atau > 1,50 detik. Near-full-scale adalah amplitudo absolut >= 0,999; flag clipping risk muncul bila proporsi >= 0,1% atau run >= 3 sampel. Semua flag merupakan kandidat tinjauan, bukan keputusan eksklusi atau bukti kesalahan nada.

### Laporan yang disimpan

- `results/data_preparation/data_validation_audio_checks.csv`: satu baris per WAV, path relatif terhadap root, integritas, hash file/waveform, dan screening kualitas kandidat.
- `results/data_preparation/data_validation_findings.csv`: 35 baris temuan untuk 31 filename unik; satu file dapat memiliki beberapa kategori temuan.
- `results/data_preparation/data_validation_summary.json`: ringkasan jumlah, ambang, konflik label, dan status bahwa preprocessing belum dimulai.

Laporan sudah diuji baca ulang tanpa bergantung pada variabel notebook lain. Data asli dipertahankan. Preprocessing kemudian dijalankan setelah instruksi persetujuan pengguna, dengan kebijakan konservatif yang dicatat pada bagian berikutnya. Laporan validation asli tetap dipertahankan sebagai rekaman hasil sebelum penanganan.

## Hasil Data Preprocessing

Bagian B `notebooks/02_data_preparation.ipynb` sudah dijalankan secara mandiri, membaca metadata dan laporan validation tersimpan tanpa mengulang validation. Dataset asli tetap utuh. Tidak ada baseline, fine-tuning, augmentation, atau hyperparameter tuning yang dijalankan.

### Kebijakan penanganan temuan

- `602282.wav` dan `603282.wav` tidak dimasukkan ke processed karena waveform identik dengan label nada 2/3 yang konflik. Keduanya tetap tersedia di sumber untuk ditinjau.
- `101006.wav` tidak dimasukkan sementara karena informasi nada rekaman awal masih belum terselesaikan. Metadata utama/reference tetap berlabel 2, tidak diganti mengikuti filename. Pengecualian ini konservatif dan bukan kesimpulan bahwa label 2 pasti salah.
- Lima indikasi clipping singkat dan 23 durasi panjang tetap dipertahankan dengan `validation_flags`. Flag heuristik saja belum membuktikan audio tidak layak. Tidak ada declipping, denoise, atau pemotongan otomatis.
- Pinyin literal `nan` dipertahankan, termasuk seluruh 23 rekaman terkait dalam data retained.

| Tahap | Jumlah audio |
| --- | ---: |
| Sumber keseluruhan | 18.089 |
| Kandidat awal sesuai kedua kondisi neutral dan tone 1?4 | 9.081 |
| Dikecualikan sementara dari artefak processed | 3 |
| Audio processed tersimpan | 9.078 |

### Format audio dan durasi

Semua 9.078 audio retained diresample dari 48 kHz ke **16 kHz**, sesuai processor Tone.me. Seluruh sumber sudah mono, sehingga tidak ada konversi stereo-ke-mono yang diperlukan. Hasil disimpan sebagai **WAV FLOAT (float32)** di `datasets/processed/audio/`. Float32 menghindari kuantisasi/clamping baru ke PCM16 setelah resampling. Peak maksimum output aktual adalah 1,088514 akibat rekonstruksi filter; nilai tersebut dipertahankan, tidak dinormalisasi atau dipotong.

Setiap output dibaca ulang dan dibandingkan dengan array hasil resampling. Jumlah frame harus sesuai pembulatan resampling; selisih durasi maksimal dibatasi satu sampel output. Tidak ada trimming, truncation, atau padding permanen. **Dynamic padding mengikuti audio terpanjang dalam batch nanti saat training**, bukan disimpan ke WAV. Truncation saat ini tidak diterapkan.

### Speaker-based split yang dipertahankan untuk semua eksperimen

Alokasi ditetapkan langsung sesuai keputusan penelitian: train penutur 1, 3, 5, 6; validation penutur 2; test penutur 4. Kode cukup menandai baris menggunakan `actress.isin(...)`, tanpa pencarian kombinasi atau skor alokasi. Jumlah audio mengikuti ukuran kelompok penutur, tidak dipaksa tepat 70/15/15. Pembagian dan CSV yang sudah tersimpan tetap dipertahankan.

| Split | Penutur | Audio | Nada 1 | Nada 2 | Nada 3 | Nada 4 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Train | 1, 3, 5, 6 | 6.093 | 1.678 | 1.273 | 1.630 | 1.512 |
| Validation | 2 | 1.444 | 403 | 287 | 411 | 343 |
| Test | 4 | 1.541 | 419 | 383 | 418 | 321 |
| Total | 6 penutur terpisah | 9.078 | 2.500 | 1.943 | 2.459 | 2.176 |

Proporsi nada (%) per split:

| Split | Nada 1 | Nada 2 | Nada 3 | Nada 4 |
| --- | ---: | ---: | ---: | ---: |
| Train | 27,54 | 20,89 | 26,75 | 24,82 |
| Validation | 27,91 | 19,88 | 28,46 | 23,75 |
| Test | 27,19 | 24,85 | 27,13 | 20,83 |

Seluruh split memiliki keempat nada. Tidak ada tumpang tindih penutur, filename/path, maupun waveform identik antarsplit. Validasi/test masing-masing hanya mewakili satu penutur, sehingga evaluasi nanti tetap sensitif pada identitas tersebut; split ini tidak membuktikan generalisasi pada semua penutur baru.

### Artefak mandiri dan penggunaan kembali

```text
datasets/processed/
??? audio/                 # 9.078 WAV mono 16 kHz float32
??? train.csv              # 6.093 baris
??? validation.csv         # 1.444 baris
??? test.csv               # 1.541 baris
```

Kolom wajib `audio_path`, `tone`, `speaker`, dan `pinyin` tersedia di setiap CSV. Kolom tambahan mencatat filename, path sumber, durasi, peak, sample rate/channel, split, validation flags, dan hash waveform processed. `audio_path` serta `source_audio_path` relatif terhadap root project, sehingga bisa dipindahkan bersama folder project.

Notebook 04-07 masih mempunyai loader manifest untuk tahap berikutnya, tanpa training/evaluasi yang dijalankan. Notebook 03 sudah berisi baseline dan hanya membaca `validation.csv` sesuai cakupan tugas M0 saat ini. File hasil preprocessing dapat dimuat pada proses Python baru tanpa variabel Data Preparation. Gunakan `pd.read_csv(..., keep_default_na=False)` agar pinyin `nan` tidak menjadi missing. Ketika membaca waveform, gabungkan `PROJECT_DIR / row.audio_path`.

Manifest yang sama dipertahankan untuk M0, M1, M2, serta evaluasi akhir; jangan membuat split baru pada tiap notebook. Augmentasi training nantinya hanya pada train set, tuning memakai validation set, dan test set untuk evaluasi akhir. Kode preprocessing menolak menimpa audio berbeda atau manifest dengan isi berbeda agar split tidak berubah diam-diam.

Laporan aktual:

- `results/data_preparation/data_preprocessing_exclusions.csv`: tiga pengecualian dengan alasan, label, penutur, dan pinyin.
- `results/data_preparation/data_preprocessing_split_distribution.csv`: jumlah/persentase nada per split.
- `results/data_preparation/data_preprocessing_summary.json`: kebijakan, perubahan jumlah, format output, alokasi penutur, dan hasil pemeriksaan overlap.

Seluruh file sumber diverifikasi terhadap SHA-256 hasil validation ketika dibaca. Inventaris ukuran/mtime seluruh sumber dan hash metadata diperiksa tidak berubah. Hasil validation dan notebook model dipertahankan. Bagian Data Understanding telah dihapus dari notebook agar alur lebih ringkas. Hasil preprocessing digunakan pada baseline M0 berikut tanpa memproses ulang data.

## Baseline M0 - validation set bersih

`notebooks/03_baseline.ipynb` mengevaluasi pretrained Tone.me asli pada seluruh **1.444 audio validation dari penutur 2**, hanya dengan membaca `validation.csv`. Train, test set, dan OMPAL tidak digunakan. Tidak ada augmentation, preprocessing ulang, classifier baru, optimizer, atau pembaruan bobot.

Audio mono 16 kHz dibaca dari hasil preprocessing dan dinormalisasi oleh processor asli. Inference memakai satu audio per langkah agar hasil tidak dipengaruhi padding rekaman lain; tidak ada truncation. Ini konfigurasi inference, bukan perubahan batch size training M1/M2. Evaluasi berjalan di CPU.

Mapping 1-4 adalah nada utama, 5 nada netral, dan 0 cadangan. Argmax tetap memakai enam output asli. Prediksi 0/5, jika ada, dihitung salah terhadap ground truth 1-4; tidak dipaksa menjadi kelas lain. Pada run ini tidak ada prediksi 0/5. Macro metrics dihitung untuk label 1-4, dan confusion matrix mempunyai empat baris ground truth dengan enam kolom prediksi agar semua audio terhitung.

| Metrik | Hasil validation M0 |
| --- | ---: |
| Accuracy | 64,89% |
| Macro Precision | 76,41% |
| Macro Recall | 68,56% |
| Macro F1 | 63,20% |

| Nada | Precision | Recall | F1 | Support |
| --- | ---: | ---: | ---: | ---: |
| 1 | 99,29% | 68,98% | 81,41% | 403 |
| 2 | 39,07% | 99,65% | 56,13% | 287 |
| 3 | 79,27% | 15,82% | 26,37% | 411 |
| 4 | 88,00% | 89,80% | 88,89% | 343 |

Performa awal belum merata antar nada. Nada 4 mempunyai F1 tertinggi (88,89%); nada 3 paling lemah dengan recall 15,82% dan F1 26,37%. Nada 2 memiliki recall tertinggi, tetapi model memprediksinya 732 kali padahal ground truth nada 2 hanya 287 audio, sehingga precision-nya rendah. Pertukaran terbesar adalah **nada 3 menjadi nada 2: 305 dari 411 audio nada 3 (74,21%)**; pertukaran nada 1 menjadi 2 juga terjadi pada 122 audio.

Contoh kesalahan aktual: `201366.wav` (pinyin `ca`, nada 1 menjadi 2, confidence 0,969476), `203225.wav` (`hen`, nada 3 menjadi 2, confidence 0,968236), dan `204201.wav` (`kei`, nada 4 menjadi 2, confidence 0,927796). Confidence tinggi belum menjamin prediksi benar. Semua contoh dan kesalahan tetap disimpan tanpa mengubah label.

Perhatian fine-tuning berikutnya adalah meningkatkan pengenalan nada 3 dan mengurangi kecenderungan memilih nada 2 sambil mempertahankan performa kelas lain. Metrik tidak membuktikan penyebab akustik tertentu atau menjamin fine-tuning akan memperbaikinya. Validation hanya berisi satu penutur held-out; hasil ini belum mengukur semua penutur baru.

Artefak mandiri di `results/M0/`:

- `metrics.json`: metrik, identitas split, mapping label, versi library, konfigurasi inference, serta hash checkpoint/manifest.
- `predictions.csv`: prediksi dan confidence seluruh 1.444 audio, termasuk enam skor kelas.
- `classification_report.csv` dan `confusion_matrix.csv`: laporan tiap nada dan matrix jumlah.
- `confusion_matrix.png` dan `per_tone_performance.png`: visualisasi untuk laporan.
- `misclassifications.csv`: semua prediksi yang salah.
- `analysis.md`: kesimpulan berdasarkan hasil aktual.

State model dan SHA-256 file checkpoint sebelum/sesudah inference tetap sama. Manifest validation serta notebook 01/02 tidak berubah. **M0 saat ini adalah evaluasi validation bersih, bukan Final Evaluation test set.** Pada roadmap terbaru, Final Evaluation berfokus pada model terpilih dengan protokol clean/noisy test yang konsisten; jangan mencampur metrik validation dengan test. Tidak ada ablation formal M0?M3.

Evaluasi M0 selesai pada tahap ini. Test set dan augmentation belum dijalankan. Status M1 dijelaskan pada bagian berikut.

## Partial Fine-Tuning M1 pada CPU

Pengguna telah menyetujui training M1 pada CPU FP32 menggunakan konfigurasi yang telah disiapkan. **Selesai: 10 epoch dan evaluasi ulang checkpoint terbaik pada validation**. Hasil aktual tersedia di bawah. Tidak ada instalasi ulang PyTorch atau perubahan hyperparameter; konfigurasi CUDA sebelumnya ditunda karena ruang drive D terbatas. PyTorch tetap `2.11.0+cpu` dalam interpreter `.venv` proyek yang mewarisi paket global.

Hanya Transformer layer 9-12, projector, dan classifier yang trainable. CNN, Transformer 1-8, feature projection, positional convolution, encoder layer norm, dan parameter lainnya frozen. Total parameter 94.570.118; trainable 28.549.894 (30,19%); frozen 66.020.224. Optimizer hanya menerima parameter trainable. Enam output dan mapping asli dipertahankan; SpecAugment nonaktif, dropout bawaan aktif saat training.

Konfigurasi: CPU 4 thread, FP32, batch 8, learning rate konstan 3e-5, AdamW, weight decay 0.01, maksimum 10 epoch, patience 3, Cross-Entropy tanpa class weights, seed 42. Pemilihan checkpoint menggunakan validation Macro F1 label 1-4. Tidak ada perubahan split, preprocessing ulang, augmentation, tuning, atau penggunaan test/OMPAL. Train 6.093 audio (penutur 1, 3, 5, 6), validation 1.444 audio (penutur 2). Train memakai dynamic padding nol setelah normalisasi per rekaman; validation/evaluasi memakai batch 1 agar konsisten dengan M0.

Pemeriksaan aktual sebelum pemuatan model pada run yang berjalan: RAM total 19,71 GiB, tersedia 3,25 GiB, kapasitas commit Windows tersedia 9,33 GiB, dan C kosong 41,07 GiB. Memori bobot, gradien trainable, dan state AdamW dihitung sekitar 0,67 GiB, di luar aktivasi/runtime. Setelah batch berjalan, RAM fisik bebas sekitar 2,2 GiB. Progress bar dan ETA diperbarui berdasarkan kecepatan aktual.

### Lokasi model M1 terbaru

Model terbaik kini tersedia juga di `models/M1/` pada root proyek: `model.safetensors`, `config.json`, dan `preprocessor_config.json`. Salinan ini sudah diverifikasi SHA-256 sama dengan model terbaik hasil training. File lokasi dan metadata hasil di `results/M1/` proyek mengarah ke model lokal tersebut. Model M1 dan processed dataset dibagikan melalui Git LFS; model lain dan raw tetap lokal.

Checkpoint resume dan laporan lengkap tetap di C. Model asli hasil run di C dipertahankan sebagai salinan cadangan; struktur di bawah mencatat penyimpanan saat training. Tidak ada training ulang.

### Lokasi artefak pada drive C

```text
C:/Users/Owen/MandaTone-artifacts/M1/
  best/                 # model.safetensors, config.json, preprocessor_config.json
  last/resume.pt        # satu checkpoint terakhir untuk melanjutkan training
  results/              # konfigurasi, progress, history, metrik, prediksi, grafik
```

File `results/M1/artifact_locations.json` dalam proyek menunjuk ke ketiga lokasi tersebut. `results/M1/training_config.json` dan `preflight.json` berisi salinan metadata kecil; model/audio yang dibagikan tersedia di folder proyek; checkpoint resume tetap pada C. Notebook 06 nantinya membaca lokasi model terbaik dari file lokasi, lalu memakai `AutoModelForAudioClassification.from_pretrained(model_dir)` dan processor yang disimpan. Model safetensors bisa dipakai pada CPU atau GPU yang sudah memiliki PyTorch CUDA tanpa training ulang. GPU tidak diuji pada run CPU ini.

Salinan laporan, prediksi, riwayat training, dan grafik M1 tersedia di `results/M1/` proyek agar hasil dapat dibaca langsung setelah clone dari GitHub. File lokasi mencatat penyimpanan pada komputer pengembangan; sesuaikan path jika model dipindahkan ke perangkat lain. Best model M1 dan dataset processed ikut GitHub melalui Git LFS; checkpoint resume dan raw tidak diunggah.

### Resume training

Hanya best dan last dipertahankan. Last disimpan sesudah batch pertama, setiap 50 batch selesai, sebelum validation, dan sesudah setiap epoch. Penulisan last memakai file sementara lalu replace agar checkpoint sebelumnya tetap valid saat proses terputus. Penghentian mendadak dapat kehilangan paling banyak 49 batch sejak checkpoint periodik terakhir; batch yang belum tercatat dihitung ulang.

Last memuat model, optimizer, epoch, posisi batch, urutan shuffle, akumulasi loss/accuracy, history, skor terbaik, patience, serta RNG Python/NumPy/PyTorch. Jalankan notebook 04 dari kernel baru untuk resume otomatis dari lokasi yang sama. Manifest, bobot sumber, dan seluruh hyperparameter diperiksa konsistensinya. Untuk resume pada GPU nanti, dukungan CUDA harus dipasang atas instruksi terpisah lalu pilihan device diganti ke `cuda:0`; checkpoint dimuat dengan `map_location="cpu"` dan state optimizer dipindahkan ke device tujuan. Hasil lintas perangkat tidak dijamin identik bit demi bit. Checkpoint hanya dimuat dari file lokal buatan proyek sendiri, sesuai [panduan resmi PyTorch](https://docs.pytorch.org/tutorials/recipes/recipes/saving_and_loading_a_general_checkpoint.html).

Checkpoint terbaik sudah dimuat ulang untuk evaluasi seluruh validation. Metrik, classification report, confusion matrix, prediksi, contoh salah, kurva loss/accuracy/Macro F1, analisis, dan verification.json sudah disimpan ke folder hasil C. Tidak ada perbandingan M0-M3 di notebook 04; notebook 06 disediakan untuk Final Evaluation model terpilih sesuai roadmap terbaru. Tahap berhenti pada M1, tanpa melanjutkan M2.

### Hasil aktual M1 — validation bersih

Training selesai 10 epoch, 7.620 optimizer step, sekitar 97 menit 5 detik termasuk validation per epoch. Batas maksimum epoch tercapai; early stopping tidak terpicu. Checkpoint terbaik adalah epoch 10 berdasarkan validation Macro F1 dan telah dimuat ulang untuk evaluasi.

| Metrik | Hasil |
| --- | ---: |
| Accuracy | 90,93% |
| Macro Precision | 92,53% |
| Macro Recall | 90,22% |
| Macro F1 | 90,91% |
| Validation loss | 0,3865 |

Prediksi benar 1.313 dari 1.444 audio, salah 131. Tidak ada prediksi kelas 0/5. F1 per nada: nada 1 95,51%; nada 2 90,15%; nada 3 88,04%; nada 4 89,95%. Kesalahan terbesar adalah nada 4 menjadi 3 (61 audio). Nada 2 menjadi 3 sebanyak 28 audio; nada 3 menjadi 2 sebanyak 6 audio. Tidak ada perbandingan dengan M0 atau eksperimen lain pada laporan ini.

| Epoch | Train Loss | Validation Loss | Train Accuracy | Validation Accuracy | Validation Macro F1 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 0,1962 | 0,4204 | 93,09% | 87,60% | 87,48% |
| 2 | 0,1396 | 0,4855 | 95,08% | 86,43% | 85,79% |
| 3 | 0,1100 | 0,4436 | 96,26% | 87,88% | 87,60% |
| 4 | 0,0969 | 0,5174 | 96,87% | 86,29% | 86,04% |
| 5 | 0,0751 | 0,4581 | 97,54% | 87,67% | 88,05% |
| 6 | 0,0821 | 0,4280 | 97,23% | 88,78% | 88,82% |
| 7 | 0,0630 | 0,4460 | 97,83% | 88,78% | 88,93% |
| 8 | 0,0604 | 0,5702 | 98,18% | 87,05% | 87,29% |
| 9 | 0,0496 | 0,4996 | 98,39% | 87,88% | 88,12% |
| 10 | 0,0496 | 0,3865 | 98,33% | 90,93% | 90,91% |

Grafik `training_curves.png` menampilkan Training Loss vs Validation Loss, training/validation accuracy, dan validation Macro F1 per epoch. Train loss turun, validation loss berfluktuasi, dan terdapat gap accuracy sekitar 7,40 poin persentase pada epoch 10. Hal ini perlu diperhatikan sebagai potensi overfitting, sementara validation loss epoch terakhir juga merupakan yang terendah. Hasil hanya validation satu penutur yang turut digunakan untuk pemilihan model; generalisasi akhir menunggu notebook 06.

Metrik dan confusion matrix berhasil dihitung ulang dari prediksi tersimpan. Seluruh 66.020.224 parameter frozen tidak berubah; 68 tensor trainable berubah. Model dan optimizer berhasil dimuat dari last checkpoint pada CPU tanpa training/update tambahan. Seluruh code cell notebook 04 telah dijalankan tanpa error pada run selesai; notebook 01–03, manifest, requirements, dan pretrained lolos audit tidak berubah. Grafik telah diperiksa secara visual. Tidak ada instalasi ulang library, penggunaan test set, OMPAL, augmentation, atau hyperparameter tuning. GPU belum diuji.

## Dataset OMPAL

Pada workspace pengembangan, dataset asli tersedia di `datasets/raw/OMPAL-corpus/`. Dokumentasi, anotasi, pembagian data dari sumber, dan lisensi dipertahankan di folder tersebut. Dataset belum diproses atau digunakan untuk training, dan tidak masuk subset eksperimen utama MCAE netral yang diputuskan saat ini.

## Setelah clone dari GitHub

Best M1 pada `models/M1/` dan dataset `datasets/processed/` disertakan dalam repository melalui Git LFS. Dataset raw, model lainnya, cache, dan checkpoint resume tetap dikecualikan. Gunakan clone dengan Git LFS seperti petunjuk di awal README.

Untuk menjalankan notebook pada komputer lain:

1. Pasang library sesuai petunjuk di atas.
2. Unduh `model.safetensors`, `config.json`, dan `preprocessor_config.json` dari [file model pada revisi yang digunakan](https://huggingface.co/cge7/wav2vec2-base-version3/tree/80bcaaa38d30bc6160bb5737442d36745e61f841), lalu simpan di `models/M0/toneme-wav2vec2-base-version3/`. Model card `README.md` dapat disimpan bersama file tersebut.
3. Unduh file Paraformer yang disebutkan di atas dari [revisi sumber](https://huggingface.co/funasr/paraformer-zh/tree/d7811ee3ac581fbcfdeb37c98c6ba674028433dc) ke `models/M0/paraformer-zh/`.
4. Jalankan `notebooks/01_model_setup.ipynb` dari folder project. Dataset tidak diperlukan untuk pemeriksaan pemuatan kedua model ini.

Untuk memperoleh OMPAL, unduh arsip dari [repository sumber](https://github.com/phantomhsieh/OMPAL-corpus/tree/98df343ab6e0b1523c45720f8bcec512e689e35b) dan simpan isinya di `datasets/raw/OMPAL-corpus/`. Pertahankan README, lisensi CC BY 4.0, dan informasi sitasi dari sumber.

## Susunan notebook M2 mandiri

Notebook 05 sekarang memuat seluruh kode dalam satu file, dengan header bernomor dan penjelasan 1?2 kalimat. Bagian 5 berisi Data Augmentation, 6 contoh audio, 7 konfigurasi tuning, 11 training per trial/resume, 12 pencarian dan pemilihan model, serta 13 flag menjalankan optimasi. Metode dan kandidat tetap sama; file helper Python sudah dihapus.

Simpan notebook sebelum Run All. Resume memeriksa hash cell definisi kode notebook, model, dan manifest; perubahan header, output, atau flag Run tidak mengubah hash implementasi. Jika kode fungsi diubah, tinjau konfigurasi dan gunakan run baru bila checkpoint tidak kompatibel. M2 tetap belum dijalankan.
