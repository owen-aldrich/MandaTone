# Hasil aktual M1 - validation bersih

- Data: 1,444 audio, penutur 2.
- Accuracy: 90.93%; Macro Precision: 92.53%; Macro Recall: 90.22%; Macro F1: 90.91%.
- Epoch terbaik: 10 dari 10 epoch yang dijalankan, dipilih berdasarkan validation Macro F1.
- F1 tertinggi: nada 1 (95.51%); terendah: nada 3 (88.04%).
- Nada 2 diprediksi 3: 28 audio; nada 3 diprediksi 2: 6 audio.
- Prediksi 0/5: 0, tetap dihitung sebagai kesalahan.
- Train loss epoch pertama→terakhir: 0.1962→0.0496; validation loss: 0.4204→0.3865.
- Tidak terlihat kombinasi train loss turun dan validation loss naik antara epoch pertama-terakhir; hal ini tidak membuktikan tidak ada overfitting. Periksa kurva lengkap.

Hasil hanya pada validation satu penutur dan turut digunakan dalam pemilihan checkpoint. Generalisasi akhir belum dapat disimpulkan sebelum evaluasi test pada notebook 07. Tidak ada augmentation, tuning, atau perbandingan M0-M3. Berhenti pada M1.

## Pemeriksaan akhir dan interpretasi kurva

Training mencapai batas maksimum 10 epoch. Early stopping patience 3 tetap diterapkan, tetapi tidak terpicu karena skor terbaik meningkat kembali pada epoch 10. Checkpoint terbaik dipilih berdasarkan Macro F1, dan pada run ini kebetulan sama dengan epoch terakhir.

Train loss turun dari 0,1962 menjadi 0,0496. Validation loss berfluktuasi pada rentang 0,3865–0,5702, dengan puncak pada epoch 8 dan nilai terendah pada epoch 10. Training accuracy akhir 98,33%, sedangkan validation accuracy 90,93%: selisih sekitar 7,40 poin persentase. Gap dan fluktuasi validation merupakan alasan untuk memperhatikan potensi overfitting; seluruh kurva perlu dibaca bersama karena validation loss akhir juga membaik. Training accuracy diukur online dengan dropout aktif, sedangkan validation dalam eval mode.

Kesalahan terbesar M1 adalah nada 4 diprediksi 3: 61 dari 343 audio nada 4 (17,78%). Model memprediksi nada 3 sebanyak 500 kali, dibanding 411 ground truth; precision nada 3 adalah 80,20% dan recall 97,57%. Nada 2 menjadi 3 terjadi pada 28 audio, dan nada 3 menjadi 2 pada 6 audio. Seluruh 131 prediksi salah disimpan untuk inspeksi; label tidak diubah.

Metrik dihitung ulang secara independen dari predictions.csv dan cocok dengan laporan. Seluruh 66.020.224 elemen parameter frozen sama dengan pretrained; 68 tensor trainable berubah. Last checkpoint berhasil dibaca dan model serta optimizer AdamW dimuat pada CPU tanpa weight update tambahan. Total 7.620 optimizer step. Notebook 01–03, manifest train/validation, requirements, dan file pretrained tetap sama menurut audit SHA-256. Tiga PNG hasil sudah diperiksa secara visual.

Artefak model terbaik dan last checkpoint sudah disimpan pada lokasi C yang tercatat di artifact_locations.json. Safetensors/config/processor dapat dimuat untuk inference tanpa training ulang. GPU belum diuji; penggunaannya nanti membutuhkan PyTorch CUDA. Tidak ada penggunaan test set, OMPAL, augmentasi, tuning, atau perbandingan M0–M3. Berhenti pada M1.
