# Mandarin Learning Application

## Instalasi library

Gunakan Python 3.10 atau lebih baru. Jalankan instalasi melalui terminal. Gunakan lingkungan `.venv` yang sama sebagai kernel Jupyter:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install "torch==2.11.0" "torchaudio==2.11.0" "transformers==4.57.6" "huggingface_hub==0.36.2" "safetensors==0.7.0" "funasr==1.4.29" "numpy==1.26.4" "umap-learn==0.5.9.post2" notebook ipykernel
.\.venv\Scripts\python.exe -m ipykernel install --prefix .venv --name mandatone --display-name "Python (MandaTone)"
.\.venv\Scripts\python.exe -m notebook
```

- `torch`: memuat tensor dan struktur neural network.
- `torchaudio`: komponen audio yang digunakan FunASR; versinya harus cocok dengan PyTorch.
- `transformers`: memuat konfigurasi, processor audio, dan model.
- `huggingface_hub`: dependensi akses Hugging Face Hub.
- `safetensors`: membaca file bobot model.
- `funasr`: memuat Paraformer beserta frontend dan tokenizer. Dependensinya mencakup PyYAML untuk membaca konfigurasi YAML.

NumPy dan UMAP dikunci pada versi yang kompatibel dengan lingkungan setup. Notebook menonaktifkan backend TensorFlow opsional pada Transformers karena kedua model menggunakan PyTorch.

Pilih kernel **Python (MandaTone)**. Pada workspace ini, `.venv` memanfaatkan paket PyTorch/Transformers yang sudah terpasang melalui `--system-site-packages`, lalu menambahkan FunASR di dalam project.

Notebook memilih `cuda` jika `torch.cuda.is_available()` bernilai `True`; selain itu memakai `cpu`. GPU pada komputer ini adalah RTX 3050 Laptop 6 GB, tetapi instalasi PyTorch saat setup ini masih `2.11.0+cpu`. Agar GPU digunakan, pasang ulang pasangan PyTorch dan torchaudio yang mendukung CUDA sesuai driver, mengikuti [pemilih instalasi resmi PyTorch](https://pytorch.org/get-started/locally/). Setelah itu restart kernel dan periksa `torch.cuda.is_available()`. Pemeriksaan pemuatan model bisa dilakukan di CPU; instalasi CUDA terpisah dari download checkpoint.

## Model Tone.me lokal

Pada workspace pengembangan, file model sudah tersedia di `models/toneme-wav2vec2-base-version3/`:

- `model.safetensors`: bobot checkpoint.
- `config.json`: arsitektur dan label output.
- `preprocessor_config.json`: pengaturan processor audio.
- `README.md`: model card asli.

Sumber: [cge7/wav2vec2-base-version3](https://huggingface.co/cge7/wav2vec2-base-version3), revisi `80bcaaa38d30bc6160bb5737442d36745e61f841`.

Checkpoint adalah bobot model yang disimpan. File tersebut diperlukan untuk menggunakan pretrained model, tetapi **tidak perlu diunduh ulang setiap kali notebook dijalankan**. Download hanya diperlukan jika file lokal belum ada, hilang, rusak, atau sengaja ingin menggunakan revisi lain.

Notebook `01_toneme_testing.ipynb` langsung membaca model lokal menggunakan `local_files_only=True`. Jalankan notebook dari folder project. Isinya memuat model dan processor, memeriksa kecocokan bobot, lalu menampilkan arsitektur, jumlah parameter, kebutuhan input, dan label. Tidak ada instalasi, download, inference, atau fine-tuning di dalam notebook.

## Model Paraformer-zh lokal

Model kedua dimuat pada bagian B dalam notebook yang sama. Folder `models/paraformer-zh/` berisi:

- `model.pt`: bobot pretrained.
- `config.yaml`: konfigurasi model dan frontend audio.
- `configuration.json`: pemetaan file untuk loader FunASR.
- `tokens.json` dan `seg_dict`: vocabulary dan informasi tokenizer.
- `am.mvn`: statistik normalisasi fitur audio.
- `README.md`: model card asli.

Sumber: [funasr/paraformer-zh](https://huggingface.co/funasr/paraformer-zh), revisi `d7811ee3ac581fbcfdeb37c98c6ba674028433dc`. Bobot sekitar 880,5 MB, dan seluruh file yang digunakan sekitar 889 MB. Model dimuat melalui FunASR menggunakan path lokal dan `disable_update=True`.

Bagian Paraformer menampilkan ringkasan encoder/decoder, jumlah parameter, input mono 16 kHz, dan ukuran vocabulary. `pred_timestamp=True` disiapkan untuk penggunaan mendatang. Jalur timestamp diverifikasi dari implementasi Paraformer pada FunASR 1.4.29 dan konfigurasi `CharTokenizer`, tanpa memanggil inference. Timestamp nantinya berupa pasangan `[start_ms, end_ms]` mengikuti karakter/token hasil decoding; ketepatan segmentasi suku kata tetap perlu diuji menggunakan audio.

Paraformer tidak di-fine-tune. Tidak ada model tambahan VAD, punctuation, speaker diarization, atau NLLB yang diunduh pada tahap ini.

## Dataset OMPAL

Pada workspace pengembangan, dataset asli tersedia di `datasets/OMPAL-corpus/`. Dokumentasi, anotasi, pembagian data dari sumber, dan lisensi dipertahankan di folder tersebut. Dataset belum diproses atau digunakan untuk training. Tone Perfect masih menunggu akses.

## Setelah clone dari GitHub

Folder `models/`, `datasets/`, dan cache lokal dikecualikan melalui `.gitignore`. File tersebut tetap tersimpan pada komputer pengembangan, tetapi tidak ikut diunggah ke repository.

Untuk menjalankan notebook pada komputer lain:

1. Pasang library sesuai petunjuk di atas.
2. Unduh `model.safetensors`, `config.json`, dan `preprocessor_config.json` dari [file model pada revisi yang digunakan](https://huggingface.co/cge7/wav2vec2-base-version3/tree/80bcaaa38d30bc6160bb5737442d36745e61f841), lalu simpan di `models/toneme-wav2vec2-base-version3/`. Model card `README.md` dapat disimpan bersama file tersebut.
3. Unduh file Paraformer yang disebutkan di atas dari [revisi sumber](https://huggingface.co/funasr/paraformer-zh/tree/d7811ee3ac581fbcfdeb37c98c6ba674028433dc) ke `models/paraformer-zh/`.
4. Jalankan `01_toneme_testing.ipynb` dari folder project. Dataset tidak diperlukan untuk pemeriksaan pemuatan kedua model ini.

Untuk memperoleh OMPAL, unduh arsip dari [repository sumber](https://github.com/phantomhsieh/OMPAL-corpus/tree/98df343ab6e0b1523c45720f8bcec512e689e35b) dan simpan isinya di `datasets/OMPAL-corpus/`. Pertahankan README, lisensi CC BY 4.0, dan informasi sitasi dari sumber.
