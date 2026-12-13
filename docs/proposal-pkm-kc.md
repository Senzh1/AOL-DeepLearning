# Proposal PKM Karsa Cipta

---

## Halaman Judul

**PROPOSAL PROGRAM KREATIVITAS MAHASISWA**

**TILANG HELM: SISTEM DETEKSI PENGENDARA SEPEDA MOTOR TANPA HELM BERBASIS DEEP LEARNING DARI CCTV JALAN RAYA UNTUK MENDUKUNG PENEGAKAN HUKUM LALU LINTAS ELEKTRONIK**

**BIDANG KEGIATAN: PKM KARSA CIPTA (PKM-KC)**

Diusulkan oleh:

| Peran | Nama | NIM | Angkatan |
| --- | --- | --- | --- |
| Ketua | Jason Kenneth | [[ISI]] | [[ISI]] |
| Anggota | Michael Artha Imannuel | [[ISI]] | [[ISI]] |
| Anggota | Elbert | [[ISI]] | [[ISI]] |
| Anggota | Arron Christian | [[ISI]] | [[ISI]] |

Dosen pendamping: [[ISI]]

[[ISI]] (nama perguruan tinggi)

[[ISI]] (kota), 2026

---

## Daftar Isi

1. Ringkasan
2. BAB 1 Pendahuluan
3. BAB 2 Tinjauan Pustaka
4. BAB 3 Tahap Pelaksanaan
5. BAB 4 Biaya dan Jadwal Kegiatan
6. Daftar Pustaka
7. Lampiran

---

## Ringkasan

Undang-Undang Nomor 22 Tahun 2009 Pasal 106 ayat (8) mewajibkan pengemudi dan penumpang sepeda motor memakai helm berstandar SNI, dan WHO menyatakan penggunaan helm yang benar dapat menurunkan risiko cedera fatal sebesar 42% dan cedera kepala sebesar 69%. Pelanggaran tidak memakai helm masih sering terjadi, sedangkan pemeriksaan rekaman CCTV oleh petugas secara manual tidak sebanding dengan jumlah kamera dan kendaraan. Program Electronic Traffic Law Enforcement (ETLE) Korlantas Polri membutuhkan alat bantu yang dapat menyaring calon pelanggaran secara otomatis tanpa menghilangkan peran petugas.

Kegiatan ini bertujuan menghasilkan purwarupa sistem Tilang Helm, yaitu perangkat lunak yang membaca video CCTV jalan raya, mendeteksi kepala pengendara dengan dan tanpa helm menggunakan model deep learning YOLO11s yang dilatih pada CCTV jalan Indonesia dengan label kepala pengendara, melacak pengendara antar frame, dan mencatat satu pelanggaran per pengendara lengkap dengan foto bukti. Setiap catatan wajib diverifikasi petugas melalui dashboard web sebelum menjadi tilang. Kualitas sistem diukur tidak hanya dengan mAP, tetapi juga dengan precision, recall, dan tingkat salah tilang (wrong ticket rate) pada keputusan pelanggaran.

Tim telah memiliki prototipe awal yang mencakup pipeline training, logika pelanggaran, backend, dan dashboard, dengan hasil awal mAP50 pada data uji sebesar 0,955 dan, pada ambang 0,25 yang dipilih di data validasi, precision pelanggaran 0,914, recall 0,934, dan tingkat salah tilang 0,005. Uji prototipe juga menunjukkan bahwa detektor sepeda motor COCO tanpa fine-tuning hampir tidak mengenali motor pada CCTV dataset, sehingga filter pengendara saat ini bersifat opsional. Kegiatan PKM-KC ini akan menyempurnakan prototipe tersebut dengan data dari kamera baru (termasuk kondisi malam dan hujan), fine-tuning detektor sepeda motor atau pengendara pada CCTV Indonesia, percepatan inferensi, uji coba pada kamera fisik, penguatan aspek pelindungan data pribadi sesuai UU No. 27 Tahun 2022, serta uji pengguna bersama perwakilan petugas. Luaran yang ditargetkan adalah purwarupa sistem yang berfungsi, laporan kemajuan, laporan akhir, dan akun media sosial dokumentasi kegiatan.

Kata kunci: deteksi helm, YOLO11, CCTV, ETLE, human in the loop

---

## BAB 1 Pendahuluan

### 1.1 Latar Belakang

Sepeda motor merupakan kendaraan yang paling banyak digunakan masyarakat Indonesia untuk mobilitas harian. Helm adalah pelindung utama pengendara, sehingga pemakaiannya diwajibkan dalam Pasal 106 ayat (8) Undang-Undang Nomor 22 Tahun 2009 tentang Lalu Lintas dan Angkutan Jalan, dengan sanksi dalam Pasal 291 berupa pidana kurungan paling lama 1 bulan atau denda paling banyak Rp250.000. WHO menyatakan penggunaan helm yang benar dapat menurunkan risiko cedera fatal sebesar 42% dan risiko cedera kepala sebesar 69%.

Kepolisian telah menerapkan ETLE, yaitu penindakan pelanggaran lalu lintas berbasis kamera. Tantangan yang muncul adalah volume rekaman yang sangat besar. Petugas tidak dapat menonton seluruh rekaman dari banyak kamera secara terus menerus, sehingga banyak pelanggaran helm tidak tertindak, dan pemeriksaan manual cenderung lambat serta tidak konsisten.

Kemajuan deep learning, khususnya deteksi objek satu tahap seperti YOLO, memungkinkan kamera mendeteksi objek secara real time. Namun penerapan pada tilang helm memiliki tantangan khusus: kepala pengendara pada CCTV sangat kecil (pada dataset yang digunakan tim, median kotak kepala sekitar 44x38 piksel pada frame 2400x1080), pejalan kaki tanpa helm dapat ikut terdeteksi, dan keputusan per frame dapat berubah-ubah sehingga satu pengendara tercatat berkali-kali. Kesalahan tilang juga berdampak langsung pada masyarakat.

Tim mengusulkan Tilang Helm, sistem yang memadukan detektor helm hasil fine-tuning, pelacakan antar frame, filter pengendara berbasis deteksi sepeda motor, dan verifikasi petugas. Prototipe awal tim mencapai mAP50 0,955 dan precision pelanggaran 0,914 pada data uji, tetapi juga menunjukkan bahwa detektor sepeda motor COCO tanpa fine-tuning hampir tidak mengenali motor pada rekaman CCTV Indonesia (0 motor oleh YOLO11n dan 1 motor oleh YOLO11m pada frame yang berisi banyak motor). Karena itu salah satu fokus kegiatan ini adalah melatih detektor sepeda motor atau pengendara yang sesuai domain CCTV Indonesia. Sistem diposisikan sebagai alat bantu penyaringan: model menandai calon pelanggaran, petugas yang berwenang memutuskan.

### 1.2 Rumusan Masalah

1. Bagaimana merancang model deep learning yang mampu mendeteksi kepala pengendara sepeda motor dengan dan tanpa helm pada CCTV jalan raya Indonesia, walaupun ukuran objeknya kecil?
2. Bagaimana mencegah pejalan kaki dan orang di sekitar jalan yang tidak memakai helm tercatat sebagai pelanggar?
3. Bagaimana menghasilkan satu catatan pelanggaran per pengendara yang stabil dan disertai bukti visual?
4. Bagaimana mengukur kualitas sistem dari sudut pandang keputusan tilang, termasuk tingkat salah tilang?
5. Bagaimana menyediakan alur verifikasi petugas dan pelindungan data pribadi pada bukti pelanggaran?

### 1.3 Tujuan

1. Menghasilkan model YOLO11s untuk kelas `helm` dan `no_helm` yang dilatih pada CCTV jalan Indonesia dengan resolusi input 1280.
2. Menerapkan pelacakan dengan aturan konfirmasi 3 dari 6 frame, serta melatih detektor sepeda motor atau pengendara pada CCTV Indonesia agar filter pengendara dapat diaktifkan secara andal.
3. Menetapkan ambang operasi berdasarkan data validasi dengan syarat precision pelanggaran minimal 0,85 (pada prototipe awal: ambang 0,25, precision test 0,914), lalu melaporkan kinerja pada data uji dan data dari kamera baru.
4. Membangun purwarupa backend dan dashboard yang mendukung pemantauan langsung, penyimpanan bukti, verifikasi petugas, dan statistik.
5. Menguji purwarupa pada kamera fisik dan bersama perwakilan pengguna.

### 1.4 Luaran

| No | Jenis luaran | Keterangan |
| --- | --- | --- |
| 1 | Laporan kemajuan | Sesuai pedoman PKM tahun berjalan |
| 2 | Laporan akhir | Sesuai pedoman PKM tahun berjalan |
| 3 | Purwarupa sistem Tilang Helm | Model terlatih, backend, dashboard web, dan panduan instalasi |
| 4 | Akun media sosial | Dokumentasi kegiatan dan video demo |
| 5 | Luaran tambahan | Draf artikel ilmiah dan pengajuan hak cipta program komputer |

### 1.5 Manfaat

| Pihak | Manfaat |
| --- | --- |
| Petugas ETLE | Beban pemeriksaan rekaman berkurang karena hanya memeriksa calon pelanggaran yang sudah tersaring dan dilengkapi bukti |
| Masyarakat | Penindakan lebih konsisten dan adil, risiko salah tilang ditekan melalui verifikasi manusia, dan kesadaran memakai helm meningkat |
| Pemerintah daerah dan kepolisian | Data statistik pelanggaran per lokasi dan per jam untuk perencanaan patroli dan edukasi |
| Mahasiswa | Penerapan deep learning dan rekayasa perangkat lunak pada masalah nyata di bidang transportasi |

---

## BAB 2 Tinjauan Pustaka

### 2.1 Regulasi helm dan ETLE

Pasal 106 ayat (8) UU No. 22 Tahun 2009 mewajibkan pengemudi dan penumpang sepeda motor memakai helm SNI, dan Pasal 291 mengatur sanksinya. ETLE yang dikelola Korlantas Polri memanfaatkan kamera untuk merekam pelanggaran, kemudian petugas memverifikasi dan menerbitkan surat konfirmasi kepada pemilik kendaraan. Purwarupa yang diusulkan menempati tahap penyaringan sebelum verifikasi tersebut.

### 2.2 Deteksi objek dengan YOLO

Redmon dkk. (2016) memperkenalkan YOLO yang memprediksi kotak dan kelas objek dalam satu kali lintasan jaringan sehingga cocok untuk video real time. Generasi terbaru, YOLO11 dari Ultralytics (Jocher dan Qiu, 2024), menyediakan model berbagai ukuran serta ekspor ke ONNX untuk inferensi pada CPU. Model dilatih awal pada COCO (Lin dkk., 2014), dataset 80 kategori objek yang juga memuat kategori sepeda motor, sehingga dapat dimanfaatkan untuk transfer learning. Namun uji prototipe tim menunjukkan bahwa detektor sepeda motor COCO tanpa fine-tuning hampir tidak mengenali motor pada rekaman CCTV Indonesia yang diambil dari atas, berukuran kecil, dan berkualitas rendah, sehingga fine-tuning pada data domain tetap diperlukan.

### 2.3 Pelacakan objek

Metode tracking-by-detection menghubungkan deteksi antar frame. SORT (Bewley dkk., 2016) memakai IoU dan filter Kalman, sedangkan ByteTrack (Zhang dkk., 2022) memanfaatkan pula deteksi berconfidence rendah untuk menjaga track saat oklusi. Purwarupa ini memakai pencocokan berbasis IoU dan jarak pusat yang lebih sederhana, karena tujuannya menghitung suara mayoritas per pengendara pada laju 1 sampai 2 frame per detik.

### 2.4 Dataset helm Indonesia

Dataset `edutjie/helmet-detection-in-indonesia` di Kaggle memuat 590 frame 2400x1080 dari rekaman CCTV jalan di Jakarta dengan kelas `helm` dan `no_helm` (train 413 gambar, valid 118, test 59). Frame berasal dari video berurutan sehingga terdapat risiko frame mirip di split berbeda. Kegiatan ini akan menambah data dari kamera lain dengan split per lokasi untuk evaluasi yang lebih jujur.

### 2.5 Pelindungan data pribadi

Foto bukti pelanggaran memuat wajah dan nomor polisi. UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi mengatur bahwa pemrosesan data pribadi harus memiliki dasar yang sah, terbatas pada tujuan, dan dijaga keamanannya. Purwarupa akan menerapkan penyimpanan bukti di server, akses melalui aplikasi, dan kebijakan retensi.

### 2.6 Kebaruan

Dibanding deteksi helm per frame yang umum dijumpai, purwarupa ini menggabungkan (1) konfirmasi multi frame dengan jaminan satu pelanggaran per pengendara, (2) metrik tingkat keputusan tilang dengan pemilihan ambang di data validasi, (3) foto bukti yang memperlihatkan pengendara dan sepeda motornya (minimal 220x300 piksel), (4) alur verifikasi petugas yang terintegrasi dengan bukti visual, dan (5) filter pengendara berbasis geometri kepala dan sepeda motor yang akan diandalkan setelah detektor sepeda motor di-fine-tune pada CCTV Indonesia.

---

## BAB 3 Tahap Pelaksanaan

Pelaksanaan memakai pendekatan Agile Scrum dengan sprint 2 minggu selama 4 bulan.

| No | Tahap | Kegiatan | Indikator capaian |
| --- | --- | --- | --- |
| 1 | Studi literatur dan analisis kebutuhan | Kajian regulasi, alur ETLE, dan metode deteksi; wawancara perwakilan petugas | Dokumen kebutuhan dan product backlog |
| 2 | Pengumpulan dan anotasi data | Perekaman jalan dari lokasi yang diizinkan, termasuk malam dan hujan; anotasi `helm` dan `no_helm` serta kotak sepeda motor atau pengendara; split per lokasi | Dataset tambahan beranotasi dengan ringkasan statistik |
| 3 | Pelatihan dan evaluasi model | Fine-tuning YOLO11s imgsz 1280; fine-tuning detektor sepeda motor atau pengendara; evaluasi mAP per kelas; metrik pelanggaran; pemilihan ambang di valid | Laporan metrik; precision pelanggaran test minimal 0,85 (prototipe awal 0,914); detektor motor menemukan motor pada CCTV domain |
| 4 | Pengembangan perangkat lunak | Penyempurnaan backend, dashboard, autentikasi petugas, retensi bukti | Purwarupa berjalan dengan seluruh test otomatis lulus |
| 5 | Integrasi perangkat keras | Pemasangan kamera IP dan perangkat inferensi lokal; optimasi inferensi (imgsz 960, model lebih kecil, atau akselerator) | Sistem memproses minimal 2 frame per detik per kamera (prototipe awal di CPU: sekitar 500 ms per frame) |
| 6 | Pengujian sistem dan pengguna | Skenario sistem, UAT bersama perwakilan petugas | Tabel hasil uji dan daftar perbaikan |
| 7 | Evaluasi dan pelaporan | Analisis hasil, laporan kemajuan, laporan akhir, publikasi | Laporan dan luaran terunggah |

Gambaran alur sistem:

```mermaid
flowchart LR
    A[Kamera CCTV] --> B[Deteksi kepala YOLO11s]
    A -.-> C[Opsional: deteksi sepeda motor<br/>di-fine-tune pada CCTV Indonesia]
    B --> D[Filter pengendara opsional]
    C -.-> D
    D --> E[Pelacakan dan konfirmasi 3 dari 6 frame]
    E --> F[Catatan pelanggaran dan foto bukti]
    F --> G[Verifikasi petugas]
    G --> H[Tilang diproses oleh pihak berwenang]
```

---

## BAB 4 Biaya dan Jadwal Kegiatan

### 4.1 Anggaran Biaya

Rekapitulasi anggaran (rincian di Lampiran 2). Besaran dan komposisi disesuaikan dengan ketentuan pedoman PKM tahun berjalan.

| No | Jenis pengeluaran | Sumber dana | Besaran dana (Rp) |
| --- | --- | --- | --- |
| 1 | Bahan habis pakai (komponen purwarupa, ATK) | Belmawa | 4.900.000 |
| 2 | Sewa dan jasa (server cloud, domain, paket data) | Belmawa | 2.400.000 |
| 3 | Transportasi lokal | Belmawa | 1.200.000 |
| | | Perguruan tinggi | 450.000 |
| 4 | Lain-lain (dokumentasi, publikasi, cetak poster) | Perguruan tinggi | 550.000 |
| | **Jumlah** | | **9.500.000** |
| | Rekap sumber dana | Belmawa | 8.500.000 |
| | | Perguruan tinggi | 1.000.000 |

### 4.2 Jadwal Kegiatan

| No | Kegiatan | Bulan 1 | Bulan 2 | Bulan 3 | Bulan 4 | Penanggung jawab |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Studi literatur dan analisis kebutuhan | X | | | | Arron Christian |
| 2 | Pengumpulan dan anotasi data | X | X | | | Jason Kenneth |
| 3 | Pelatihan dan evaluasi model | | X | X | | Jason Kenneth |
| 4 | Pengembangan backend | X | X | X | | Michael Artha Imannuel |
| 5 | Pengembangan dashboard | | X | X | | Elbert |
| 6 | Integrasi perangkat keras | | | X | | Michael Artha Imannuel |
| 7 | Pengujian sistem dan UAT | | | X | X | Arron Christian |
| 8 | Laporan kemajuan | | X | | | Arron Christian |
| 9 | Laporan akhir dan publikasi | | | | X | Seluruh tim |

Penanggung jawab di atas adalah usulan dan dikonfirmasi oleh tim.

---

## Daftar Pustaka

1. Bewley, A., Ge, Z., Ott, L., Ramos, F., dan Upcroft, B. (2016). Simple Online and Realtime Tracking. *IEEE International Conference on Image Processing (ICIP)*.
2. edutjie. Helmet Detection in Indonesia [dataset]. Kaggle. https://www.kaggle.com/datasets/edutjie/helmet-detection-in-indonesia
3. Jocher, G., dan Qiu, J. (2024). Ultralytics YOLO11 (versi 11.0.0) [perangkat lunak]. https://github.com/ultralytics/ultralytics
4. Lin, T.-Y., Maire, M., Belongie, S., Hays, J., Perona, P., Ramanan, D., Dollar, P., dan Zitnick, C. L. (2014). Microsoft COCO: Common Objects in Context. *European Conference on Computer Vision (ECCV)*.
5. Redmon, J., Divvala, S., Girshick, R., dan Farhadi, A. (2016). You Only Look Once: Unified, Real-Time Object Detection. *IEEE Conference on Computer Vision and Pattern Recognition (CVPR)*.
6. Undang-Undang Republik Indonesia Nomor 22 Tahun 2009 tentang Lalu Lintas dan Angkutan Jalan.
7. Undang-Undang Republik Indonesia Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi.
8. World Health Organization. Road traffic injuries [fact sheet]. https://www.who.int/news-room/fact-sheets/detail/road-traffic-injuries
9. Zhang, Y., Sun, P., Jiang, Y., Yu, D., Weng, F., Yuan, Z., Luo, P., Liu, W., dan Wang, X. (2022). ByteTrack: Multi-Object Tracking by Associating Every Detection Box. *European Conference on Computer Vision (ECCV)*.

---

## Lampiran

### Daftar lampiran

1. Lampiran 1. Biodata ketua, anggota, dan dosen pendamping
2. Lampiran 2. Justifikasi anggaran kegiatan
3. Lampiran 3. Susunan tim pelaksana dan pembagian tugas
4. Lampiran 4. Surat pernyataan ketua pelaksana
5. Lampiran 5. Gambaran teknologi yang akan dikembangkan

### Lampiran 2. Justifikasi anggaran kegiatan

**1. Bahan habis pakai**

| Material | Justifikasi pemakaian | Kuantitas | Harga satuan (Rp) | Jumlah (Rp) |
| --- | --- | --- | --- | --- |
| Kamera IP CCTV outdoor | Uji coba pada kamera fisik | 2 unit | 650.000 | 1.300.000 |
| Mini PC untuk inferensi lokal | Menjalankan backend dan model di lokasi uji | 1 unit | 2.500.000 | 2.500.000 |
| Media penyimpanan (SSD) | Menyimpan rekaman uji dan dataset tambahan | 1 unit | 450.000 | 450.000 |
| Kabel jaringan, adaptor daya, bracket kamera | Instalasi kamera uji | 1 paket | 400.000 | 400.000 |
| ATK dan cetak dokumen | Formulir izin, laporan, lembar UAT | 1 paket | 250.000 | 250.000 |
| | | | Subtotal | 4.900.000 |

**2. Sewa dan jasa**

| Material | Justifikasi pemakaian | Kuantitas | Harga satuan (Rp) | Jumlah (Rp) |
| --- | --- | --- | --- | --- |
| Server cloud backend | Hosting backend untuk dashboard daring | 4 bulan | 250.000 | 1.000.000 |
| Domain | Alamat dashboard | 1 tahun | 200.000 | 200.000 |
| Paket data internet | Unggah data, training daring, koordinasi | 4 orang x 4 bulan | 75.000 | 1.200.000 |
| | | | Subtotal | 2.400.000 |

**3. Transportasi lokal**

| Material | Justifikasi perjalanan | Kuantitas | Harga satuan (Rp) | Jumlah (Rp) |
| --- | --- | --- | --- | --- |
| Perjalanan pengambilan data | Perekaman di lokasi yang diizinkan | 6 kali x 4 orang | 50.000 | 1.200.000 |
| Koordinasi dengan mitra | Diskusi kebutuhan dan UAT dengan perwakilan petugas | 3 kali | 150.000 | 450.000 |
| | | | Subtotal | 1.650.000 |

**4. Lain-lain**

| Material | Justifikasi | Kuantitas | Harga satuan (Rp) | Jumlah (Rp) |
| --- | --- | --- | --- | --- |
| Dokumentasi dan publikasi media sosial | Video demo dan konten kegiatan | 1 paket | 300.000 | 300.000 |
| Cetak poster dan banner | Pameran dan presentasi | 1 paket | 250.000 | 250.000 |
| | | | Subtotal | 550.000 |

| | Total anggaran | | | 9.500.000 |
| --- | --- | --- | --- | --- |

### Lampiran 3. Susunan tim pelaksana dan pembagian tugas

| No | Nama / NIM | Program studi | Bidang ilmu | Alokasi waktu (jam/minggu) | Uraian tugas |
| --- | --- | --- | --- | --- | --- |
| 1 | Jason Kenneth / [[ISI]] | [[ISI]] | [[ISI]] | 10 | Ketua; data, pelatihan, dan evaluasi model |
| 2 | Michael Artha Imannuel / [[ISI]] | [[ISI]] | [[ISI]] | 10 | Backend, integrasi perangkat keras, deployment |
| 3 | Elbert / [[ISI]] | [[ISI]] | [[ISI]] | 10 | Dashboard web dan pengalaman pengguna |
| 4 | Arron Christian / [[ISI]] | [[ISI]] | [[ISI]] | 10 | Pengujian, dokumentasi, manajemen proyek, pelaporan |

Pembagian tugas di atas adalah usulan dan dikonfirmasi oleh tim.

### Lampiran 5. Gambaran teknologi yang akan dikembangkan

1. Model deteksi kepala `helm` dan `no_helm` berbasis YOLO11s (imgsz 1280), diekspor ke ONNX; prototipe awal: mAP50 test 0,955, mAP50-95 test 0,688.
2. Filter pengendara opsional berbasis detektor sepeda motor; saat ini YOLO11n COCO (mati secara bawaan karena tidak andal pada CCTV dataset), akan diganti detektor hasil fine-tuning.
3. Tracker berbasis IoU dan jarak pusat dengan konfirmasi 3 dari 6 frame dan satu pelanggaran per pengendara.
4. Backend FastAPI: kamera file, webcam, dan RTSP; stream MJPEG; WebSocket; SQLite; foto bukti; verifikasi petugas; statistik.
5. Dashboard React: Monitor, Pelanggaran (verifikasi), Statistik, Uji Gambar.
6. Hasil uji prototipe di localhost dengan tiga kamera dummy: 25 pelanggaran tercatat otomatis dalam beberapa menit, satu catatan per pengendara, foto bukti memperlihatkan pengendara dan sepeda motor.
7. Tangkapan layar dashboard dan contoh foto bukti: [[ISI]]
