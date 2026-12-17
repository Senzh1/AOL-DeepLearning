# Dokumentasi Pengujian Tilang Helm

Dokumen ini mencatat strategi, kasus uji, dan hasil pengujian sistem Tilang Helm pada empat tingkat: unit, integrasi, sistem, dan penerimaan (UAT). Pengujian model deep learning dicatat terpisah karena hasilnya bergantung pada proses training di Kaggle.

## 1. Strategi pengujian

| Tingkat | Tujuan | Objek uji | Alat | Lokasi |
| --- | --- | --- | --- | --- |
| Unit | Memastikan setiap fungsi kecil benar secara terpisah | Konversi dataset, metrik, tracker, filter pengendara, pembuat video dummy, utilitas frontend | pytest, Vitest, Testing Library | `tests/`, `frontend/src/**/*.test.ts*` |
| Integrasi | Memastikan komponen bekerja bersama | Pipeline `detect_video.run` dengan model tiruan, API FastAPI + CameraWorker + SQLite + WebSocket | pytest, FastAPI TestClient, OpenCV | `tests/test_detect_video.py`, `backend/tests/test_api.py` |
| Evaluasi model | Mengukur kualitas deteksi dan kualitas keputusan tilang | YOLO11s hasil training | Ultralytics `val`, `ml/metrics.py` | `runs/.../metrics.json` |
| Sistem | Memastikan alur ujung ke ujung berjalan di lingkungan nyata | Backend + frontend + model + video dummy / webcam | Browser, video dummy, webcam, CLI `ml.detect_video` | Skenario ST pada bagian 7 |
| Penerimaan (UAT) | Memastikan kebutuhan pengguna (petugas) terpenuhi | Fitur sesuai user story | Skenario UAT bersama perwakilan pengguna | Bagian 8 |

Prinsip yang dipakai:

- Model deep learning diganti dengan detektor tiruan (`FakeDetector`, `FakeVehicles`, `FakeModel`) pada unit dan integration test, sehingga logika aplikasi dapat diuji secara deterministik tanpa GPU dan tanpa bobot model.
- Data uji dibuat di folder sementara (`tmp_path`) sehingga pengujian tidak menyentuh data asli.
- Setiap bug yang ditemukan diubah menjadi kasus uji sebelum diperbaiki (regression test).

## 2. Lingkungan pengujian

| Item | Nilai |
| --- | --- |
| Tanggal eksekusi | 13 Desember 2026 |
| Sistem operasi | Windows 11 Home 64-bit |
| Python | 3.12.4 |
| pytest | 9.2.0 (plugin anyio 4.12.1) |
| Node.js / Vitest | Node.js 22, Vitest 5 (sesuai `frontend/package.json`) |
| Branch | `tilang-helm` |
| Perintah | `py -m pytest tests -v`, `py -m pytest backend/tests -v`, `npx vitest run --reporter=verbose` (di folder `frontend`) |

## 3. Rekap hasil

| Suite | Tingkat | Jumlah test | Lulus | Gagal | Durasi |
| --- | --- | --- | --- | --- | --- |
| `tests/` (modul ml) | Unit dan integrasi | 53 | 53 | 0 | 1,30 s |
| `backend/tests/` | Integrasi API | 19 | 19 | 0 | 3,73 s |
| `frontend/src` | Unit frontend | 94 | 94 | 0 | - |
| Total otomatis | | 166 | 166 | 0 | |
| Pengujian sistem | Sistem | 13 skenario | 7 | 1 | 5 belum diuji |
| UAT | Penerimaan | 10 skenario | | | Belum dilaksanakan |

Seluruh test otomatis (Python dan frontend) lulus. Evaluasi model memenuhi kriteria penerimaan (bagian 6). Satu skenario sistem gagal (ST-11, latensi CPU) dan dicatat sebagai keterbatasan yang diketahui (BUG-02).

## 4. Pengujian unit

### 4.1 Modul ML (`tests/`)

Rekap per file:

| File | Modul yang diuji | Jumlah | Lulus |
| --- | --- | --- | --- |
| `tests/test_data.py` | `ml/data.py` | 15 | 15 |
| `tests/test_detect_video.py` | `ml/detect_video.py` | 9 | 9 |
| `tests/test_make_dummy_cctv.py` | `ml/make_dummy_cctv.py` | 5 | 5 |
| `tests/test_metrics.py` | `ml/metrics.py` | 8 | 8 |
| `tests/test_violation.py` | `ml/violation.py` | 16 | 16 |
| Total | | 53 | 53 |

Rincian kasus uji:

| ID | Test | Yang diverifikasi | Status |
| --- | --- | --- | --- |
| UT-D01 | `test_category_map_ignores_supercategory` | Kategori induk Roboflow diabaikan, hanya `helm` dan `no_helm` dipetakan | Lulus |
| UT-D02 | `test_coco_box_to_row_normalizes_and_clips` | Kotak COCO dinormalisasi ke format YOLO dan dipotong di batas gambar | Lulus |
| UT-D03 | `test_coco_to_rows_keeps_empty_images_and_skips_unknown` | Gambar tanpa anotasi tetap ada sebagai negatif, kelas asing dilewati | Lulus |
| UT-D04 | `test_find_coco_root` | Akar dataset ditemukan dari folder train, valid, test | Lulus |
| UT-D05 | `test_find_coco_root_requires_all_splits` | Error jika salah satu split hilang | Lulus |
| UT-D06 | `test_build_yolo` | Struktur YOLO dan `data.yaml` terbentuk benar | Lulus |
| UT-D07 | `test_label_round_trip` | Tulis lalu baca label menghasilkan nilai yang sama | Lulus |
| UT-D08 | `test_label_path_for_uses_last_images_folder` | Path label diturunkan dari folder `images` terakhir | Lulus |
| UT-D09 | `test_row_to_xyxy_and_ground_truth` | Konversi label ke koordinat piksel untuk evaluasi | Lulus |
| UT-D10 | `test_list_images_filters_extensions` | Hanya ekstensi gambar yang dibaca | Lulus |
| UT-V01 | `test_parse_source` | `"0"` menjadi index webcam, teks lain menjadi path atau URL | Lulus |
| UT-V02 | `test_valid_fps_and_step` | FPS tidak valid jatuh ke 25, langkah sampling dihitung benar | Lulus |
| UT-V03 | `test_detections_from_result_filters_unknown_classes` | Kelas di luar `helm` dan `no_helm` dibuang | Lulus |
| UT-V04 | `test_draw_functions_keep_shape` | Anotasi kotak dan banner tidak mengubah ukuran frame | Lulus |
| IT-V05 | `test_run_records_one_violation_with_evidence` | Pipeline video mencatat tepat satu pelanggaran beserta foto bukti dan baris CSV | Lulus |
| IT-V06 | `test_run_rider_filter_blocks_pedestrian` | Saat filter pengendara opsional diaktifkan, kepala tanpa helm yang tidak berada di atas motor tidak menjadi pelanggaran | Lulus |
| IT-V07 | `test_run_helmet_only_is_safe` | Video yang hanya berisi pengendara berhelm berstatus aman | Lulus |
| UT-V08 | `test_run_bad_source` | Sumber video yang tidak ada menimbulkan `RuntimeError` | Lulus |
| UT-V09 | `test_parse_args_defaults` | Nilai bawaan CLI (conf 0,25, imgsz 1280, fps 2, model pengendara `yolo11n.pt`, filter pengendara mati) | Lulus |
| UT-C01 | `test_frame_index` | Nomor frame diambil dari nama file Roboflow | Lulus |
| UT-C02 | `test_ordered_frames_sorts_numerically_across_folders` | Frame diurutkan numerik lintas split | Lulus |
| UT-C03 | `test_split_scenes_on_big_change` | Perubahan visual besar memisahkan adegan | Lulus |
| UT-C04 | `test_overlay_and_write_video` | Overlay nama kamera, waktu, REC dan penulisan video | Lulus |
| UT-C05 | `test_main_writes_longest_scenes` | Adegan terpanjang dipilih sebagai kamera dummy | Lulus |
| UT-M01 | `test_iou` | Perhitungan IoU | Lulus |
| UT-M02 | `test_true_positive_wrong_ticket_and_background` | Klasifikasi deteksi menjadi benar, salah tilang (helm), atau latar | Lulus |
| UT-M03 | `test_threshold_and_missed_violation` | Ambang confidence dan pelanggaran yang terlewat (FN) | Lulus |
| UT-M04 | `test_each_ground_truth_matched_once` | Satu ground truth hanya dicocokkan sekali | Lulus |
| UT-M05 | `test_report_aggregates_images` | Agregasi lintas gambar | Lulus |
| UT-M06 | `test_empty_report_has_zero_rates` | Tidak ada pembagian dengan nol | Lulus |
| UT-M07 | `test_sweep_and_best_threshold` | Sweep ambang dan pemilihan F1 maksimum dengan syarat precision | Lulus |
| UT-M08 | `test_best_threshold_falls_back_when_nothing_eligible` | Fallback jika tidak ada ambang yang memenuhi syarat precision | Lulus |
| UT-T01 | `test_detection_geometry` | Lebar, tinggi, pusat kotak | Lulus |
| UT-T02 | `test_invalid_config` | `min_hits` harus di antara 1 dan `window` | Lulus |
| UT-T03 | `test_confirms_after_min_hits_and_only_once` | Pelanggaran dikonfirmasi setelah 3 hit dan hanya sekali per track | Lulus |
| UT-T04 | `test_helmet_rider_never_violates` | Pengendara berhelm tidak pernah menjadi pelanggaran | Lulus |
| UT-T05 | `test_low_confidence_ignored` | Deteksi di bawah ambang diabaikan | Lulus |
| UT-T06 | `test_two_riders_counted_separately` | Dua pengendara mendapat track berbeda | Lulus |
| UT-T07 | `test_far_jump_starts_new_track` | Lompatan posisi jauh membuat track baru | Lulus |
| UT-T08 | `test_track_dropped_after_max_missed_then_new_id` | Track dihapus setelah hilang melebihi batas | Lulus |
| UT-T09 | `test_short_gap_keeps_track` | Hilang sebentar (oklusi singkat) tidak memutus track | Lulus |
| UT-T10 | `test_flicker_between_classes_uses_majority_window` | Kelas yang berganti-ganti dinilai dengan jendela 3 dari 6 | Lulus |
| UT-T11 | `test_best_evidence_box_is_highest_confidence` | Foto bukti memakai kotak dengan confidence tertinggi | Lulus |
| UT-T12 | `test_reset` | Reset tracker | Lulus |
| UT-T13 | `test_match_score_prefers_overlap` | Pasangan yang tumpang tindih diutamakan | Lulus |
| UT-T14 | `test_is_rider` | Aturan geometri kepala di atas sepeda motor (modul filter opsional) | Lulus |
| UT-T15 | `test_rider_flags` | Penandaan pengendara untuk banyak deteksi (modul filter opsional) | Lulus |
| UT-T16 | `test_evidence_box_expands_and_clips` | Kotak bukti minimal 220x300 piksel, sekitar 5 kali lebar dan 8 kali tinggi kepala, digeser agar tetap di dalam frame | Lulus |

Catatan: IT-V05 sampai IT-V07 menguji `run()` secara utuh (OpenCV, tracker, filter pengendara, penulisan bukti) dengan model tiruan, sehingga diklasifikasikan sebagai integration test walaupun berada di folder `tests/`.

### 4.2 Bukti eksekusi

```
py -m pytest tests -q
................................................                         [100%]
53 passed in 1.30s

py -m pytest backend/tests -q
...................                                                      [100%]
19 passed in 3.73s
```

### 4.3 Frontend (`frontend/src`)

Cakupan: klien API (health, kamera, deteksi, daftar dan PATCH pelanggaran, statistik, penanganan error), parsing pesan WebSocket `status` dan `violation`, reconnect WebSocket, skala dan penggambaran kotak (warna helm, tanpa helm, bukan pengendara, sepeda motor), label level dan status, validasi nomor polisi, helper statistik, serta dialog verifikasi petugas.

| File | Jumlah | Lulus | Gagal |
| --- | --- | --- | --- |
| `src/components/CameraViewer.test.tsx` | 4 | 4 | 0 |
| `src/components/ViolationDialog.test.tsx` | 5 | 5 | 0 |
| `src/engine/camera.test.ts` | 3 | 3 | 0 |
| `src/engine/detector.test.ts` | 2 | 2 | 0 |
| `src/engine/store.test.ts` | 5 | 5 | 0 |
| `src/engine/tracker.test.ts` | 9 | 9 | 0 |
| `src/engine/yolo.test.ts` | 4 | 4 | 0 |
| `src/hooks/useReconnectingWebSocket.test.tsx` | 10 | 10 | 0 |
| `src/lib/api.test.ts` | 16 | 16 | 0 |
| `src/lib/boxes.test.ts` | 15 | 15 | 0 |
| `src/lib/cctv.test.ts` | 3 | 3 | 0 |
| `src/lib/live.test.ts` | 2 | 2 | 0 |
| `src/lib/stats.test.ts` | 4 | 4 | 0 |
| `src/lib/violations.test.ts` | 9 | 9 | 0 |
| `src/lib/zoom.test.ts` | 3 | 3 | 0 |
| Total | 94 | 94 | 0 |

| ID | Test | Status |
| --- | --- | --- |
| FE-D01 | ViolationDialog: shows the evidence crop and the full snapshot | Lulus |
| FE-D02 | ViolationDialog: requires a plate number before approving | Lulus |
| FE-D03 | ViolationDialog: uppercases the plate and approves the ticket | Lulus |
| FE-D04 | ViolationDialog: rejects a detection without needing a plate | Lulus |
| FE-D05 | ViolationDialog: shows the server error inline and keeps the dialog open | Lulus |
| FE-W01 | backoffDelay: doubles each attempt and caps at the maximum | Lulus |
| FE-W02 | parseLiveMessage: accepts status messages | Lulus |
| FE-W03 | parseLiveMessage: accepts violation messages | Lulus |
| FE-W04 | parseLiveMessage: rejects invalid payloads | Lulus |
| FE-W05 | useReconnectingWebSocket: connects, reports open and forwards messages | Lulus |
| FE-W06 | useReconnectingWebSocket: reconnects with exponential backoff and resets after success | Lulus |
| FE-W07 | useReconnectingWebSocket: never waits longer than the maximum delay | Lulus |
| FE-W08 | useReconnectingWebSocket: reconnects immediately on demand | Lulus |
| FE-W09 | useReconnectingWebSocket: closes the socket and stops retrying on unmount | Lulus |
| FE-W10 | useReconnectingWebSocket: uses the latest message handler without reconnecting | Lulus |
| FE-A01 | config: falls back to the default base url and strips trailing slashes | Lulus |
| FE-A02 | config: derives websocket urls from the api base | Lulus |
| FE-A03 | config: joins relative snapshot paths and keeps absolute urls | Lulus |
| FE-A04 | violationSearch: only includes provided and meaningful params | Lulus |
| FE-A05 | api client: reads health including the rider filter flag | Lulus |
| FE-A06 | api client: creates a camera with a json body | Lulus |
| FE-A07 | api client: handles 204 on delete and encodes the id | Lulus |
| FE-A08 | api client: builds stream and snapshot urls | Lulus |
| FE-A09 | api client: sends the image as multipart field named image | Lulus |
| FE-A10 | api client: lists violations with server side pagination params | Lulus |
| FE-A11 | api client: patches a violation for officer verification | Lulus |
| FE-A12 | api client: reads stats | Lulus |
| FE-A13 | api client: turns error responses into ApiError with the detail message | Lulus |
| FE-A14 | api client: falls back to a generic message when the error body is not json | Lulus |
| FE-A15 | api client: reports network failures as status 0 | Lulus |
| FE-A16 | api client: rethrows aborts untouched | Lulus |
| FE-B01 | scaleFactor: computes independent x and y factors | Lulus |
| FE-B02 | scaleFactor: returns zero for an empty source | Lulus |
| FE-B03 | scaleBox: maps model coordinates to display coordinates | Lulus |
| FE-B04 | scaleBox: upscales for small source images | Lulus |
| FE-B05 | scaleBox: clamps boxes that leave the image and normalizes swapped corners | Lulus |
| FE-B06 | toBox: accepts four finite numbers and rejects the rest | Lulus |
| FE-B07 | containedSize: fits inside the container keeping aspect ratio | Lulus |
| FE-B08 | detection kinds and labels: classifies helm, rider violations and bystanders | Lulus |
| FE-B09 | detection kinds and labels: styles helm green, violations red and bystanders grey dashed | Lulus |
| FE-B10 | detection kinds and labels: formats confidence as a rounded percentage | Lulus |
| FE-B11 | detection kinds and labels: uses Indonesian labels | Lulus |
| FE-B12 | detection kinds and labels: lists violations first, then helm, then bystanders | Lulus |
| FE-B13 | detection kinds and labels: puts labels above the box unless there is no room | Lulus |
| FE-B14 | drawDetections: strokes each scaled box with its style and writes its label | Lulus |
| FE-B15 | drawDetections: draws motorcycle boxes first without labels and skips malformed ones | Lulus |
| FE-S01 | stats helpers: fills all 24 hours and ignores invalid entries | Lulus |
| FE-S02 | stats helpers: computes bar widths relative to the maximum | Lulus |
| FE-S03 | stats helpers: finds the busiest hour | Lulus |
| FE-S04 | stats helpers: sorts cameras by count then name and computes shares | Lulus |
| FE-V01 | status mapping: labels statuses for officers | Lulus |
| FE-V02 | status mapping: recognizes only known statuses | Lulus |
| FE-V03 | level mapping: labels camera levels and falls back to aman | Lulus |
| FE-V04 | plates: uppercases and strips unexpected characters while typing | Lulus |
| FE-V05 | plates: formats plates with single spaces between parts | Lulus |
| FE-V06 | plates: validates Indonesian plate numbers | Lulus |
| FE-V07 | list helpers: prepends new violations once and caps the list | Lulus |
| FE-V08 | list helpers: replaces an updated violation in place | Lulus |
| FE-V09 | list helpers: describes the visible range | Lulus |

## 5. Pengujian integrasi API (`backend/tests/test_api.py`)

Fixture pada `backend/tests/conftest.py` membuat aplikasi FastAPI lengkap dengan `FakeDetector` (satu kepala `no_helm` dan satu `helm`), `FakeVehicles` (satu sepeda motor), video sintetis 20 frame, database SQLite dan folder snapshot di direktori sementara. CameraWorker, tracker, hub WebSocket dan penyimpanan berjalan sungguhan. Fixture bawaan memakai filter pengendara mati (sama dengan bawaan backend); test yang memakai `FakeVehicles` menguji modul filter opsional.

| ID | Test | Skenario | Hasil yang diharapkan | Status |
| --- | --- | --- | --- | --- |
| IT-B01 | `test_health_with_detector` | GET `/health` dengan model | `model_loaded: true`, nama model | Lulus |
| IT-B02 | `test_health_with_rider_filter` | Health dengan detektor motor | `rider_filter: true` | Lulus |
| IT-B03 | `test_health_without_model` | Health tanpa file model | `model_loaded: false` | Lulus |
| IT-B04 | `test_detect_without_model_is_503` | Upload gambar tanpa model | HTTP 503 dengan pesan | Lulus |
| IT-B05 | `test_camera_crud` | Tambah, daftar, hapus kamera | 201, muncul di daftar, 204, 404 setelah dihapus | Lulus |
| IT-B06 | `test_create_camera_invalid` | File tidak ada, nama kosong, field hilang | HTTP 422 | Lulus |
| IT-B07 | `test_camera_snapshot_and_fps` | Snapshot frame terakhir | JPEG, FPS lebih dari 0 | Lulus |
| IT-B08 | `test_detect_image` | Uji satu gambar | Daftar deteksi dan ringkasan helm, no_helm, pelanggaran | Lulus |
| IT-B09 | `test_detect_with_rider_filter` | Uji gambar dengan filter pengendara | Hanya kepala di atas motor bertanda `rider` | Lulus |
| IT-B10 | `test_detect_bad_and_large_image` | File bukan gambar, file lebih dari 10 MB | HTTP 400 dan 413 | Lulus |
| IT-B11 | `test_violation_recorded_and_verified` | Pelanggaran tercatat lalu diverifikasi petugas | Status `baru`, foto bukti dan snapshot berupa JPEG, PATCH ke `valid` dengan nomor polisi dinormalisasi (` b 1234  xyz ` menjadi `B 1234 XYZ`), catatan tersimpan, filter `status`, `camera_id`, pencarian `q` bekerja, nilai tidak valid 422, id tidak ada 404 | Lulus |
| IT-B12 | `test_one_violation_per_rider` | Pengendara yang sama terus terlihat | Hanya satu catatan pelanggaran | Lulus |
| IT-B13 | `test_stats` | Rekap statistik | Total, hari ini, per status, per kamera, 24 jam | Lulus |
| IT-B14 | `test_no_violation_for_pedestrian` | Filter pengendara aktif, tidak ada sepeda motor di frame | Tidak ada pelanggaran | Lulus |
| IT-B15 | `test_snapshot_traversal_rejected` | Path traversal pada `/snapshots` | HTTP 404 | Lulus |
| IT-B16 | `test_websocket_receives_status_and_violation` | Berlangganan `/ws` | Pesan `status` dan `violation` diterima | Lulus |
| IT-B17 | `test_samples_registered_on_startup` | Video di `samples/` | Didaftarkan otomatis sebagai kamera, file non-video diabaikan | Lulus |
| IT-B18 | `test_settings_validation` | Environment variable valid dan tidak valid | Nilai terbaca, bawaan `rider_filter` false, `RIDER_FILTER=1` mengaktifkan filter, nilai salah ditolak | Lulus |
| IT-B19 | `test_cors_header` | Request dari origin frontend | Header `access-control-allow-origin` sesuai | Lulus |

## 6. Evaluasi model

### 6.1 Protokol

1. Dataset dikonversi dari COCO Roboflow ke format YOLO tanpa mengubah split bawaan: train 413 gambar (2656 kotak), valid 118 gambar (791 kotak), test 59 gambar (380 kotak).
2. YOLO11s dilatih pada split train di Kaggle GPU (imgsz 1280, AdamW, lr0 0,001, cosine LR, 150 epoch, patience 40, seed 42).
3. Bobot terbaik dievaluasi pada split valid dan test (mAP50 dan mAP50-95 per kelas).
4. Metrik tingkat pelanggaran dihitung dengan `ml/metrics.py`: deteksi `no_helm` di atas ambang dicocokkan ke ground truth dengan IoU minimal 0,5. Hasil dicocokkan ke `no_helm` dihitung benar (TP), ke `helm` dihitung salah tilang, dan tanpa pasangan dihitung latar.
5. Ambang dipilih di split valid (sweep 0,05 sampai 0,95, langkah 0,05): F1 tertinggi di antara ambang dengan precision minimal 0,85. Ambang yang sama kemudian dilaporkan di split test, sehingga test tidak dipakai untuk memilih parameter.

Definisi: precision = TP / jumlah yang ditandai, recall = TP / jumlah `no_helm` sebenarnya, wrong ticket rate = jumlah yang ditandai tetapi sebenarnya memakai helm / jumlah yang ditandai.

### 6.2 Hasil

Sumber: `runs/kaggle_helm/out/metrics.json`, training di Kaggle dengan 2 GPU T4 pada 13 Desember 2026.

| Item | Nilai |
| --- | --- |
| Epoch yang dijalankan | 150 (early stopping tidak terpicu) |
| Lama training | 0,617 jam (sekitar 37 menit) |
| imgsz, batch | 1280, 16 |

Metrik kotak (box):

| Split | Kelas | Precision | Recall | mAP50 | mAP50-95 |
| --- | --- | --- | --- | --- | --- |
| Valid | Semua | 0,955 | 0,941 | 0,970 | 0,718 |
| Test | Semua | 0,934 | 0,919 | 0,955 | 0,688 |
| Test | `helm` | 0,925 | 0,925 | 0,939 | 0,682 |
| Test | `no_helm` | 0,943 | 0,912 | 0,971 | 0,694 |

Metrik tingkat pelanggaran (ambang 0,25 dipilih di valid, lalu diterapkan apa adanya di test):

| Split | Precision | Recall | F1 | Wrong ticket rate | TP | Salah tilang | Latar | FN | Ditandai |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Valid | 0,942 | 0,959 | 0,950 | 0,008 | 371 | 3 | 20 | 16 | 394 |
| Test | 0,914 | 0,934 | 0,923 | 0,005 | 169 | 1 | 15 | 12 | 185 |

Interpretasi: pada test, dari 185 kepala yang ditandai tanpa helm, 169 benar, hanya 1 yang sebenarnya pengendara berhelm (wrong ticket rate 0,005), dan 15 tidak cocok dengan label mana pun (latar, misalnya kepala yang tidak dianotasi atau kotak yang meleset). Sebanyak 12 dari 181 kepala tanpa helm terlewat. Penurunan dari valid ke test kecil, tetapi tetap perlu dibaca bersama catatan validitas di bawah.

Kriteria penerimaan model yang ditetapkan tim: precision pelanggaran pada test minimal 0,85 dan wrong ticket rate serendah mungkin, karena salah tilang lebih merugikan masyarakat daripada pelanggaran yang terlewat. Keputusan: **Lulus** (precision test 0,914, wrong ticket rate 0,005). Ambang 0,25 dijadikan nilai bawaan `CONF` di backend dan `--conf` di CLI.

Artefak training tersedia sebagai file lokal (tidak di-commit): `runs/kaggle_helm/out/train/results.png`, `BoxPR_curve.png`, `confusion_matrix_normalized.png`, `val_batch0_pred.jpg`.

Catatan validitas: frame berasal dari rekaman video berurutan, sehingga split acak dapat berisi frame yang hampir identik di train dan test. Angka di atas kemungkinan lebih optimistis daripada kinerja di kamera baru. Pengujian sistem dengan video di luar dataset (ST-10) dipakai untuk melihat selisihnya.

## 7. Pengujian sistem

Lingkungan (13 Desember 2026): laptop Windows 11, inferensi ONNX Runtime di CPU, backend lokal (`py -m uvicorn backend.app.main:app --port 8000`) dengan `models/best.onnx`, `TARGET_FPS=1`, filter pengendara mati (bawaan), tiga kamera dummy `samples/cctv_jalan_1.mp4` sampai `cctv_jalan_3.mp4`. Pemeriksaan dilakukan melalui API dan keluaran CLI `ml.detect_video`.

| ID | Skenario | Langkah | Hasil yang diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- | --- |
| ST-01 | Backend start dengan model | Jalankan backend, buka `/health` | `model_loaded: true`, `rider_filter: false` | `model_loaded: true`, `model: models/best.onnx`, `rider_filter: false` | Lulus |
| ST-02 | Kamera dummy otomatis | Buat video dummy, start backend, buka `/cameras` | Kamera `cctv_jalan_*` terdaftar dan berjalan | Tiga kamera `cctv_jalan_1` sampai `cctv_jalan_3` terdaftar otomatis dan berstatus berjalan | Lulus |
| ST-03 | Deteksi pada stream | Amati stream dan video keluaran CLI | Kotak hijau untuk helm, merah untuk tanpa helm, dengan confidence dan banner status | Frame beranotasi menampilkan kotak hijau helm dan merah tanpa helm beserta confidence dan banner level, diperiksa pada keluaran `detect_video` dan stream | Lulus |
| ST-04 | Konfirmasi pelanggaran | Biarkan kamera berjalan beberapa menit | Level berubah waspada lalu pelanggaran, catatan baru tercatat dan muncul di halaman Pelanggaran tanpa refresh | 25 catatan pelanggaran tercatat otomatis dari tiga kamera dalam beberapa menit, level kamera mencapai `pelanggaran` (diverifikasi lewat API); pembaruan langsung di tampilan frontend belum diperiksa secara visual | Lulus (API), tampilan belum diverifikasi visual |
| ST-05 | Tidak ada duplikasi | Bandingkan catatan dengan track dan total per kamera | Hanya satu catatan per pengendara | Satu catatan per track; `total_violations` setiap kamera sama dengan jumlah catatan kamera tersebut | Lulus |
| ST-06 | Tambah kamera webcam | Tambah kamera dengan sumber `0` | Stream webcam tampil di Monitor | Belum diuji | Belum diuji |
| ST-07 | Tambah kamera RTSP tidak aktif | Tambah sumber `rtsp://` yang mati | Kamera tampil tidak berjalan, server tidak crash, mencoba ulang | Belum diuji | Belum diuji |
| ST-08 | Uji Gambar | POST `/detect` dengan frame split test | Kotak dan ringkasan dikembalikan, waktu inferensi tercatat | 2 deteksi, waktu inferensi 499 ms di CPU | Lulus |
| ST-09 | Verifikasi dan statistik | PATCH status `valid` dengan nomor polisi, buka `/stats` | Nomor polisi tersimpan dalam format baku, rekap per status, per kamera, per jam berubah | Nomor `b 1234 xyz` tersimpan sebagai `B 1234 XYZ`; `by_status`, `by_camera`, dan `by_hour` di `/stats` ikut berubah | Lulus |
| ST-10 | Video di luar dataset | Putar rekaman jalan lain (bukan dari dataset) | Deteksi masih masuk akal, catat jumlah salah tilang | Belum diuji | Belum diuji |
| ST-11 | Latensi CPU | Ukur waktu inferensi dan FPS kamera pada laptop tanpa GPU | Minimal memproses 2 frame per detik per kamera | Inferensi sekitar 500 ms per frame pada imgsz 1280, sehingga total sekitar 2 frame per detik dibagi tiga kamera (0,58 frame per detik per kamera) | Gagal (lihat BUG-02) |
| ST-12 | Restart server | Matikan dan nyalakan backend | Riwayat pelanggaran dan foto bukti tetap ada | Belum diuji | Belum diuji |
| ST-13 | Deploy | Buka frontend Vercel yang terhubung ke backend Docker | Halaman memuat data melalui HTTPS dan WSS | Belum diuji | Belum diuji |

Rekap: 7 lulus (ST-01 sampai ST-05, ST-08, ST-09; ST-04 lulus di sisi API), 1 gagal (ST-11), 5 belum diuji (ST-06, ST-07, ST-10, ST-12, ST-13).

### 7.0 Uji sistem mode browser

Lingkungan (16 Desember 2026): hasil `vite build` dijalankan dengan `vite preview`, Chrome headless pada laptop dengan GPU NVIDIA, dijalankan otomatis dengan skrip Puppeteer.

| ID | Skenario | Hasil aktual | Status |
| --- | --- | --- | --- |
| SB-01 | Kecocokan model browser dan Python pada satu frame | 5 deteksi dengan kelas, confidence, dan kotak yang sama pada WebGPU dan WebAssembly | Lulus |
| SB-02 | Waktu inferensi satu frame 1280 | WebGPU sekitar 89 ms, WebAssembly 4 thread sekitar 1200 ms, pembanding Python CPU sekitar 500 ms | Lulus |
| SB-03 | Tiga kamera contoh bersamaan dengan GPU | Masing-masing 2,0 frame per detik | Lulus |
| SB-04 | Jumlah pelanggaran dibanding Python pada video yang sama | Browser 21, 63, dan 15; Python 16, 62, dan 13 | Lulus dengan catatan |
| SB-05 | Video berputar ulang | Tidak ada catatan ganda | Lulus |
| SB-06 | Tambah kamera dari file video, termasuk validasi tanpa file | Pesan muncul tanpa file; dengan file, kamera berjalan dan pelanggaran tercatat | Lulus |
| SB-07 | Kosongkan data | Jumlah pelanggaran kembali nol | Lulus |
| SB-08 | Uji Gambar | 2 tanpa helm dan 3 helm, 129 ms | Lulus |
| SB-09 | GPU dimatikan | Beralih ke WebAssembly dan tetap mendeteksi, sekitar 0,1 frame per detik per kamera | Lulus dengan catatan |
| SB-10 | Webcam di mode browser | Berjalan dengan kamera simulasi Chrome, belum dengan webcam asli | Lulus dengan catatan |
| SB-11 | URL publik Vercel | Belum diuji | Belum diuji |
| SB-12 | Dua CCTV publik Jakarta bersamaan (17 Desember 2026) | 5,0 frame per detik per kamera dengan NVIDIA RTX 3050, 2,1 dengan AMD Radeon 740M | Lulus |
| SB-13 | Bagikan layar | Berjalan dengan izin simulasi Chrome, belum dicoba manual | Lulus dengan catatan |

Catatan SB-12: pada siaran langsung model masih dapat menandai pejalan kaki atau pengendara berhelm sebagai tanpa helm, sehingga verifikasi petugas tetap diperlukan.

Catatan SB-04: frame yang dibaca sama, tetapi konversi warna Chrome berbeda sekitar 1 dari 255 tingkat. Deteksi di dekat ambang 0,25 dapat berubah dan memengaruhi pelacakan. Jumlah pelanggaran ini belum dibandingkan dengan jumlah pengendara sebenarnya.

### 7.1 Uji offline dengan CLI

Perintah: `py -m ml.detect_video --weights models/best.onnx --source samples/cctv_jalan_N.mp4 --fps 1 --evidence ... --events ...` (filter pengendara mati, bawaan).

| Video | Durasi | Pelanggaran tercatat | Pelanggaran pertama | Sebelum perbaikan BUG-03 |
| --- | --- | --- | --- | --- |
| `cctv_jalan_1.mp4` | 181 s | 26 | 2,0 s | 0 |
| `cctv_jalan_3.mp4` | 71 s | 6 | tidak dicatat | 0 |

Foto bukti dengan potongan baru (minimal 220x300 piksel, sekitar 5 kali lebar kepala dan 8 kali tinggi kepala) menampilkan pengendara dan sepeda motornya dengan jelas.

## 8. Pengujian penerimaan (UAT)

Penguji: perwakilan pengguna yang memerankan petugas ETLE (anggota tim di luar pengembang fitur terkait dan minimal satu orang di luar tim). Setiap skenario dikaitkan dengan user story di `docs/manajemen-proyek/backlog.csv`. UAT belum dilaksanakan; hasil aktual akan dicatat pada tabel ini setelah sesi bersama pengguna.

| ID | Skenario | Langkah | Hasil yang diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- | --- |
| UAT-01 | Petugas memantau banyak kamera | Buka Monitor | Semua kamera tampil dengan status aman, waspada, atau pelanggaran secara langsung | Dijadwalkan bersama pengguna (petugas) sebelum presentasi | Belum dilaksanakan |
| UAT-02 | Petugas menerima notifikasi pelanggaran | Biarkan video dummy berjalan hingga ada pengendara tanpa helm | Notifikasi muncul dan daftar pelanggaran terbaru bertambah | Dijadwalkan bersama pengguna (petugas) sebelum presentasi | Belum dilaksanakan |
| UAT-03 | Petugas memeriksa bukti | Buka detail pelanggaran | Foto bukti (pengendara dan sepeda motor) dan snapshot frame penuh jelas, waktu dan kamera tercatat | Dijadwalkan bersama pengguna (petugas) sebelum presentasi | Belum dilaksanakan |
| UAT-04 | Petugas mengesahkan tilang | Isi nomor polisi `B 1234 XYZ`, klik Sah | Status menjadi Sah, nomor polisi tersimpan dalam format baku | Dijadwalkan bersama pengguna (petugas) sebelum presentasi | Belum dilaksanakan |
| UAT-05 | Validasi nomor polisi | Klik Sah tanpa nomor polisi atau dengan format salah | Penyimpanan ditolak dengan pesan yang jelas | Dijadwalkan bersama pengguna (petugas) sebelum presentasi | Belum dilaksanakan |
| UAT-06 | Petugas menolak deteksi keliru | Pilih deteksi yang ternyata memakai helm, klik Tolak | Status menjadi Ditolak dan tidak diproses sebagai tilang | Dijadwalkan bersama pengguna (petugas) sebelum presentasi | Belum dilaksanakan |
| UAT-07 | Pencarian dan filter | Filter status Menunggu verifikasi, cari nomor polisi | Hasil sesuai filter, paginasi berjalan | Dijadwalkan bersama pengguna (petugas) sebelum presentasi | Belum dilaksanakan |
| UAT-08 | Pejalan kaki tidak ditilang | Putar adegan dengan pejalan kaki tanpa helm | Tidak ada pelanggaran tercatat untuk pejalan kaki | Dijadwalkan bersama pengguna (petugas) sebelum presentasi | Belum dilaksanakan |
| UAT-09 | Rekap untuk pimpinan | Buka Statistik | Jumlah total, hari ini, per status, per kamera, per jam dapat dibaca | Dijadwalkan bersama pengguna (petugas) sebelum presentasi | Belum dilaksanakan |
| UAT-10 | Uji cepat satu gambar | Unggah foto di Uji Gambar | Hasil deteksi tampil dalam beberapa detik | Dijadwalkan bersama pengguna (petugas) sebelum presentasi | Belum dilaksanakan |

Kriteria penerimaan rilis: semua test otomatis lulus, seluruh UAT berstatus Lulus atau memiliki catatan perbaikan yang disetujui Product Owner, dan kriteria model pada bagian 6.2 terpenuhi.

## 9. Catatan cacat dan perbaikan

| ID | Tanggal | Deskripsi | Tingkat | Status |
| --- | --- | --- | --- | --- |
| BUG-01 | 13 Desember 2026 | Empat test frontend usang setelah perubahan domain (daftar riwayat, pesan `alarm`, label kelas lama, mock canvas tanpa `setLineDash`) | Sedang | Selesai, test diperbarui dan 59 test frontend lulus |
| BUG-02 | 13 Desember 2026 | Latensi CPU: inferensi sekitar 500 ms per frame pada imgsz 1280, sehingga tiga kamera hanya mendapat 0,58 frame per detik per kamera (target 2) | Sedang | Terbuka, keterbatasan yang diketahui. Tindak lanjut: memakai GPU, menurunkan imgsz ke 960, memakai varian YOLO11n, atau mengurangi jumlah kamera per server |
| BUG-03 | 13 Desember 2026 | Tidak ada pelanggaran yang pernah tercatat pada video CCTV dataset (0 pelanggaran pada uji CLI). Penyebab: detektor sepeda motor COCO (YOLO11n, bahkan YOLO11m) hampir tidak menemukan sepeda motor pada rekaman CCTV dataset (YOLO11n 0 motor pada imgsz 960 dan 1280 di frame yang berisi banyak motor, YOLO11m 1 motor) karena perbedaan domain (rekaman layar, sudut atas, objek kecil, kualitas rendah), sehingga filter pengendara menolak semua kepala | Tinggi | Selesai. Filter pengendara dijadikan opsional dan mati secara bawaan (`RIDER_FILTER=false`, flag CLI `--rider-filter`); uji ulang menghasilkan 26 pelanggaran pada `cctv_jalan_1` dan 6 pada `cctv_jalan_3` |
