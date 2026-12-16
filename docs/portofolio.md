# Portofolio Proyek: Tilang Helm

Sistem Deteksi Pengendara Sepeda Motor Tanpa Helm dari CCTV Jalan Raya untuk Mendukung Penegakan Hukum Lalu Lintas Elektronik (ETLE)

| Item | Keterangan |
| --- | --- |
| Mata kuliah | Deep Learning (proyek akhir AOL) |
| Domain | Transportasi |
| Model SDLC | Agile Scrum, sprint 2 minggu |
| Periode | 28 September sampai 18 Desember 2026 |
| Repositori | GitHub, branch kerja `tilang-helm` |
| Tim | Jason Kenneth, Michael Artha Imannuel, Elbert, Arron Christian |

---

## 1. Pendahuluan

### 1.1 Latar belakang

Sepeda motor adalah moda transportasi yang paling banyak dipakai di Indonesia, dan helm adalah alat pelindung utama pengendaranya. Undang-Undang Nomor 22 Tahun 2009 tentang Lalu Lintas dan Angkutan Jalan Pasal 106 ayat (8) mewajibkan pengemudi dan penumpang sepeda motor memakai helm yang memenuhi Standar Nasional Indonesia. Pelanggaran terhadap kewajiban tersebut diancam dalam Pasal 291 dengan pidana kurungan paling lama 1 bulan atau denda paling banyak Rp250.000.

Manfaat helm sudah terbukti. Organisasi Kesehatan Dunia (WHO) menyatakan bahwa penggunaan helm yang benar dapat menurunkan risiko cedera fatal sebesar 42% dan risiko cedera kepala sebesar 69%. Walaupun demikian, pelanggaran tidak memakai helm masih mudah dijumpai di jalan, terutama di luar jam dan lokasi patroli.

Kepolisian telah menerapkan Electronic Traffic Law Enforcement (ETLE) yang dikelola Korlantas Polri, yaitu penindakan pelanggaran lalu lintas berbasis kamera. Pemeriksaan rekaman secara manual oleh petugas membutuhkan waktu dan tenaga yang besar karena jumlah kamera dan jumlah kendaraan yang melintas sangat banyak. Deep learning, khususnya deteksi objek, memungkinkan kamera menandai calon pelanggaran secara otomatis sehingga petugas cukup memeriksa kasus yang sudah tersaring.

### 1.2 Definisi masalah

Masalah didefinisikan lebih dahulu sebelum solusi dipilih, dengan memisahkan masalah pengguna dari masalah teknis.

Masalah pengguna (petugas ETLE):

1. Petugas tidak mungkin memantau seluruh rekaman CCTV secara terus menerus, sehingga sebagian besar pelanggaran helm tidak tertindak.
2. Pemeriksaan manual lambat dan tidak konsisten antar petugas.
3. Setiap tilang harus didukung bukti visual yang jelas dan dapat dipertanggungjawabkan.
4. Tilang yang salah sasaran (pengendara sebenarnya memakai helm, atau orang yang bukan pengendara) merugikan masyarakat dan menurunkan kepercayaan terhadap sistem.

Masalah teknis yang muncul dari kondisi CCTV jalan:

1. Kepala pengendara pada frame CCTV berukuran kecil. Pada dataset yang dipakai (2400x1080 piksel), median kotak kepala sekitar 44x38 piksel.
2. Kepala pejalan kaki, pedagang, atau orang di trotoar juga dapat terlihat tanpa helm, tetapi mereka bukan pelanggar.
3. Detektor per frame dapat berganti-ganti keputusan (flicker), sehingga satu pengendara bisa tercatat berkali-kali atau tercatat karena satu deteksi keliru.
4. Sumber video beragam (file, webcam, RTSP), dan sistem harus berjalan di perangkat tanpa GPU.

### 1.3 Rumusan masalah

1. Bagaimana mendeteksi kepala pengendara sepeda motor dengan dan tanpa helm pada CCTV jalan raya Indonesia secara akurat walaupun objeknya kecil?
2. Bagaimana memastikan hanya pengendara sepeda motor (bukan pejalan kaki) yang ditandai sebagai pelanggar?
3. Bagaimana mengubah deteksi per frame menjadi satu catatan pelanggaran per pengendara yang stabil dan disertai bukti?
4. Bagaimana mengukur kualitas sistem dari sudut pandang keputusan tilang, bukan hanya akurasi deteksi kotak?
5. Bagaimana menyediakan alur kerja verifikasi oleh petugas sehingga tidak ada tilang tanpa pemeriksaan manusia?

### 1.4 Tujuan

1. Melatih model YOLO11s untuk mendeteksi kelas `helm` dan `no_helm` pada CCTV jalan Indonesia.
2. Menerapkan pelacakan antar frame dengan konfirmasi multi frame, serta menyediakan filter pengendara berbasis deteksi sepeda motor sebagai modul opsional.
3. Menyediakan metrik tingkat pelanggaran (precision, recall, F1, wrong ticket rate) dan memilih ambang operasi secara jujur pada data validasi.
4. Membangun backend dan dashboard yang mendukung pemantauan langsung, penyimpanan bukti, dan verifikasi petugas.
5. Mendokumentasikan proses rekayasa perangkat lunak dengan model Scrum secara konsisten.

### 1.5 Ruang lingkup dan batasan

| Termasuk | Tidak termasuk |
| --- | --- |
| Deteksi helm dan tanpa helm pada pengendara sepeda motor | Pengenalan nomor polisi otomatis (ANPR); nomor polisi diisi petugas |
| Pelacakan, foto bukti, filter pengendara opsional | Integrasi langsung dengan sistem ETLE atau data registrasi kendaraan |
| Kamera dari file video, webcam, RTSP/HTTP | Penerbitan surat tilang dan pembayaran denda |
| Verifikasi petugas (baru, valid, ditolak) dan statistik | Deteksi pelanggaran lain (lampu merah, kecepatan, boncengan lebih dari satu) |
| Demo dengan video CCTV dummy dari dataset | Uji lapangan pada CCTV milik instansi |

Prinsip utama sistem adalah human in the loop: model hanya menyaring calon pelanggaran, keputusan tilang tetap berada di tangan petugas.

---

## 2. Landasan riset

### 2.1 Deteksi objek satu tahap

YOLO (Redmon dkk., 2016) memformulasikan deteksi objek sebagai satu masalah regresi dari piksel ke kotak dan probabilitas kelas, sehingga deteksi dapat dilakukan secara real time dalam satu kali lintasan jaringan. Keluarga YOLO kemudian berkembang menjadi standar praktis untuk deteksi pada video. Proyek ini memakai YOLO11 dari Ultralytics (Jocher dan Qiu, 2024) versi 8.4.219, yang menyediakan model dalam beberapa ukuran (n, s, m, l, x), pipeline training dengan augmentasi, dan ekspor ke ONNX.

Pemilihan ukuran model mempertimbangkan dua batasan: objek kepala yang kecil menuntut resolusi input tinggi (imgsz 1280), sedangkan inferensi di CPU menuntut model yang ringan. YOLO11s dipilih sebagai titik tengah antara kapasitas dan kecepatan.

### 2.2 Transfer learning dan COCO

Model YOLO11 dilatih awal (pretrained) pada dataset COCO (Lin dkk., 2014) yang berisi 80 kategori objek sehari-hari, termasuk `person` dan `motorcycle`. Proyek ini memanfaatkan COCO dengan dua cara: (1) bobot pretrained YOLO11s sebagai titik awal fine-tuning detektor helm, dan (2) YOLO11n COCO tanpa fine-tuning sebagai detektor sepeda motor untuk filter pengendara opsional. Pengujian menunjukkan bahwa detektor COCO tanpa fine-tuning hampir tidak mengenali sepeda motor pada rekaman CCTV dataset (lihat bagian 4.3 dan 5.2), sehingga cara kedua hanya dipakai sebagai modul opsional.

### 2.3 Optimasi

Training memakai AdamW (Loshchilov dan Hutter, 2019), yaitu Adam dengan weight decay yang dipisahkan dari pembaruan gradien, serta jadwal learning rate cosine (Loshchilov dan Hutter, 2017) yang menurunkan learning rate secara halus menuju akhir training. Early stopping dengan patience 40 epoch menghentikan training jika mAP validasi tidak membaik.

### 2.4 Pelacakan multi objek

Pendekatan tracking-by-detection menghubungkan deteksi antar frame menjadi lintasan (track). SORT (Bewley dkk., 2016) memakai IoU dan filter Kalman, sedangkan ByteTrack (Zhang dkk., 2022) juga memanfaatkan deteksi berconfidence rendah untuk mempertahankan track saat oklusi. Proyek ini menerapkan tracker yang lebih sederhana: pencocokan greedy berdasarkan IoU, dengan jarak pusat ternormalisasi sebagai cadangan ketika kotak tidak tumpang tindih. Alasannya, sistem hanya memproses sekitar 2 frame per detik per kamera dan tujuan tracker adalah menghitung suara mayoritas per pengendara, bukan memprediksi lintasan. Tracker sederhana lebih mudah diuji secara deterministik (16 unit test) dan tidak menambah dependensi.

### 2.5 Dataset

Dataset yang dipakai adalah `edutjie/helmet-detection-in-indonesia` di Kaggle: 590 frame berukuran 2400x1080 dari rekaman layar CCTV jalan di Jakarta, diekspor dari Roboflow dalam format COCO dengan kelas `helm` dan `no_helm`.

| Split | Gambar | Kotak |
| --- | --- | --- |
| Train | 413 | 2656 |
| Valid | 118 | 791 |
| Test | 59 | 380 |
| Total | 590 | 3827 |

Lisensi dataset tercantum sebagai unknown di Kaggle, sehingga dataset hanya dipakai untuk keperluan akademik dan tidak didistribusikan ulang. Frame berasal dari video berurutan, sehingga frame yang hampir identik dapat tersebar di split berbeda. Hal ini dicatat sebagai risiko kebocoran data (lihat bagian 7).

### 2.6 Landasan hukum

| Regulasi | Relevansi |
| --- | --- |
| UU No. 22 Tahun 2009 Pasal 106 ayat (8) | Kewajiban helm SNI bagi pengemudi dan penumpang sepeda motor |
| UU No. 22 Tahun 2009 Pasal 291 | Sanksi pidana kurungan paling lama 1 bulan atau denda paling banyak Rp250.000 |
| UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi | Wajah dan nomor polisi pada foto bukti merupakan data pribadi yang pemrosesannya harus memiliki dasar hukum, terbatas pada tujuan, dan diamankan |

---

## 3. Model SDLC: Agile Scrum

### 3.1 Alasan pemilihan

Tim menerapkan Scrum dengan sprint 2 minggu secara konsisten dari awal sampai rilis.

| Kriteria | Waterfall | Spiral | Scrum (dipilih) |
| --- | --- | --- | --- |
| Kepastian kebutuhan di awal | Harus lengkap sebelum desain | Ditentukan bertahap per putaran | Backlog boleh berubah setiap sprint |
| Ketidakpastian hasil model ML | Baru terlihat di akhir, mahal jika gagal | Ditangani lewat analisis risiko formal | Diketahui setiap sprint lewat increment yang dapat dicoba |
| Beban dokumentasi dan proses | Tinggi di setiap fase | Tinggi (analisis risiko tiap putaran) | Ringan, cukup untuk tim 4 orang |
| Umpan balik pengguna | Di akhir (UAT) | Per putaran | Setiap sprint review |
| Kecocokan dengan jadwal kuliah | Kurang, satu jalur panjang | Kurang, putaran panjang | Baik, sprint 2 minggu selaras dengan pertemuan mingguan |

Alasan utama:

1. Proyek deep learning bersifat eksperimental. Kualitas model baru diketahui setelah training, dan hasilnya dapat mengubah desain (misalnya kebutuhan filter pengendara muncul setelah melihat banyak kepala pejalan kaki terdeteksi). Waterfall menunda risiko ini sampai akhir.
2. Spiral memang berorientasi risiko, tetapi menuntut analisis risiko formal dan prototipe per putaran yang terlalu berat untuk tim mahasiswa dalam satu semester.
3. Scrum memberikan increment yang dapat didemokan setiap dua minggu, sehingga dosen dan perwakilan pengguna dapat memberi umpan balik lebih awal.
4. Tim kecil lintas fungsi (ML, backend, frontend, QA) cocok dengan peran dan acara Scrum.

### 3.2 Peran Scrum

| Peran Scrum | Pemegang | Tanggung jawab |
| --- | --- | --- |
| Product Owner | Dirotasi dari tim, dengan perwakilan kebutuhan petugas ETLE sebagai rujukan | Mengurutkan backlog, menetapkan kriteria penerimaan, menerima increment |
| Scrum Master | Anggota dengan peran QA, dokumentasi, dan PM | Memfasilitasi acara Scrum, menjaga board, menghapus hambatan |
| Developers | Seluruh anggota | Mengerjakan item sprint sampai memenuhi Definition of Done |

### 3.3 Artefak dan acara

| Artefak atau acara | Implementasi |
| --- | --- |
| Product Backlog | `docs/manajemen-proyek/backlog.csv`, diimpor ke board Notion |
| Sprint Backlog | View board yang difilter per sprint |
| Increment | Kode yang sudah di-merge dan lulus test di akhir sprint |
| Sprint planning, daily scrum, review, retrospective | Lihat `docs/manajemen-proyek/README.md` |
| Definition of Done | Pull request direview, test lulus, kriteria penerimaan terpenuhi, dokumentasi diperbarui |

---

## 4. Pelaksanaan Scrum

### 4.1 Product backlog (ringkasan)

Backlog lengkap berisi 30 item di `docs/manajemen-proyek/backlog.csv`. Contoh user story utama:

| ID | User story | Kriteria penerimaan | SP | Prioritas |
| --- | --- | --- | --- | --- |
| PB-01 | Sebagai petugas, saya ingin pejalan kaki tanpa helm tidak ditandai sebagai pelanggar | Model helm hanya dilatih dengan label kepala pengendara; filter pengendara opsional menolak kepala yang tidak berada di atas sepeda motor; test pejalan kaki lulus | 5 | Tinggi |
| PB-02 | Sebagai petugas, saya ingin satu pengendara hanya menghasilkan satu catatan pelanggaran | Konfirmasi 3 dari 6 frame; satu pelanggaran per track | 8 | Tinggi |
| PB-03 | Sebagai petugas, saya ingin foto bukti pengendara dan snapshot penuh | Bukti JPEG dari frame dengan confidence tertinggi | 3 | Tinggi |
| PB-04 | Sebagai petugas, saya ingin mengesahkan atau menolak pelanggaran dan mengisi nomor polisi | Status baru, valid, ditolak; nomor polisi wajib saat sah dan dinormalisasi | 5 | Tinggi |
| PB-05 | Sebagai petugas, saya ingin melihat semua kamera dan status langsung | Stream MJPEG, level aman, waspada, pelanggaran melalui WebSocket | 8 | Tinggi |
| PB-06 | Sebagai Product Owner, saya ingin metrik yang mencerminkan keputusan tilang | Precision, recall, F1, wrong ticket rate; ambang dipilih di valid | 5 | Tinggi |
| PB-07 | Sebagai pimpinan unit, saya ingin rekap pelanggaran | Per status, per kamera, per jam WIB | 3 | Sedang |
| PB-08 | Sebagai petugas, saya ingin menguji satu gambar | Upload maksimal 10 MB, kotak dan ringkasan tampil | 2 | Sedang |

### 4.2 Rencana sprint

| Sprint | Periode | Sprint goal | Item utama | SP |
| --- | --- | --- | --- | --- |
| 1 | 28 Sep sampai 11 Okt 2026 | Masalah terdefinisi dan data siap | Definisi masalah, setup repositori, analisis dataset, konversi COCO ke YOLO | 13 |
| 2 | 12 Okt sampai 25 Okt 2026 | Model pertama terlatih dan terukur | Pipeline training, job Kaggle GPU, metrik pelanggaran | 13 |
| 3 | 26 Okt sampai 8 Nov 2026 | Deteksi menjadi keputusan pelanggaran | Filter pengendara, tracker, foto bukti, CLI video, video dummy | 22 |
| 4 | 9 Nov sampai 22 Nov 2026 | Layanan backend siap dipakai | API kamera dan stream, SQLite, verifikasi, WebSocket, statistik, uji gambar, Dockerfile | 29 |
| 5 | 23 Nov sampai 6 Des 2026 | Dashboard terintegrasi | Monitor, Pelanggaran, Statistik, Uji Gambar, test frontend, deploy Vercel | 28 |
| Rilis | 7 Des sampai 18 Des 2026 | Produk siap dipresentasikan | Training final, deploy backend, pengujian sistem dan UAT, dokumentasi, presentasi | 21 |

### 4.3 Sprint review dan retrospective

**Sprint 1.** Increment: repositori dengan struktur `ml/`, `backend/`, `frontend/`, `tests/`; konversi dataset `ml/data.py` beserta 10 unit test; analisis dataset (jumlah gambar dan kotak per split, ukuran kepala kecil). Umpan balik review: ukuran kepala yang kecil berarti imgsz bawaan 640 kemungkinan tidak cukup. Retrospective: tim sempat mengevaluasi beberapa topik lain sebelum menetapkan Tilang Helm, dan riwayat branch di repositori merekam eksplorasi tersebut. Pelajarannya, kelayakan dataset dan dampak domain perlu dinilai sejak awal. Aksi: setiap item data wajib memiliki ringkasan statistik sebelum dipakai.

**Sprint 2.** Increment: `ml/train.py` (YOLO11s, imgsz 1280, AdamW, cosine LR, augmentasi ringan), `kaggle_job/push.py` yang membungkus kode menjadi kernel Kaggle GPU dengan versi Ultralytics dikunci, serta `ml/metrics.py`. Umpan balik review: mAP saja tidak menjawab pertanyaan "berapa banyak tilang yang salah", sehingga ditambahkan wrong ticket rate dan aturan pemilihan ambang di data validasi. Retrospective: menunggu antrean GPU Kaggle memperlambat iterasi. Aksi: gunakan `--fraction` dan `--dry-run` untuk uji cepat sebelum training penuh.

**Sprint 3.** Increment: filter pengendara, `ViolationTracker` (3 dari 6 frame, satu pelanggaran per pengendara), `evidence_box`, CLI `ml/detect_video.py`, dan pembuat video CCTV dummy. Umpan balik review: demo dengan video dummy berjalan tanpa akses CCTV asli. Retrospective: logika pelanggaran mudah diuji karena dipisahkan dari model. Aksi: semua komponen yang bergantung pada model diuji dengan detektor tiruan.

**Sprint 4.** Increment: backend FastAPI dengan kamera, MJPEG, WebSocket, SQLite, foto bukti, verifikasi, statistik, uji gambar, validasi konfigurasi, perlindungan path traversal, dan Dockerfile; 19 integration test lulus. Umpan balik review: perlu jaminan bahwa tidak ada tilang tanpa verifikasi, sehingga status awal setiap catatan adalah `baru`. Retrospective: kontrak API perlu dibekukan lebih awal agar frontend bisa paralel. Aksi: dokumentasi endpoint di `backend/README.md` dan `/docs` menjadi acuan frontend.

**Sprint 5.** Increment: dashboard React dengan halaman Monitor, Pelanggaran (riwayat dan verifikasi), Statistik, dan Uji Gambar. Test frontend yang usang setelah perubahan domain diperbarui sehingga 59 unit test frontend lulus. Hasil review: keempat halaman terhubung ke API backend, dialog verifikasi mewajibkan nomor polisi sebelum tilang disahkan, dan seluruh 126 test otomatis lulus. Retrospective: perubahan domain menyebabkan sebagian test tertinggal dari kode. Aksi: test diperbarui dalam pull request yang sama dengan perubahan fitur.

**Rilis.** Increment: model final YOLO11s dilatih di Kaggle (2 GPU T4, 150 epoch, sekitar 37 menit) dengan mAP50 test 0,955 dan precision pelanggaran test 0,914 pada ambang 0,25, sehingga kriteria model terpenuhi. Sistem dijalankan ujung ke ujung di localhost dengan tiga kamera dummy (7 dari 13 skenario sistem lulus, 1 gagal, 5 belum diuji).

Temuan terpenting sprint ini muncul saat uji sistem: dengan filter pengendara aktif, tidak satu pun pelanggaran tercatat pada video CCTV dataset. Penelusuran menunjukkan detektor sepeda motor COCO (YOLO11n, bahkan YOLO11m) hampir tidak menemukan sepeda motor pada rekaman tersebut. YOLO11n menemukan 0 motor pada imgsz 960 dan 1280 di frame yang berisi banyak motor, dan YOLO11m hanya 1, karena rekaman berupa tangkapan layar, diambil dari atas, objeknya kecil, dan kualitasnya rendah. Unit test filter tetap lulus karena memakai detektor tiruan, sehingga cacat ini baru terlihat saat model sungguhan dijalankan pada data sungguhan (BUG-03). Keputusan review: filter pengendara dijadikan opsional dan mati secara bawaan, dan penanganan pejalan kaki secara bawaan mengandalkan model helm yang hanya dilatih dengan label kepala pengendara. Setelah perubahan ini, uji CLI menghasilkan 26 pelanggaran pada `cctv_jalan_1` (181 detik) dan 6 pada `cctv_jalan_3` (71 detik). Uji sistem juga menemukan bahwa inferensi CPU sekitar 500 ms per frame tidak memenuhi target 2 frame per detik per kamera (BUG-02).

Retrospective: (1) komponen yang memakai model pra-latih perlu divalidasi dengan data domain sebelum dijadikan bagian wajib alur, bukan hanya dengan test berdetektor tiruan; (2) uji ujung ke ujung dengan model sungguhan perlu dijalankan lebih awal, tidak menunggu pekan rilis; (3) target kinerja perlu diukur pada perangkat sasaran sejak desain. Aksi: tambahkan uji asap (smoke test) dengan model sungguhan pada setiap sprint, dan jadwalkan UAT serta deployment sebelum presentasi.

### 4.4 Burndown ringkas

| Sprint | SP direncanakan | SP selesai |
| --- | --- | --- |
| 1 | 13 | 13 |
| 2 | 13 | 13 |
| 3 | 22 | 22 |
| 4 | 29 | 29 |
| 5 | 28 | 28 |
| Rilis | 21 | 10, sebagian (training final dan dokumentasi selesai, pengujian sistem berjalan sebagian; UAT dan deploy belum) |

---

## 5. Fase SDLC secara rinci

Dalam Scrum, fase-fase berikut tidak berjalan sekali secara berurutan, tetapi diulang dalam skala kecil di setiap sprint. Bagian ini merangkum isi tiap fase untuk keseluruhan proyek.

### 5.1 Analisis kebutuhan

Sumber kebutuhan: regulasi lalu lintas, gambaran kerja ETLE, karakteristik dataset, dan diskusi tim saat backlog refinement.

Kebutuhan fungsional:

| ID | Kebutuhan |
| --- | --- |
| FR-01 | Sistem mendeteksi kepala `helm` dan `no_helm` pada frame CCTV |
| FR-02 | Sistem menyediakan filter pengendara opsional yang hanya menghitung kepala di atas sepeda motor (mati secara bawaan, lihat 5.2) |
| FR-03 | Sistem mengonfirmasi pelanggaran jika pengendara yang sama terlihat tanpa helm minimal 3 dari 6 frame terakhir yang diproses |
| FR-04 | Sistem mencatat satu pelanggaran per pengendara beserta foto bukti dan snapshot |
| FR-05 | Petugas dapat menambah dan menghapus kamera (file video, webcam, RTSP/HTTP) |
| FR-06 | Petugas dapat melihat stream beranotasi dan status kamera secara langsung |
| FR-07 | Petugas dapat mengesahkan atau menolak pelanggaran dan mengisi nomor polisi serta catatan |
| FR-08 | Petugas dapat mencari dan memfilter pelanggaran berdasarkan status, kamera, dan nomor polisi |
| FR-09 | Sistem menyajikan statistik per status, per kamera, dan per jam WIB |
| FR-10 | Petugas dapat menguji satu gambar |

Kebutuhan non-fungsional:

| ID | Kebutuhan | Ukuran |
| --- | --- | --- |
| NFR-01 | Ketepatan keputusan | Precision pelanggaran pada test minimal 0,85 |
| NFR-02 | Kinerja | Memproses 2 frame per detik per kamera di CPU (`TARGET_FPS=2`); hasil uji: belum terpenuhi di CPU (ST-11) |
| NFR-03 | Akuntabilitas | Tidak ada tilang tanpa verifikasi petugas; setiap catatan memiliki bukti |
| NFR-04 | Keamanan | Validasi input, batas ukuran upload 10 MB, perlindungan path traversal, CORS terbatas |
| NFR-05 | Privasi | Bukti hanya disimpan di server dan dibuka melalui aplikasi; sesuai prinsip UU PDP |
| NFR-06 | Portabilitas | Backend berjalan sebagai container Docker; frontend sebagai situs statis |
| NFR-07 | Keterujian | Logika inti teruji otomatis tanpa GPU |

### 5.2 Desain

**Arsitektur.** Sistem terdiri dari tiga lapisan: lapisan ML (`ml/`), layanan backend (`backend/`), dan dashboard (`frontend/`).

```mermaid
flowchart TB
    subgraph Sumber
        V[File video]
        W[Webcam]
        R[RTSP atau HTTP]
    end
    subgraph Backend FastAPI
        CW[CameraWorker per kamera]
        SD[SharedDetector<br/>YOLO11s helm<br/>YOLO11n motor opsional, mati bawaan]
        TR[ViolationTracker]
        ST[(SQLite)]
        SN[Folder snapshots]
        HB[Hub WebSocket]
        API[REST API]
    end
    subgraph Frontend React
        MO[Monitor]
        PL[Pelanggaran]
        SA[Statistik]
        UJ[Uji Gambar]
    end
    V --> CW
    W --> CW
    R --> CW
    CW --> SD --> TR
    TR --> ST
    TR --> SN
    TR --> HB
    ST --> API
    SN --> API
    API --> PL
    API --> SA
    API --> UJ
    HB --> MO
    CW -->|MJPEG| MO
```

**Desain model.**

| Keputusan | Pilihan | Alasan |
| --- | --- | --- |
| Arsitektur | YOLO11s pretrained COCO | Kapasitas cukup untuk objek kecil, masih layak dijalankan di CPU |
| Resolusi input | 1280 | Kepala median 44x38 piksel pada 2400x1080; pada 640 kepala tinggal sekitar 12 piksel |
| Optimizer | AdamW, lr0 0,001, cosine LR | Konvergensi stabil pada dataset kecil |
| Epoch | 150, patience 40 | Memberi waktu cukup, early stopping mencegah overfitting |
| Augmentasi | Mosaic (dimatikan 15 epoch terakhir), mixup 0,05, rotasi 3 derajat, scale 0,5, translate 0,1, flip horizontal, HSV | Variasi posisi dan pencahayaan tanpa merusak bentuk kepala kecil |
| Format deploy | ONNX (imgsz tetap 1280) | Inferensi CPU lewat onnxruntime, tanpa bergantung pada PyTorch saat inferensi |
| Ambang | Dipilih di valid: F1 maksimum dengan precision minimal 0,85; hasilnya 0,25 dan menjadi bawaan `CONF` | Mengutamakan sedikit salah tilang; test tidak dipakai untuk memilih parameter |

**Desain logika pelanggaran.**

1. Filter pengendara opsional (`ml/violation.py:is_rider`, aktif dengan `RIDER_FILTER=true` di backend atau `--rider-filter` di CLI). Rancangan awal mewajibkan filter ini, tetapi uji sistem menunjukkan detektor sepeda motor COCO hampir tidak mengenali motor pada CCTV dataset sehingga semua kepala tertolak dan tidak ada pelanggaran tercatat. Karena itu filter dimatikan secara bawaan. Secara bawaan, penanganan pejalan kaki mengandalkan model helm itu sendiri, yang hanya dilatih dengan label kepala pengendara (pejalan kaki pada frame dataset tidak diberi label). Filter tetap disediakan untuk kamera yang lebih jernih dan untuk pengembangan berikutnya (fine-tuning detektor sepeda motor atau pengendara pada CCTV Indonesia, atau anotasi kotak pengendara). Aturannya: kepala dianggap milik pengendara jika titik pusatnya berada dalam rentang horizontal kotak motor diperlebar 30% di kiri dan kanan, dalam rentang vertikal dari 1,3 kali tinggi motor di atas tepi atas motor sampai 0,6 kali tinggi motor di bawahnya, dan tinggi kepala tidak lebih dari 1,2 kali tinggi motor.
2. Tracker. Deteksi kepala dengan confidence di atas `CONF` dicocokkan ke track yang ada dengan skor IoU (diutamakan) atau jarak pusat ternormalisasi (maksimal 3 kali ukuran kotak). Setiap track menyimpan riwayat 6 observasi terakhir (tanpa helm atau tidak).
3. Konfirmasi. Track dikonfirmasi sebagai pelanggaran saat terlihat di frame saat ini dan memiliki minimal 3 observasi tanpa helm dalam jendela 6. Track yang sudah dikonfirmasi tidak pernah menghasilkan catatan kedua. Track yang hilang lebih dari 4 frame dihapus.
4. Level kamera: `aman` (tidak ada observasi tanpa helm), `waspada` (ada observasi tanpa helm yang belum dikonfirmasi), `pelanggaran` (ada pengendara terkonfirmasi yang masih terlihat).
5. Bukti. Kotak bukti berukuran minimal 220x300 piksel, lebarnya sekitar 5 kali lebar kepala dan tingginya sekitar 8 kali tinggi kepala, dimulai 1,5 kali tinggi kepala di atas kepala, berpusat pada kepala, lalu digeser agar tetap berada di dalam frame. Dengan ukuran ini foto bukti menampilkan pengendara dan sepeda motornya dengan jelas. Bukti memakai observasi dengan confidence tertinggi.

Dengan `TARGET_FPS=2`, pelanggaran paling cepat dikonfirmasi sekitar 1 sampai 1,5 detik setelah pengendara terlihat, cukup untuk kendaraan yang melintas di area pandang kamera.

**Desain data.** Tabel `violations` di SQLite: `id`, `camera_id`, `camera_name`, `track_id`, `conf`, `created_at` (UTC ISO), `snapshot`, `evidence`, `status` (`baru`, `valid`, `ditolak`, dibatasi CHECK), `plate`, `note`. Indeks pada `(camera_id, id)`, `(status, id)`, dan `created_at`.

**Desain API.** Endpoint utama: `/health`, `/cameras` (GET, POST, DELETE), `/cameras/{id}/stream`, `/cameras/{id}/snapshot`, `/detect`, `/violations` (GET dengan paginasi dan filter), `/violations/{id}` (GET, PATCH), `/stats`, `/snapshots/{file}`, dan WebSocket `/ws`. Rincian ada di `backend/README.md`.

**Desain antarmuka.** Empat halaman: Monitor (grid kamera, level, pelanggaran terbaru), Pelanggaran (tabel, filter, dialog verifikasi Sah atau Tolak dengan validasi format nomor polisi seperti `B 1234 XYZ`), Statistik, dan Uji Gambar. Warna kotak: hijau untuk helm, merah untuk tanpa helm, abu-abu untuk kepala yang bukan pengendara.

### 5.3 Implementasi

| Modul | Fungsi |
| --- | --- |
| `ml/config.py` | Kelas, slug dataset, path |
| `ml/data.py` | Pencarian akar dataset, konversi COCO ke YOLO, ringkasan dataset, ground truth untuk evaluasi |
| `ml/train.py` | Training, evaluasi valid dan test, metrik pelanggaran, ekspor ONNX, `metrics.json` |
| `ml/metrics.py` | IoU, klasifikasi TP, salah tilang, latar, FN, sweep dan pemilihan ambang |
| `ml/violation.py` | Struktur deteksi, filter pengendara opsional, tracker, kotak bukti |
| `ml/detect_video.py` | CLI deteksi pada video, stream, atau webcam dengan keluaran video, bukti, CSV |
| `ml/make_dummy_cctv.py` | Mengurutkan frame dataset, memisahkan adegan, menulis video dengan overlay kamera |
| `kaggle_job/push.py` | Membungkus `ml/*.py` dalam base64 menjadi `run.py` kernel Kaggle GPU dan mengirimnya |
| `backend/app/settings.py` | Konfigurasi dari environment variable dengan validasi saat start |
| `backend/app/detector.py` | Pemuatan model helm dan model motor opsional, analisis frame bersama untuk semua kamera |
| `backend/app/camera.py` | Thread per kamera: baca frame, sampling FPS, analisis, anotasi, publikasi status, reconnect dengan backoff |
| `backend/app/manager.py` | Registri kamera, pendaftaran video `samples/`, penyimpanan bukti, publikasi pelanggaran |
| `backend/app/violations.py` | Penyimpanan SQLite, pencarian, pembaruan, statistik |
| `backend/app/routes.py` | Endpoint REST, MJPEG, WebSocket |
| `frontend/src` | Halaman, komponen, hook WebSocket dengan reconnect, klien API |

Konvensi implementasi: kode Python bertipe (type hints), konfigurasi lewat environment variable, tidak ada rahasia di repositori, dan logika yang bergantung pada model diakses melalui antarmuka (`Detector`, `VehicleDetector`) agar dapat diganti dengan versi tiruan saat pengujian.

### 5.4 Pengujian

Ringkasan (rincian di `docs/pengujian.md`):

| Suite | Jumlah | Lulus |
| --- | --- | --- |
| Unit dan integrasi modul ML (`tests/`) | 48 | 48 |
| Integrasi API (`backend/tests/`) | 19 | 19 |
| Unit frontend (Vitest) | 88 | 88 |
| Evaluasi model | Lihat bagian 8 | Kriteria precision minimal 0,85 terpenuhi |
| Pengujian sistem | 13 skenario | 7 lulus, 1 gagal (ST-11 latensi CPU), 5 belum diuji |
| UAT | 10 skenario | Belum dilaksanakan, dijadwalkan bersama pengguna sebelum presentasi |

### 5.5 Deployment

| Komponen | Platform | Catatan |
| --- | --- | --- |
| Training | Kaggle Notebooks (GPU) | `py -m kaggle_job.push`, keluaran `best.pt`, `best.onnx`, `metrics.json` |
| Aplikasi mode browser | Vercel | Root Directory `frontend`, `VITE_API_URL` kosong; model berjalan di browser lewat ONNX Runtime Web, data di IndexedDB |
| Backend mode server (opsional) | Container Docker dengan RAM dan CPU memadai | Image `python:3.12-slim`, PyTorch CPU, OpenCV headless; model di volume `/app/models`; `CORS_ORIGIN` diisi domain Vercel |
| Demo lokal | Laptop Windows | Backend uvicorn, frontend Vite, video dummy di `samples/` |

Keputusan desain: backend Python membutuhkan proses yang terus hidup dan komputasi berat, sehingga tidak cocok untuk Vercel maupun paket gratis dengan RAM 512 MB. Karena itu inferensi, pelacakan, dan penyimpanan juga disediakan di browser. Pada laptop dengan GPU, satu frame selesai sekitar 90 ms dan tiga kamera mencapai 2 frame per detik. Konsekuensinya, data hanya ada di perangkat masing-masing dan CCTV RTSP tetap membutuhkan mode server.

### 5.6 Pemeliharaan

1. Pemantauan kualitas di lapangan: rasio pelanggaran berstatus `ditolak` terhadap total yang diverifikasi menjadi indikator salah tilang di dunia nyata.
2. Retraining berkala: frame dari kamera baru, kondisi malam, dan hujan dikumpulkan, dianotasi, lalu dipakai untuk fine-tuning ulang. Split dibuat per video atau per lokasi untuk menghindari kebocoran.
3. Versi model: setiap model disimpan bersama `metrics.json` dan ambangnya; ambang `CONF` di backend diperbarui mengikuti hasil validasi.
4. Dependensi: versi Ultralytics dikunci (8.4.219) agar hasil training dan ekspor dapat diulang.
5. Retensi data: foto bukti yang ditolak atau melewati masa retensi dihapus sesuai kebijakan pelindungan data.

### 5.7 Alat dan platform per fase

| Fase | Alat dan platform |
| --- | --- |
| Perencanaan dan kebutuhan | Notion (board Scrum), grup chat tim, Google Meet atau panggilan singkat |
| Desain | Mermaid (diagram arsitektur), Markdown, OpenAPI otomatis dari FastAPI (`/docs`) |
| Data dan training | Kaggle Datasets, Kaggle Notebooks GPU, Kaggle CLI, Ultralytics 8.4.219, PyTorch, Roboflow (sumber ekspor dataset) |
| Implementasi | Python 3.12, FastAPI, Uvicorn, OpenCV, ONNX Runtime, SQLite, React, Vite, TypeScript, Tailwind CSS, React Router, Visual Studio Code |
| Pengujian | pytest, FastAPI TestClient, Vitest, Testing Library, jsdom |
| Kontrol versi | Git, GitHub (branch, pull request, review) |
| Deployment | Vercel, ONNX Runtime Web (WebGPU dan WebAssembly), Docker untuk mode server |
| Pemeliharaan | Log backend, statistik `/stats`, `metrics.json` per versi model |

---

## 6. Kontrol versi

### 6.1 Repositori

Kode disimpan di GitHub. Data, bobot model, video, dan database tidak di-commit (`.gitignore` mengecualikan `data/`, `runs/`, `models/`, `samples/`, `backend_data/`, `*.pt`, `*.onnx`, `*.mp4`), sehingga repositori tetap ringan dan tidak menyebarkan data pribadi.

### 6.2 Strategi branch

| Branch | Fungsi |
| --- | --- |
| `main` | Versi stabil yang siap didemokan; hanya diubah melalui pull request |
| `tilang-helm` | Branch integrasi topik Tilang Helm selama pengembangan |
| `feat/<nama-fitur>`, `fix/<nama-bug>`, `docs/<topik>` | Branch kerja per item backlog, dibuat dari branch integrasi |
| Branch pribadi anggota | Eksperimen individu, tidak di-merge langsung ke `main` |

Alur: buat branch dari branch integrasi, commit kecil dan sering, buka pull request yang menautkan item backlog, minimal satu anggota lain mereview, test harus lulus, lalu merge. Di akhir sprint, branch integrasi di-merge ke `main` setelah sprint review.

### 6.3 Konvensi commit

Tim memakai pola Conventional Commits: `<tipe>(<ruang lingkup opsional>): <ringkasan>`.

| Tipe | Pemakaian | Contoh |
| --- | --- | --- |
| `feat` | Fitur baru | `feat(backend): FastAPI service for helmet violation detection with officer verification and statistics` |
| `fix` | Perbaikan bug | `fix(frontend): perbarui test label kelas` |
| `docs` | Dokumentasi | `docs: move READMEs out of code repo` |
| `test` | Menambah atau mengubah test | `test(ml): tambah kasus pejalan kaki` |
| `build` | Build dan deployment | `build: add Railway config for backend deploy` |
| `chore` | Pekerjaan rutin | `chore: remove waste sorting project` |
| `refactor` | Perubahan struktur tanpa mengubah perilaku | `refactor(backend): pisahkan serialisasi` |

---

## 7. Analisis risiko

Skala: kemungkinan dan dampak Rendah, Sedang, Tinggi.

| No | Risiko | Kemungkinan | Dampak | Mitigasi |
| --- | --- | --- | --- | --- |
| R1 | Kebocoran data antar split: frame berurutan dari video yang sama tersebar di train dan test sehingga metrik terlalu optimistis | Tinggi | Tinggi | Tidak memakai test untuk memilih parameter; melaporkan keterbatasan secara terbuka; uji tambahan dengan video di luar dataset (ST-10); ke depan membuat split per video atau per lokasi |
| R2 | Dataset kecil (590 gambar, satu kota) sehingga model kurang general | Tinggi | Tinggi | Transfer learning dari COCO, augmentasi, early stopping; rencana penambahan data dari kamera lain |
| R3 | Kondisi malam, hujan, silau, dan kamera buram menurunkan akurasi | Tinggi | Sedang | Augmentasi HSV; konfirmasi multi frame; verifikasi petugas; pengumpulan data malam dan hujan untuk retraining |
| R4 | Oklusi (pengendara tertutup kendaraan lain, boncengan, kepala bertumpuk) | Sedang | Sedang | Tracker mempertahankan track hingga 4 frame hilang; jendela 3 dari 6; petugas dapat menolak |
| R5 | Privasi: foto bukti memuat wajah dan nomor polisi yang termasuk data pribadi menurut UU PDP No. 27 Tahun 2022 | Tinggi | Tinggi | Pemrosesan terbatas pada tujuan penegakan hukum; bukti disimpan di server, tidak di repositori; akses hanya melalui aplikasi; retensi dan penghapusan terjadwal; ke depan autentikasi petugas dan penyamaran wajah pihak lain |
| R6 | Salah tilang (pengendara berhelm atau bukan pengendara ditandai) | Sedang | Tinggi | Ambang 0,25 dipilih dengan syarat precision minimal 0,85 (test: precision 0,914, wrong ticket rate 0,005); model helm hanya dilatih dengan label kepala pengendara; status awal `baru` dan wajib verifikasi petugas; penolakan dicatat. Filter pengendara COCO terbukti tidak andal pada CCTV dataset sehingga hanya opsional; ke depan fine-tuning detektor sepeda motor atau pengendara pada CCTV Indonesia |
| R7 | Latensi CPU tinggi pada imgsz 1280 sehingga kamera tertinggal (terjadi: sekitar 500 ms per frame, 0,58 frame per detik per kamera untuk tiga kamera) | Tinggi | Sedang | Sampling frame (`TARGET_FPS`); model ONNX; satu detektor dipakai bersama; tindak lanjut: GPU, imgsz 960, varian YOLO11n, atau lebih sedikit kamera per server |
| R8 | Aspek hukum: keabsahan bukti elektronik dan kewenangan penindakan berada pada kepolisian | Sedang | Tinggi | Sistem diposisikan sebagai alat bantu penyaringan; keputusan dan penerbitan tilang tetap oleh petugas berwenang; jejak audit (status, catatan) tersimpan |
| R9 | Lisensi dataset tercantum unknown | Sedang | Sedang | Dipakai terbatas untuk keperluan akademik, tidak didistribusikan ulang, sumber dicantumkan |
| R10 | Kuota atau antrean GPU Kaggle membatasi eksperimen | Sedang | Sedang | Uji cepat dengan `--fraction`; konfigurasi dikunci sebelum training penuh |
| R11 | Pergeseran domain pada demo webcam (sudut dekat, bukan CCTV atas) | Tinggi | Rendah | Demo utama memakai video dummy; webcam sebagai pelengkap; latihan demo |
| R12 | Kerja paralel menimbulkan konflik kode dan perubahan kontrak API | Sedang | Sedang | Branch per fitur, pull request dan review, kontrak API terdokumentasi, test integrasi |

---

## 8. Hasil

### 8.1 Model

| Metrik | Nilai |
| --- | --- |
| Epoch berjalan | 150 (early stopping tidak terpicu) |
| Lama training | 0,617 jam (sekitar 37 menit) di Kaggle, 2 GPU T4 |
| Precision dan recall box test | 0,934 dan 0,919 |
| mAP50 test | 0,955 (valid 0,970) |
| mAP50-95 test | 0,688 (valid 0,718) |
| mAP50 `helm` (test) | 0,939 |
| mAP50 `no_helm` (test) | 0,971 |
| Ambang operasi (dipilih di valid) | 0,25 |
| Precision pelanggaran (test) | 0,914 |
| Recall pelanggaran (test) | 0,934 |
| F1 pelanggaran (test) | 0,923 |
| Wrong ticket rate (test) | 0,005 (1 dari 185 yang ditandai adalah pengendara berhelm) |

Kriteria penerimaan model (precision pelanggaran test minimal 0,85) terpenuhi. Rincian per kelas dan per split ada di `docs/pengujian.md` bagian 6.

### 8.2 Perangkat lunak

1. Pipeline ML lengkap: konversi dataset, training Kaggle GPU satu perintah, evaluasi, pemilihan ambang, ekspor ONNX.
2. Logika pelanggaran yang menghasilkan satu catatan per pengendara dengan foto bukti yang memperlihatkan pengendara dan sepeda motor, ditambah filter pengendara opsional. Pada uji CLI, video `cctv_jalan_1` (181 detik) menghasilkan 26 pelanggaran dengan pelanggaran pertama pada detik 2,0, dan `cctv_jalan_3` (71 detik) menghasilkan 6 pelanggaran.
3. Backend FastAPI dengan kamera multi sumber, stream MJPEG, WebSocket, penyimpanan bukti, verifikasi petugas, dan statistik, siap dijalankan sebagai container.
4. Dashboard React dengan empat halaman: Monitor, Pelanggaran, Statistik, dan Uji Gambar.
5. 155 test otomatis, seluruhnya lulus (48 modul ML, 19 API, 88 frontend).
6. Dokumentasi: README, portofolio, pengujian, proposal PKM-KC, materi presentasi, backlog siap impor.

### 8.3 Kesimpulan

1. Deteksi pelanggaran helm dari CCTV dapat dibangun dengan YOLO11s yang di-fine-tune pada resolusi tinggi (imgsz 1280), karena kepala pengendara pada CCTV berukuran kecil. Pada data uji model mencapai mAP50 0,955, dan pada ambang 0,25 precision pelanggaran 0,914, recall 0,934, serta wrong ticket rate 0,005.
2. Akurasi deteksi kotak saja tidak cukup untuk sistem tilang. Konfirmasi multi frame dan metrik tingkat pelanggaran (terutama wrong ticket rate) diperlukan agar keputusan sistem dapat dipercaya.
3. Model pra-latih COCO tidak dapat dipakai begitu saja pada CCTV Indonesia. Detektor sepeda motor COCO hampir tidak mengenali motor pada rekaman dataset sehingga filter pengendara justru menghilangkan semua pelanggaran. Filter dijadikan opsional, dan pelajaran ini hanya terlihat melalui uji ujung ke ujung dengan model dan data sungguhan.
4. Prinsip human in the loop menjadikan sistem alat bantu yang mengurangi beban petugas, bukan pengganti kewenangan petugas.
5. Scrum membantu tim menghadapi ketidakpastian hasil model dengan increment dan umpan balik setiap dua minggu.

### 8.4 Keterbatasan dan pengembangan

1. Metrik berpotensi optimistis karena frame berurutan; perlu dataset dengan split per lokasi.
2. Belum ada pengenalan nomor polisi otomatis, autentikasi petugas, dan jejak audit per pengguna.
3. Belum diuji pada kondisi malam dan hujan secara sistematis.
4. Filter pengendara belum andal pada CCTV dataset; secara bawaan pejalan kaki tanpa helm hanya disaring oleh model helm, sehingga verifikasi petugas tetap menjadi pengaman utama.
5. Inferensi CPU sekitar 500 ms per frame pada imgsz 1280, belum memenuhi target 2 frame per detik per kamera untuk tiga kamera. Target tercapai pada mode browser dengan GPU, tetapi perangkat tanpa GPU tetap lambat (sekitar 0,1 frame per detik per kamera pada uji GPU dimatikan).
6. UAT bersama pengguna belum dilaksanakan. Build untuk Vercel sudah diuji lokal, publikasi URL belum dilakukan.
7. Pengembangan berikutnya: fine-tuning detektor sepeda motor atau pengendara pada CCTV Indonesia (atau anotasi kotak pengendara), akselerasi GPU atau imgsz 960, ANPR, deteksi penumpang tanpa helm secara terpisah, perangkat edge, penyamaran wajah pihak yang tidak terlibat, dan uji coba bersama instansi.

---

## 9. Kontribusi tim

| Nama | Peran yang diusulkan | Area tanggung jawab |
| --- | --- | --- |
| Jason Kenneth | ML engineer | Dataset, training, evaluasi, logika pelanggaran |
| Michael Artha Imannuel | Backend engineer | FastAPI, penyimpanan, WebSocket, Docker |
| Elbert | Frontend engineer | Dashboard React, integrasi API, deploy Vercel |
| Arron Christian | QA, dokumentasi, dan project manager | Pengujian sistem dan UAT, dokumentasi, board Scrum, presentasi |

Pembagian peran di atas adalah usulan. Pembagian akhir dikonfirmasi oleh seluruh anggota tim, dan setiap anggota tetap terlibat lintas area sesuai prinsip tim lintas fungsi dalam Scrum.

---

## 10. Daftar pustaka

1. Bewley, A., Ge, Z., Ott, L., Ramos, F., dan Upcroft, B. (2016). Simple Online and Realtime Tracking. *IEEE International Conference on Image Processing (ICIP)*.
2. Boehm, B. W. (1988). A Spiral Model of Software Development and Enhancement. *Computer*, 21(5), 61-72.
3. edutjie. Helmet Detection in Indonesia [dataset]. Kaggle. https://www.kaggle.com/datasets/edutjie/helmet-detection-in-indonesia
4. Jocher, G., dan Qiu, J. (2024). Ultralytics YOLO11 (versi 11.0.0) [perangkat lunak]. https://github.com/ultralytics/ultralytics
5. Lin, T.-Y., Maire, M., Belongie, S., Hays, J., Perona, P., Ramanan, D., Dollar, P., dan Zitnick, C. L. (2014). Microsoft COCO: Common Objects in Context. *European Conference on Computer Vision (ECCV)*.
6. Loshchilov, I., dan Hutter, F. (2017). SGDR: Stochastic Gradient Descent with Warm Restarts. *International Conference on Learning Representations (ICLR)*.
7. Loshchilov, I., dan Hutter, F. (2019). Decoupled Weight Decay Regularization. *International Conference on Learning Representations (ICLR)*.
8. Redmon, J., Divvala, S., Girshick, R., dan Farhadi, A. (2016). You Only Look Once: Unified, Real-Time Object Detection. *IEEE Conference on Computer Vision and Pattern Recognition (CVPR)*.
9. Royce, W. W. (1970). Managing the Development of Large Software Systems. *Proceedings of IEEE WESCON*.
10. Schwaber, K., dan Sutherland, J. (2020). *The Scrum Guide*. https://scrumguides.org
11. Undang-Undang Republik Indonesia Nomor 22 Tahun 2009 tentang Lalu Lintas dan Angkutan Jalan.
12. Undang-Undang Republik Indonesia Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi.
13. World Health Organization. Road traffic injuries [fact sheet]. https://www.who.int/news-room/fact-sheets/detail/road-traffic-injuries
14. Zhang, Y., Sun, P., Jiang, Y., Yu, D., Weng, F., Yuan, Z., Luo, P., Liu, W., dan Wang, X. (2022). ByteTrack: Multi-Object Tracking by Associating Every Detection Box. *European Conference on Computer Vision (ECCV)*.
