# Mandarin Learning Application

## Instalasi library

Gunakan Python 3.10 atau lebih baru. Jalankan perintah ini di terminal pada lingkungan Python yang digunakan oleh kernel Jupyter:

```powershell
python -m pip install "torch==2.11.0" "transformers==4.57.6" "huggingface_hub==0.36.2" "safetensors==0.7.0"
```

- `torch`: memuat tensor dan struktur neural network.
- `transformers`: memuat konfigurasi, processor audio, dan model.
- `huggingface_hub`: dependensi akses Hugging Face Hub.
- `safetensors`: membaca file bobot model.

Jika lingkungan Python belum menyediakan Jupyter, pasang dengan `python -m pip install notebook`, lalu jalankan `python -m notebook` dari folder project. Pilih kernel dari lingkungan yang sama.

## Model Tone.me lokal

Pada workspace pengembangan, file model sudah tersedia di `models/toneme-wav2vec2-base-version3/`:

- `model.safetensors`: bobot checkpoint.
- `config.json`: arsitektur dan label output.
- `preprocessor_config.json`: pengaturan processor audio.
- `README.md`: model card asli.

Sumber: [cge7/wav2vec2-base-version3](https://huggingface.co/cge7/wav2vec2-base-version3), revisi `80bcaaa38d30bc6160bb5737442d36745e61f841`.

Checkpoint adalah bobot model yang disimpan. File tersebut diperlukan untuk menggunakan pretrained model, tetapi **tidak perlu diunduh ulang setiap kali notebook dijalankan**. Download hanya diperlukan jika file lokal belum ada, hilang, rusak, atau sengaja ingin menggunakan revisi lain.

Notebook `01_toneme_testing.ipynb` langsung membaca model lokal menggunakan `local_files_only=True`. Jalankan notebook dari folder project. Isinya memuat model dan processor, memeriksa kecocokan bobot, lalu menampilkan arsitektur, jumlah parameter, kebutuhan input, dan label. Tidak ada instalasi, download, inference, atau fine-tuning di dalam notebook.

## Dataset OMPAL

Pada workspace pengembangan, dataset asli tersedia di `datasets/OMPAL-corpus/`. Dokumentasi, anotasi, pembagian data dari sumber, dan lisensi dipertahankan di folder tersebut. Dataset belum diproses atau digunakan untuk training. Tone Perfect masih menunggu akses.

## Setelah clone dari GitHub

Folder `models/`, `datasets/`, dan cache lokal dikecualikan melalui `.gitignore`. File tersebut tetap tersimpan pada komputer pengembangan, tetapi tidak ikut diunggah ke repository.

Untuk menjalankan notebook pada komputer lain:

1. Pasang library sesuai petunjuk di atas.
2. Unduh `model.safetensors`, `config.json`, dan `preprocessor_config.json` dari [file model pada revisi yang digunakan](https://huggingface.co/cge7/wav2vec2-base-version3/tree/80bcaaa38d30bc6160bb5737442d36745e61f841), lalu simpan di `models/toneme-wav2vec2-base-version3/`. Model card `README.md` dapat disimpan bersama file tersebut.
3. Jalankan `01_toneme_testing.ipynb` dari folder project. Dataset tidak diperlukan untuk pemeriksaan pemuatan model ini.

Untuk memperoleh OMPAL, unduh arsip dari [repository sumber](https://github.com/phantomhsieh/OMPAL-corpus/tree/98df343ab6e0b1523c45720f8bcec512e689e35b) dan simpan isinya di `datasets/OMPAL-corpus/`. Pertahankan README, lisensi CC BY 4.0, dan informasi sitasi dari sumber.
