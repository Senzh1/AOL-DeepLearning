# Materi Presentasi Tilang Helm

Durasi yang direncanakan: sekitar 12 menit presentasi, 6 menit demo langsung, dan sesi tanya jawab.

## Bagian A. Outline slide

### Slide 1. Judul

- Judul: Tilang Helm, Deteksi Pengendara Sepeda Motor Tanpa Helm dari CCTV untuk Mendukung ETLE
- Mata kuliah Deep Learning, domain Transportasi
- Nama anggota tim
- Visual: satu frame CCTV dengan kotak hijau (helm) dan merah (tanpa helm), misalnya `runs/kaggle_helm/out/train/val_batch0_pred.jpg`

### Slide 2. Masalah

- Kewajiban helm SNI: UU No. 22 Tahun 2009 Pasal 106 ayat (8), sanksi Pasal 291 (kurungan paling lama 1 bulan atau denda paling banyak Rp250.000)
- WHO: helm yang dipakai dengan benar menurunkan risiko cedera fatal 42% dan cedera kepala 69%
- Petugas tidak mungkin menonton seluruh rekaman CCTV; pemeriksaan manual lambat dan tidak konsisten
- Pesan kunci: masalahnya bukan kekurangan kamera, tetapi kekurangan waktu untuk memeriksa rekaman

### Slide 3. Tantangan teknis

- Kepala kecil: median sekitar 44x38 piksel pada frame 2400x1080
- Pejalan kaki tanpa helm tidak boleh ditilang
- Keputusan per frame berubah-ubah, satu pengendara bisa tercatat berkali-kali
- Salah tilang merugikan masyarakat, jadi keputusan akhir harus di tangan petugas

### Slide 4. Solusi dan prinsip

- Model menyaring, petugas memutuskan (human in the loop)
- Tiga lapis utama: deteksi kepala, pelacakan dengan konfirmasi multi frame, verifikasi petugas
- Filter pengendara berbasis deteksi sepeda motor tersedia sebagai modul opsional
- Visual: diagram alur dari README

### Slide 5. Dataset

- Kaggle `edutjie/helmet-detection-in-indonesia`, 590 frame CCTV Jakarta, kelas `helm` dan `no_helm`
- Train 413 gambar (2656 kotak), valid 118 (791), test 59 (380)
- Hanya kepala pengendara yang dilabeli, pejalan kaki tidak diberi label
- Keterbatasan: frame berurutan dari video sehingga split dapat berisi frame mirip; lisensi tercantum unknown, dipakai untuk keperluan akademik

### Slide 6. Model

- YOLO11s pretrained COCO, fine-tuning imgsz 1280 (alasan: kepala kecil), batch 16
- AdamW, cosine LR, 150 epoch, patience 40, augmentasi ringan
- Training di Kaggle (2 GPU T4) dengan satu perintah `py -m kaggle_job.push`, ekspor ONNX untuk CPU
- 150 epoch berjalan penuh (early stopping tidak terpicu) dalam 0,617 jam (sekitar 37 menit)
- Visual: `runs/kaggle_helm/out/train/results.png` (kurva loss dan mAP)

### Slide 7. Dari deteksi ke pelanggaran

- Tracker: IoU dan jarak pusat; pelanggaran jika tanpa helm minimal 3 dari 6 frame terakhir
- Satu pengendara, satu catatan; foto bukti minimal 220x300 piksel (sekitar 5 kali lebar dan 8 kali tinggi kepala) sehingga pengendara dan motornya terlihat jelas
- Level kamera: aman, waspada, pelanggaran
- Filter pengendara (YOLO11n COCO, kepala harus di atas motor) kini opsional, lihat slide 11

### Slide 8. Evaluasi

- Box test: precision 0,934, recall 0,919, mAP50 0,955, mAP50-95 0,688 (valid: mAP50 0,970, mAP50-95 0,718)
- Per kelas test: helm mAP50 0,939, tanpa helm mAP50 0,971
- Metrik tingkat pelanggaran pada test: precision 0,914, recall 0,934, F1 0,923, wrong ticket rate 0,005 (1 dari 185 yang ditandai ternyata berhelm)
- Ambang 0,25 dipilih di valid (F1 tertinggi dengan precision minimal 0,85), lalu diterapkan apa adanya di test; kriteria precision minimal 0,85 terpenuhi
- Visual: `BoxPR_curve.png` dan `confusion_matrix_normalized.png` di `runs/kaggle_helm/out/train/`
- Pesan kunci: kami mengukur berapa tilang yang salah, bukan hanya seberapa tepat kotaknya

### Slide 9. Arsitektur aplikasi dan uji sistem

- Backend FastAPI: kamera file, webcam, RTSP; MJPEG; WebSocket; SQLite; foto bukti; verifikasi; statistik
- Frontend React (target deploy Vercel): Monitor, Pelanggaran, Statistik, Uji Gambar
- Mode browser di Vercel: model berjalan di perangkat pengguna (WebGPU), sekitar 90 ms per frame dengan GPU
- Mode server opsional dengan Docker untuk CCTV RTSP dan data bersama
- Uji di localhost dengan tiga kamera dummy: 25 pelanggaran tercatat otomatis dalam beberapa menit, satu catatan per pengendara; uji CLI `cctv_jalan_1` (181 detik) menghasilkan 26 pelanggaran, yang pertama pada detik 2,0

### Slide 10. Proses rekayasa: Scrum

- Lima sprint 2 minggu ditambah pekan rilis (28 September sampai 18 Desember 2026)
- Alasan Scrum dibanding Waterfall dan Spiral: hasil model tidak pasti, butuh umpan balik cepat, tim kecil
- Board Notion dari `backlog.csv`, GitHub dengan branch per fitur dan Conventional Commits
- Pengujian: 166 test otomatis lulus (53 ML, 19 API, 94 frontend); 13 skenario sistem (7 lulus, 1 gagal, 5 belum diuji); UAT dijadwalkan bersama pengguna

### Slide 11. Temuan penting dan risiko

- Temuan sprint rilis: dengan filter pengendara aktif, tidak ada satu pun pelanggaran tercatat. Detektor sepeda motor COCO (YOLO11n, bahkan YOLO11m) hampir tidak menemukan motor di CCTV dataset (YOLO11n 0 motor, YOLO11m 1 motor pada frame yang penuh motor) karena perbedaan domain
- Keputusan: filter dijadikan opsional dan mati secara bawaan; pejalan kaki secara bawaan disaring oleh model helm yang hanya dilatih dengan label kepala pengendara, ditambah verifikasi petugas
- Pelajaran: model pra-latih perlu divalidasi pada data domain, dan uji ujung ke ujung dengan model sungguhan perlu dilakukan lebih awal
- Risiko lain: kebocoran data antar split, dataset kecil, malam dan hujan, oklusi, privasi wajah dan nomor polisi (UU PDP No. 27 Tahun 2022)
- Latensi CPU sekitar 500 ms per frame, hanya 0,58 frame per detik per kamera untuk tiga kamera (target 2 belum tercapai di CPU, tercapai di browser dengan GPU)

### Slide 12. Kesimpulan dan pengembangan

- Sistem bekerja ujung ke ujung dari kamera sampai verifikasi petugas, dengan precision pelanggaran 0,914 pada test
- Keterbatasan: metrik mungkin optimistis, filter pengendara belum andal di CCTV, latensi CPU, belum ada ANPR, UAT belum dilaksanakan
- Pengembangan: fine-tuning detektor sepeda motor atau pengendara pada CCTV Indonesia, GPU atau imgsz 960, data kamera lain dengan split per lokasi, ANPR, autentikasi petugas
- Terima kasih dan sesi tanya jawab

## Bagian B. Skrip demo langsung

### B.1 Persiapan (sebelum presentasi)

1. Pastikan `models/best.onnx` dan video `samples/cctv_jalan_1.mp4` sampai `cctv_jalan_3.mp4` tersedia. Jika video belum ada, jalankan:

   ```powershell
   py -m ml.make_dummy_cctv
   ```

2. Kosongkan data demo lama agar daftar pelanggaran bersih: pindahkan folder `backend_data/` ke lokasi cadangan (jangan dihapus jika masih dibutuhkan).
3. Jalankan backend. Ambang bawaan `CONF` sudah 0,25 dan filter pengendara mati secara bawaan. Di laptop tanpa GPU, gunakan laju 1 frame per detik seperti saat uji sistem:

   ```powershell
   $env:TARGET_FPS = "1"
   py -m uvicorn backend.app.main:app --port 8000
   ```

4. Jalankan frontend di terminal kedua:

   ```powershell
   cd frontend
   npm run dev
   ```

5. Buka `http://localhost:5173` di browser, siapkan tab `http://localhost:8000/docs` sebagai cadangan.
6. Siapkan helm sungguhan untuk demo webcam dan satu gambar frame dari split test untuk Uji Gambar.
7. Siapkan gambar artefak training (`results.png`, `BoxPR_curve.png`, `confusion_matrix_normalized.png`, `val_batch0_pred.jpg`) di slide.
8. Rekam video layar dari gladi demo sebagai cadangan jika perangkat atau jaringan bermasalah.

### B.2 Alur demo (sekitar 6 menit)

| Waktu | Langkah | Yang ditunjukkan | Kalimat pengantar |
| --- | --- | --- | --- |
| 0:00 | Buka halaman Monitor | Tiga kamera `cctv_jalan_*` dari video dummy berjalan, status server dan model aktif | "Ini dashboard petugas. Video ini kami susun dari frame CCTV jalan Jakarta pada dataset." |
| 0:45 | Tunjuk kotak pada stream | Hijau untuk helm, merah untuk tanpa helm, beserta confidence dan banner level | "Setiap kepala pengendara dinilai pakai helm atau tidak." |
| 1:30 | Tunggu pengendara tanpa helm | Level berubah dari aman ke waspada, lalu pelanggaran; daftar pelanggaran terbaru bertambah | "Sistem tidak langsung mencatat. Pengendara harus terlihat tanpa helm minimal 3 dari 6 frame." |
| 2:30 | Buka halaman Pelanggaran | Catatan baru berstatus Menunggu verifikasi, hanya satu catatan per pengendara | "Satu pengendara, satu catatan, walaupun ia terlihat di banyak frame." |
| 3:00 | Buka detail pelanggaran | Foto bukti (pengendara beserta sepeda motor) dan snapshot frame penuh | "Ini bukti yang diperiksa petugas." |
| 3:30 | Klik Sah tanpa nomor polisi | Pesan validasi muncul | "Tilang tidak bisa disahkan tanpa nomor polisi." |
| 3:45 | Isi `b 1234 xyz`, klik Sah | Status menjadi Sah, nomor tersimpan sebagai `B 1234 XYZ` | "Keputusan tetap di tangan petugas." |
| 4:15 | Pilih catatan lain yang meragukan, klik Tolak | Status menjadi Ditolak | "Deteksi yang keliru ditolak dan tidak diproses. Rasio penolakan ini menjadi ukuran kualitas di lapangan." |
| 4:45 | Buka Statistik | Rekap per status, per kamera, per jam berubah | "Rekap ini dapat dipakai untuk perencanaan patroli." |
| 5:15 | Buka Uji Gambar, unggah frame test | Kotak, ringkasan, dan waktu inferensi (sekitar 500 ms di CPU) | "Petugas juga dapat menguji satu gambar." |

### B.3 Demo webcam (opsional, sekitar 2 menit)

Model dilatih pada CCTV yang merekam dari atas dan jauh, sedangkan webcam merekam wajah dari dekat, sehingga hasil webcam dapat berbeda dari CCTV. Lakukan gladi terlebih dahulu. Pastikan webcam tidak sedang dipakai kamera dashboard.

```powershell
py -m ml.detect_video --weights models/best.onnx --source 0 --show --evidence runs/bukti_demo
```

1. Pakai helm di depan webcam: kotak hijau, banner AMAN.
2. Lepas helm dan tetap di depan kamera: banner berubah WASPADA lalu PELANGGARAN setelah sekitar 1 sampai 1,5 detik.
3. Pakai dan lepas helm lagi tanpa keluar dari frame: jumlah pelanggaran tidak bertambah karena orang yang sama sudah tercatat.
4. Tekan `q` untuk keluar, lalu tunjukkan foto bukti di `runs/bukti_demo`.

Alternatif melalui dashboard: di Monitor, tambah kamera bernama `Webcam Demo` dengan sumber `0`, ulangi langkah 1 sampai 3, lalu tunjukkan catatan di halaman Pelanggaran. Hapus kamera webcam setelah selesai.

Eksperimental: menambahkan flag `--rider-filter` mengaktifkan filter pengendara. Karena tidak ada sepeda motor di depan webcam, kepala ditandai sebagai bukan pengendara dan tidak dicatat sebagai pelanggaran. Bagian ini dapat dipakai untuk menjelaskan tujuan filter, sekaligus mengapa filter belum diaktifkan secara bawaan.

### B.4 Rencana cadangan

| Masalah | Tindakan |
| --- | --- |
| Model gagal dimuat (`model_loaded: false`) | Periksa `MODEL_PATH`, gunakan `models/best.pt` |
| Stream tidak tampil | Buka `http://localhost:8000/cameras/<id>/snapshot`, atau putar video rekaman gladi |
| Tidak ada pelanggaran muncul dalam waktu wajar | Pastikan `RIDER_FILTER` tidak diaktifkan; pakai Uji Gambar dengan frame test yang berisi `no_helm`, atau tunjukkan pelanggaran dari gladi |
| Webcam tidak terbaca | Lewati demo webcam, lanjut ke verifikasi |
| Laptop lambat | Sisakan satu kamera; dengan tiga kamera di CPU laju hanya sekitar 0,58 frame per detik per kamera |

### B.5 Pertanyaan yang mungkin diajukan

| Pertanyaan | Poin jawaban |
| --- | --- |
| Mengapa tidak langsung menerbitkan tilang otomatis? | Risiko salah tilang dan kewenangan hukum; sistem adalah alat bantu penyaringan |
| Apakah metrik bisa dipercaya? | Ambang dipilih di valid, dilaporkan di test (precision 0,914, wrong ticket rate 0,005); ada risiko frame mirip antar split dan sudah dicatat sebagai keterbatasan |
| Mengapa imgsz 1280? | Kepala median 44x38 piksel pada 2400x1080, pada 640 tinggal sekitar 12 piksel |
| Bagaimana pejalan kaki tanpa helm? | Model hanya dilatih dengan label kepala pengendara, pejalan kaki tidak dilabeli; filter sepeda motor COCO terbukti tidak andal di CCTV ini sehingga opsional; verifikasi petugas tetap menjadi pengaman; ke depan fine-tuning detektor sepeda motor atau pengendara |
| Mengapa tidak memakai ByteTrack? | Laju frame rendah dan tujuan menghitung mayoritas per pengendara; tracker sederhana lebih mudah diuji dan tanpa dependensi |
| Apakah bisa real time di CPU? | Inferensi sekitar 500 ms per frame pada imgsz 1280; cukup untuk satu kamera pada 1 sampai 2 frame per detik, untuk banyak kamera perlu GPU, imgsz 960, atau model lebih kecil |
| Bagaimana dengan privasi? | UU PDP No. 27 Tahun 2022: bukti disimpan di server, akses melalui aplikasi, retensi terbatas, data tidak masuk repositori |
| Bagaimana penumpang tanpa helm? | Kepala penumpang juga dideteksi; pemisahan pengemudi dan penumpang termasuk pengembangan berikutnya |
