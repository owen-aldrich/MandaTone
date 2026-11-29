## Hasil aktual M0 - validation bersih

- Audio dievaluasi: 1,444; penutur: [2].
- Accuracy: 64.8892%; Macro Precision: 76.4063%; Macro Recall: 68.5613%; Macro F1: 63.1993%.
- Recall tertinggi: nada 2 (99.65%); terendah: nada 3 (15.82%).
- F1 tertinggi: nada 4; terendah: nada 3.
- Prediksi di luar 1-4: 0; semuanya tetap dihitung sebagai kesalahan.
- Pertukaran terbesar: ground truth 3 menjadi prediksi 2, 305 audio.
- Prediksi paling dominan adalah nada 2: 732 prediksi, dibanding 287 ground truth. Precision kelas ini 39.07%. Recall tinggi perlu dibaca bersama precision agar kecenderungan memilih kelas tertentu tidak disalahartikan sebagai performa terbaik.

Performa ini menggambarkan generalisasi checkpoint asli pada validation MCAE dari penutur held-out, bukan hasil final test atau bukti kemampuan pada semua penutur baru. Kelemahan yang terlihat adalah kelas dengan recall/F1 rendah dan pasangan nada yang paling sering tertukar; hal tersebut menjadi perhatian fine-tuning selanjutnya. Metrik saja belum memastikan penyebab akustik dari kesalahan.

Tidak ada weight update, augmentation, preprocessing ulang, akses test set, atau penggunaan OMPAL. Berhenti pada M0; M1 belum dijalankan.