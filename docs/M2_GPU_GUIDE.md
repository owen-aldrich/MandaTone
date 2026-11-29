# M2: menjalankan optimasi M1 pada laptop teman

Status: kode disiapkan, belum ada training, tuning, atau hasil M2. Roadmap aktif adalah M0 → M1 → M2 (augmentation + tuning) → Final Evaluation → Integration. M3 tidak dipakai. Notebook lama dipertahankan sebagai arsip.

## Ambil model dan dataset melalui Git LFS

Model M1 dan processed dataset sudah disertakan melalui Git LFS. Pasang Git LFS pada laptop teman, kemudian:

```powershell
git lfs install
git clone https://github.com/owen-aldrich/MandaTone.git
cd MandaTone
git lfs pull
```

Untuk checkout yang sudah ada, `git pull` lalu `git lfs pull`. Jangan mengandalkan Download ZIP untuk payload LFS. Notebook memeriksa ukuran/hash dan file sebelum training. Transfer manual tidak lagi diperlukan jika clone LFS berhasil; daftar di bawah juga dapat dipakai untuk memeriksa kelengkapan atau transfer offline.

## File yang diperlukan

Kirim struktur berikut, dengan nama/path relatif dipertahankan:

```text
MandaTone/
  notebooks/05_model_optimization.ipynb
  requirements.txt
  README.md
  docs/M2_GPU_GUIDE.md
  models/M1/
    model.safetensors
    config.json
    preprocessor_config.json
  results/M1/metrics.json
  datasets/processed/
    audio/                  # WAV yang dirujuk manifest
    train.csv
    validation.csv
    test.csv                # boleh ikut transfer, JANGAN dipakai M2
```

Untuk M2 saja, minimum audio adalah 7.537 file yang dirujuk train+validation. Lebih sederhana mengirim folder processed lengkap tanpa mengubah manifest atau nama file. Test dan audio test tetap dicadangkan untuk tahap berikutnya. Perhatikan ketentuan akses/lisensi dataset saat membagikannya.

**Jangan mengirim `.venv`**. Tidak perlu mengirim raw MCAE/Excel, OMPAL, Paraformer, pretrained Tone.me asli, atau menjalankan M1 ulang. M2 membutuhkan bobot M1 terbaik, bukan checkpoint M1 terakhir untuk resume.

Pada laptop Owen, M1 terbaik sudah tersedia di `models/M1/`, SHA-256 weights:

```text
03e35c8d87ea1271ef9b5952964fb4572a1a5e3e6cb7b682bbc19d205a23ad56
```

Salinan run awal masih ada di `C:/Users/Owen/MandaTone-artifacts/M1/best/`; checkpoint optimizer M1 ada di `last/resume.pt` pada folder C tersebut. Kedua lokasi C ini **tidak menjadi dependensi notebook M2**. `results/M1/metrics.json` hanya dipakai memeriksa hash checkpoint dan manifest, bukan membaca path absolut lama di dalamnya. Model M1 dan processed dataset kini ikut repository melalui Git LFS; dataset raw dan checkpoint resume tetap lokal.

## Instalasi pada laptop teman

Gunakan Python 3.10 atau 3.11. Buat venv baru pada laptop teman, tanpa `--system-site-packages`. Ini petunjuk untuk teman, bukan perintah yang dijalankan pada laptop Owen.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
nvidia-smi
```

Pilih pasangan torch/torchaudio CUDA dari [dokumentasi resmi PyTorch](https://pytorch.org/get-started/locally/) dan [versi 2.11.0](https://pytorch.org/get-started/previous-versions/#v2110) sesuai OS, GPU, dan driver teman. Contoh berikut **hanya jika CUDA 12.8 kompatibel**:

```powershell
.\.venv\Scripts\python.exe -m pip install torch==2.11.0 torchaudio==2.11.0 --index-url https://download.pytorch.org/whl/cu128
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m ipykernel install --prefix .venv --name mandatone --display-name "Python (MandaTone)"
.\.venv\Scripts\python.exe -m notebook
```

Install wheel CUDA terlebih dahulu; pin `torch==2.11.0` di requirements juga cocok dengan build `2.11.0+cu128` yang sudah terpasang. Jangan mengganti wheel CUDA dengan CPU. Restart kernel setelah perubahan paket. Pada Linux, gunakan `.venv/bin/python` dan shell setempat.

Pilih kernel **Python (MandaTone)**. Periksa output `sys.executable`, `torch.__version__`, `torch.version.cuda`, `torch.cuda.is_available()`, nama GPU, VRAM, dan uji tensor CUDA pada notebook. Jika CUDA False, berhenti dan perbaiki instalasi/driver sesuai dokumentasi. Tidak ada fallback CPU otomatis.

## Konfigurasi lokasi

Default: bobot awal `models/M1`, model hasil `models/M2`, dan laporan/trial `results/M2`, relatif root proyek. Jika ruang terbatas, gunakan drive lain melalui environment variable sebelum membuka Jupyter:

```powershell
$env:MANDATONE_M1_DIR = 'E:\shared-models\M1'
$env:MANDATONE_M2_DIR = 'E:\MandaTone-runs\M2\results'
$env:MANDATONE_M2_MODEL_DIR = 'E:\MandaTone-runs\M2\model'
.\.venv\Scripts\python.exe -m notebook
```

Contoh path E dapat diganti sesuai perangkat teman; tidak di-hardcode dalam notebook. Notebook menerima path relatif juga. Sediakan **minimal 8 GiB, disarankan 10 GiB** untuk best+last tiap trial, best M2 terpilih, laporan, dan file sementara. VRAM memadai harus dibuktikan dari run, terutama batch 16. Jangan mengubah kandidat diam-diam bila OOM.

## Rancangan yang perlu direview sebelum run

- Augmentation: setiap epoch 6.093 clean + 6.093 noisy = 12.186 contoh, dibuat on-the-fly. Noise putih/pink sintetis, SNR 10/15/20/25 dB. Tidak ada pitch shifting, time stretching, atau waveform hasil yang ditulis ke dataset asli. Sintetis ini pendekatan awal, belum menjadi bukti robustness terhadap rekaman lingkungan nyata.
- Validation asli tetap clean. Salinan noisy di memori memakai SNR 15 dB dan seed/path tetap. Train dan validation memakai domain seed berbeda; tidak ada noise yang berasal dari audio validation/test.
- Tuning 6 trial terencana, maksimum 6 epoch/trial, patience 3. Total maksimum 36 epoch, bukan 27×10. Waktu aktual ditaksir dari progress/ETA GPU teman.

| Trial | Learning rate | Batch | Weight decay |
| --- | ---: | ---: | ---: |
| T01 | 1e-5 | 8 | 0.01 |
| T02 | 5e-6 | 4 | 0.05 |
| T03 | 3e-5 | 16 | 0.1 |
| T04 | 5e-6 | 8 | 0.1 |
| T05 | 1e-5 | 16 | 0.05 |
| T06 | 3e-5 | 4 | 0.01 |

Setiap nilai kandidat muncul dua kali pada setiap dimensi. Ini eksplorasi terbatas, bukan jaminan optimum atau pengukuran semua interaksi. Masing-masing trial mulai dari M1 yang sama dengan optimizer baru. Resume hanya dari trial yang sama. Partial freeze tetap CNN/Transformer 1–8/parameter lain frozen; Transformer 9–12 dan projector/classifier trainable. Arsitektur enam output dan label 1–4 tetap sama.

AMP `auto`: BF16 jika didukung, selain itu FP16+GradScaler. Parameter tetap FP32; validation FP32 batch 1. Seed 42, dynamic padding, tanpa truncation, AdamW, Cross-Entropy tanpa pembobotan, LR konstan, tanpa scheduler/gradient accumulation tambahan. Config/precision dikunci saat resume. [Panduan AMP](https://docs.pytorch.org/docs/2.11/amp.html) dan [checkpoint PyTorch](https://docs.pytorch.org/tutorials/recipes/recipes/saving_and_loading_a_general_checkpoint.html) menjadi rujukan implementasi.

## Langkah menjalankan notebook

1. Jalankan cell konfigurasi/path dan baca tabel distribusi. Jumlah harus 6.093 train dan 1.444 validation; penutur train 1/3/5/6, validation 2. Semua path CSV wajib relatif. Hash harus cocok dengan laporan M1.
2. Periksa GPU/VRAM, interpreter, dan ruang output. Jangan lanjut jika CUDA False.
3. Untuk preview saja, ubah `RUN_PREVIEW=True`: tampil empat waveform dan pemutar clean/noisy dari train. Setelah dicek, boleh kembalikan False. Playback menormalisasi volume untuk tampilan; WAV asli tidak diubah.
4. Review noise, tabel trial, maksimum epoch, AMP, dan aturan pemilihan. Setelah rancangan disetujui pemilik proyek, ubah `RUN_OPTIMIZATION=True`, lalu jalankan cell training. Pada laptop Owen flag tetap False.
5. Tunggu trial selesai atau early stopping; jangan mengubah konfigurasi di tengah run. Riwayat per epoch mencakup training loss/accuracy dan validation loss/accuracy/Macro Precision/Recall/F1.
6. Jika terhenti, jalankan notebook lagi dengan folder dan policy sama. Trial selesai dilewati; last checkpoint tiap trial menyimpan optimizer, scaler, RNG dan cursor. Bisa kehilangan maksimal 49 batch sejak checkpoint periodik terakhir. Jika validation terputus, validation diulang tanpa update bobot.
7. OOM dicatat, kandidat terencana lain diteruskan. Tutup aplikasi pemakai GPU atau gunakan VRAM lebih besar. Tidak ada penurunan batch otomatis. Sesudah kondisi diperbaiki, pilih `RETRY_OOM=True` untuk mencoba lagi trial tersebut. Resume lintas GPU memerlukan precision yang sama; pilih `fp16`/`bf16`/`fp32` secara eksplisit sesuai checkpoint jika `auto` berbeda.
8. Jangan memakai hasil parsial/OOM sebagai skor final. Jika semua trial OOM, M1 tetap cadangan. Non-OOM errors tidak disembunyikan; perbaiki lalu resume.

## Hasil yang dikirim kembali

```text
results/M2/
  run_configuration.json
  tuning_results.csv
  tuning_results.png
  best_hyperparameters.json
  selection.json
  m1_reference/clean/            # evaluasi referensi operasional M1, GPU FP32
  m1_reference/noisy/
  trials/T01/ ... T06/
    last.pt                     # model + optimizer + scaler + cursor/RNG
    best/                       # checkpoint terbaik trial
    training_history.csv
    training_curves.png
    summary.json
    validation_clean/           # metrics/report/CM/predictions/misclassifications/PNG
    validation_noisy/           # evaluasi gangguan yang sama
```

Model terpilih tersimpan di `models/M2/` (atau `MANDATONE_M2_MODEL_DIR`) dengan model.safetensors, config.json, dan preprocessor_config.json.

Bobot M2 dipilih berdasarkan **clean validation Macro F1 tertinggi**, tie memilih trial pertama. Noisy validation adalah pemeriksaan robustness terpisah. M1 tetap utuh; `selection.json` merekomendasikan M1 jika M2 tidak meningkatkan clean Macro F1. Jika clean membaik tetapi noisy memburuk, laporkan regresi robustness untuk review, jangan mengklaim noise robustness meningkat. Ini evaluasi penerimaan operasional, bukan ablation M0–M3.

Kirim folder output lengkap dan notebook yang sudah memiliki output runtime. Untuk inference tidak perlu `last.pt`; cukup folder model M2 terpilih dan processor/config. Path absolut dalam laporan hanya catatan runtime; ketika dipindahkan, gunakan folder output yang dikonfigurasi dan model directory yang dikonfigurasi. Jangan mengirim `.venv` atau checkpoint resume. Model/dataset besar yang dibagikan dalam repository wajib melalui Git LFS; Git biasa hanya menyimpan pointer-nya. Jangan lanjut ke Final Evaluation atau Integration dari notebook M2.

Dataset asli sekarang berada di `datasets/raw/`; folder raw tidak diperlukan untuk menjalankan M2 jika processed lengkap. Notebook berikutnya adalah `06_final_evaluation.ipynb` dan `07_model_integration.ipynb`, keduanya belum dijalankan.

## Catatan input dan reproducibility

Normalisasi input dilakukan per rekaman sebelum padding nol. Processor M1 memakai group normalization tanpa attention mask; validation memakai batch 1 FP32 agar tidak dipengaruhi panjang padding rekaman lain. Training memakai dynamic padding sesuai batch masing-masing trial.

Noise dan SNR diturunkan dari seed 42, path relatif, serta epoch, sehingga variasi setiap rekaman konsisten antar-trial. Noise validation memakai domain seed terpisah, SNR tetap 15 dB, dan tidak berubah antar-epoch. Jika campuran melewati peak 1, seluruh campuran diberi gain yang sama agar tidak clipping; rasio sinyal/noise dipertahankan. Preview audio menormalkan volume untuk playback saja.

Notebook sengaja memakai penjelasan cell singkat. Detail metode, resume, konfigurasi, dan batasan tetap disimpan dalam panduan ini serta cell kode notebook.

## Kode langsung dalam notebook 05

Tidak perlu file `.py` pendukung. Jalankan cell dari bagian 1 hingga 14 secara berurutan; bagian 15 menyediakan contoh pemuatan model. Bagian 5 adalah augmentasi audio, bagian 7 kandidat hyperparameter, bagian 11 training/resume satu trial, bagian 12 loop tuning/pemilihan, dan bagian 13 tombol eksekusi melalui flag.

Simpan notebook sebelum mengaktifkan run dan sebelum Run All. Sidik implementasi diambil dari cell definisi fungsi yang tersimpan, tanpa header/output/flag Run, agar resume tidak bergantung pada `__file__` atau direktori scripts. Jika mengubah fungsi, restart kernel dan review checkpoint; jangan melanjutkan run dengan algoritme berbeda secara diam-diam.
