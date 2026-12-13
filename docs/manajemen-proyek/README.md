# Manajemen Proyek Tilang Helm

Folder ini berisi product backlog dalam format CSV yang dapat diimpor ke alat manajemen proyek, beserta panduan menyiapkan board Scrum.

## Isi

| File | Keterangan |
| --- | --- |
| `backlog.csv` | Product backlog (user story, sprint, status, prioritas, story points, label, kriteria penerimaan) |

Kolom CSV:

| Kolom | Isi | Nilai yang dipakai |
| --- | --- | --- |
| Judul | Nama item backlog | Teks singkat |
| Deskripsi | User story dengan pola "Sebagai ..., saya ingin ..., agar ..." | Teks |
| Sprint | Sprint tempat item dikerjakan | Sprint 1 sampai Sprint 5, Rilis |
| Status | Posisi item di board | Belum Mulai, Dalam Proses, Selesai |
| Prioritas | Urutan kepentingan | Tinggi, Sedang, Rendah |
| Story Points | Estimasi usaha relatif (Fibonacci) | 1, 2, 3, 5, 8 |
| Label | Area kerja | ML, Data, Backend, Frontend, DevOps, QA, Dokumentasi, Demo |
| Kriteria Penerimaan | Syarat item dianggap selesai, dipisah titik koma | Teks |

## Jadwal sprint

| Sprint | Periode | Sprint goal |
| --- | --- | --- |
| Sprint 1 | 28 September sampai 11 Oktober 2026 | Masalah terdefinisi, repositori siap, dataset dianalisis dan dikonversi |
| Sprint 2 | 12 Oktober sampai 25 Oktober 2026 | Pipeline training, training Kaggle GPU, dan metrik pelanggaran |
| Sprint 3 | 26 Oktober sampai 8 November 2026 | Logika pelanggaran: filter pengendara, tracker, bukti, CLI, video dummy |
| Sprint 4 | 9 November sampai 22 November 2026 | Backend FastAPI lengkap dan Dockerfile |
| Sprint 5 | 23 November sampai 6 Desember 2026 | Dashboard frontend dan integrasi |
| Rilis | 7 Desember sampai 18 Desember 2026 | Training final, UAT, deployment, dokumentasi, presentasi |

## Menyiapkan board di Notion (disarankan)

1. Buka halaman kosong di workspace tim, klik menu titik tiga di kanan atas, pilih **Import**, lalu **CSV**. Pilih `backlog.csv`. Notion membuat database dengan satu baris per item.
2. Ubah tipe properti:
   - `Status` menjadi **Select** (atau **Status**) dengan opsi Belum Mulai, Dalam Proses, Selesai.
   - `Sprint` dan `Prioritas` menjadi **Select**.
   - `Story Points` menjadi **Number**.
   - `Label` menjadi **Multi-select**. Jika nilai berisi titik koma masih terbaca sebagai satu opsi, pisahkan secara manual menjadi beberapa opsi.
3. Tambahkan properti **Person** bernama `PIC` dan isi penanggung jawab tiap item saat sprint planning.
4. Tambahkan view baru bertipe **Board**, kelompokkan berdasarkan `Status`. Ini menjadi Scrum board harian.
5. Tambahkan view **Table** dengan filter `Sprint` sama dengan sprint berjalan sebagai Sprint Backlog, dan view **Table** tanpa filter yang diurutkan berdasarkan `Prioritas` sebagai Product Backlog.
6. Opsional: tambahkan properti **Date** `Tanggal Selesai` dan view **Timeline** untuk melihat jadwal.
7. Bagikan halaman ke seluruh anggota tim dan dosen dengan akses yang sesuai.

## Menyiapkan board di Trello

Trello tidak menyediakan impor CSV bawaan di semua paket. Pilihan yang dapat dipakai:

1. Buat board baru dengan list: **Product Backlog**, **Sprint Backlog**, **Dalam Proses**, **Review**, **Selesai**.
2. Buat label warna sesuai kolom `Label` (ML, Backend, Frontend, DevOps, QA, Dokumentasi, Demo) dan label prioritas.
3. Jika paket Trello tim mendukung impor CSV atau memakai Power-Up impor, petakan kolom `Judul` ke nama kartu, `Deskripsi` dan `Kriteria Penerimaan` ke deskripsi kartu, `Label` ke label, dan `Status` ke list.
4. Jika tidak, salin item secara manual. Tulis `Kriteria Penerimaan` sebagai checklist di dalam kartu agar mudah dicentang saat review.
5. Story points dapat ditulis di awal judul kartu, misalnya `[5] Pipeline training YOLO11s`.

## Alternatif Jira

Jira mendukung impor CSV melalui menu impor issue. Petakan `Judul` ke Summary, `Deskripsi` ke Description, `Prioritas` ke Priority, `Story Points` ke Story point estimate, `Label` ke Labels, dan `Sprint` ke Sprint.

## Ritme Scrum tim

| Kegiatan | Waktu | Durasi | Keluaran |
| --- | --- | --- | --- |
| Sprint planning | Hari pertama sprint | 60 menit | Sprint goal dan sprint backlog |
| Daily scrum | Setiap hari kerja melalui grup chat atau panggilan singkat | 15 menit | Kemajuan, rencana, hambatan |
| Backlog refinement | Pertengahan sprint | 30 menit | Item berikutnya sudah jelas dan diestimasi |
| Sprint review | Hari terakhir sprint | 45 menit | Demo increment, umpan balik |
| Sprint retrospective | Setelah review | 30 menit | Satu sampai tiga aksi perbaikan |

Definition of Done untuk setiap item: kode di-merge ke branch utama melalui pull request yang sudah direview satu anggota lain, test terkait lulus, kriteria penerimaan terpenuhi, dan dokumentasi yang terdampak diperbarui.
