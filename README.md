# Tilang Helm

Sistem pendeteksi pengendara sepeda motor yang tidak memakai helm dari rekaman CCTV jalan raya di Indonesia. Sistem ini dirancang sebagai alat bantu penegakan hukum lalu lintas elektronik (ETLE): kamera mendeteksi calon pelanggaran secara otomatis, lalu petugas memverifikasi setiap temuan sebelum tilang diterbitkan.

Proyek akhir (AOL) mata kuliah Deep Learning, domain Transportasi.

## Ringkasan

| Komponen | Isi |
| --- | --- |
| Dataset | Kaggle `edutjie/helmet-detection-in-indonesia`, 590 frame 2400x1080 dari CCTV jalan Jakarta, kelas `helm` dan `no_helm` |
| Model utama | YOLO11s (Ultralytics 8.4.219) versi 2, imgsz 1280, AdamW, cosine LR, maksimal 100 epoch, dilatih dengan dua dataset tambahan dan salinan resolusi rendah, diekspor ke ONNX |
| Hasil model (test) | mAP50 0,941, mAP50-95 0,667; pada ambang 0,40: precision pelanggaran 0,935, recall 0,873, wrong ticket rate 0,006 |
| Filter pengendara | Opsional, mati secara bawaan: YOLO11n COCO (kelas motorcycle), kepala hanya dihitung jika berada di atas sepeda motor |
| Pelacakan | Tracker IoU dan jarak pusat, pelanggaran dikonfirmasi jika kepala yang sama terlihat tanpa helm di minimal 3 dari 6 frame terakhir |
| Backend | FastAPI, MJPEG stream, WebSocket, SQLite, foto bukti dan snapshot |
| Frontend | React, Vite, TypeScript, Tailwind, deteksi di browser dengan ONNX Runtime Web, deploy di Vercel |
| Prinsip | Human in the loop: tidak ada tilang tanpa verifikasi petugas |

## Arsitektur

```mermaid
flowchart LR
    CAM[Kamera CCTV / webcam / RTSP / file video] --> WRK[CameraWorker<br/>ambil frame sesuai TARGET_FPS]
    WRK --> HELM[Model helm YOLO11s ONNX<br/>helm dan no_helm]
    WRK -.-> MOTOR[Opsional: model YOLO11n COCO<br/>sepeda motor, RIDER_FILTER=true]
    HELM --> FILTER[Filter pengendara opsional<br/>is_rider, mati bawaan]
    MOTOR -.-> FILTER
    FILTER --> TRACK[ViolationTracker<br/>3 dari 6 frame, satu pelanggaran per pengendara]
    TRACK --> DB[(SQLite violations.db<br/>status baru)]
    TRACK --> FILES[Foto bukti dan snapshot]
    TRACK --> HUB[Hub WebSocket]
    WRK --> MJPEG[Stream MJPEG beranotasi]
    DB --> API[FastAPI REST]
    FILES --> API
    API --> FE[Frontend React di Vercel]
    HUB --> FE
    MJPEG --> FE
    FE --> OFF[Petugas: verifikasi valid atau ditolak<br/>isi nomor polisi]
    OFF --> API
```

## Struktur folder

```
ml/                  konfigurasi, konversi dataset, metrik, logika pelanggaran, training, CLI video
  config.py          kelas, slug dataset, path
  data.py            konversi COCO Roboflow ke format YOLO, ringkasan dataset
  metrics.py         metrik tingkat pelanggaran (precision, recall, F1, wrong ticket rate)
  violation.py       filter pengendara, tracker, kotak bukti
  train.py           training YOLO11s, evaluasi, pemilihan ambang, ekspor ONNX
  detect_video.py    deteksi pelanggaran pada video, stream, atau webcam dari terminal
  make_dummy_cctv.py membuat video CCTV dummy dari frame dataset
kaggle_job/push.py   membungkus kode ml/ menjadi kernel Kaggle GPU dan mengirimnya
backend/             server FastAPI (lihat backend/README.md)
frontend/            dashboard React (Monitor, Pelanggaran, Statistik, Uji Gambar)
tests/               unit test modul ml/
backend/tests/       integration test API
docs/                portofolio, pengujian, proposal PKM-KC, presentasi, manajemen proyek
```

Folder `data/`, `runs/`, `models/`, `samples/`, dan `backend_data/` tidak masuk repositori (lihat `.gitignore`). Model dan video contoh untuk mode browser ada di `frontend/public/model/` dan `frontend/public/contoh/`.

## Menjalankan secara lokal (Windows)

Prasyarat: Python 3.12 (perintah `py`), Node.js 22, dan opsional Kaggle CLI yang sudah dikonfigurasi.

1. Pasang dependensi backend dari root repo.

   ```powershell
   py -m pip install -r backend/requirements.txt
   ```

2. Unduh dataset (dibutuhkan untuk video dummy dan training lokal).

   ```powershell
   py -m kaggle datasets download -d edutjie/helmet-detection-in-indonesia -p data/helmet --unzip
   ```

3. Buat video CCTV dummy di `samples/` (otomatis didaftarkan sebagai kamera saat backend start).

   ```powershell
   py -m ml.make_dummy_cctv
   ```

4. Letakkan model hasil training di `models/best.onnx` (atau `models/best.pt`), lalu jalankan backend.

   ```powershell
   py -m uvicorn backend.app.main:app --port 8000
   ```

   Dokumentasi API ada di `http://localhost:8000/docs`. Tanpa model, server tetap jalan dan `/health` mengembalikan `model_loaded: false`.

5. Jalankan frontend di terminal lain.

   ```powershell
   cd frontend
   npm install
   copy .env.example .env
   npm run dev
   ```

   Buka `http://localhost:5173`. Secara bawaan deteksi berjalan di browser dengan model dan video contoh dari `frontend/public`, jadi langkah 1 sampai 4 boleh dilewati. Untuk memakai backend, isi `VITE_API_URL=http://127.0.0.1:8000` di `frontend/.env` lalu jalankan ulang `npm run dev`.

Alternatif tanpa dashboard, deteksi langsung dari terminal:

```powershell
py -m ml.detect_video --weights models/best.onnx --source samples/cctv_jalan_1.mp4 --out runs/demo.mp4 --evidence runs/bukti --events runs/events.csv
```

Gunakan `--source 0` untuk webcam dan `--show` untuk menampilkan jendela pratinjau. Ambang bawaan `--conf` adalah 0,40 (hasil pemilihan di data validasi).

Filter pengendara bersifat opsional (`--rider-filter` di CLI, `RIDER_FILTER=true` di backend) dan mati secara bawaan. Pada uji sistem, detektor sepeda motor COCO hampir tidak menemukan motor pada rekaman CCTV dataset (perbedaan domain), sehingga filter menolak semua kepala dan tidak ada pelanggaran tercatat. Secara bawaan sistem mengandalkan model helm yang hanya dilatih dengan label kepala pengendara, dan setiap catatan tetap diverifikasi petugas.

## Training di Kaggle

```powershell
py -m kaggle_job.push --dry-run      # hanya membangun kaggle_job/build/run.py dan kernel-metadata.json
py -m kaggle_job.push                # mengirim kernel GPU privat ke Kaggle
py -m kaggle kernels status <username>/tilang-helm-yolo11s
py -m kaggle kernels output <username>/tilang-helm-yolo11s -p runs/kaggle
```

Opsi `--extra` menambah dua dataset publik (`aryanvaid13/indian-helmet-detection-dataset` dan `aneesarom/rider-with-helmet-without-helmet-number-plate`) serta salinan gambar beresolusi rendah ke data latih. Opsi `--baseline-kernel <username>/tilang-helm-yolo11s` mengevaluasi model sebelumnya pada data uji yang sama.

Keluaran kernel berisi `best.pt`, `best.onnx`, dan `metrics.json` (mAP per kelas, metrik pelanggaran, ambang terpilih). Salin `best.onnx` ke `models/best.onnx`.

Versi 2 (17 Desember 2026, Kaggle 2 GPU T4, 1,85 jam) dibandingkan dengan versi 1 pada data uji yang sama. Ambang versi 1 adalah 0,25 dan versi 2 adalah 0,40, keduanya dipilih di data validasi.

| Data uji | Versi | mAP50 | Precision pelanggaran | Recall pelanggaran |
| --- | --- | --- | --- | --- |
| Asli, 59 frame | 1 | 0,955 | 0,914 | 0,934 |
| Asli, 59 frame | 2 | 0,941 | 0,935 | 0,873 |
| Asli, resolusi rendah | 1 | 0,897 | 0,872 | 0,829 |
| Asli, resolusi rendah | 2 | 0,924 | 0,899 | 0,834 |
| Dataset tambahan | 1 | 0,000 | 0,000 | 0,000 |
| Dataset tambahan | 2 | 0,711 | 0,730 | 0,600 |

Versi 2 dipakai karena CCTV langsung beresolusi 640x360. Pada data uji asli versi 2 melewatkan lebih banyak pelanggaran. Angka di folder `docs/` berasal dari versi 1.

Run versi 1 (13 Desember 2026, Kaggle 2 GPU T4): 150 epoch dalam 0,617 jam (sekitar 37 menit). Hasil tersimpan lokal di `runs/kaggle_helm/out/` (`metrics.json`, kurva `train/results.png`, `train/BoxPR_curve.png`, `train/confusion_matrix_normalized.png`, contoh prediksi `train/val_batch0_pred.jpg`). Ringkasan metrik ada di [docs/pengujian.md](docs/pengujian.md) bagian 6.

## Deployment

Aplikasi punya dua mode. Mode dipilih saat build lewat `VITE_API_URL`.

| | Mode browser (bawaan) | Mode server |
| --- | --- | --- |
| `VITE_API_URL` | Kosong | URL backend |
| Tempat model berjalan | Browser pengguna, ONNX Runtime Web (WebGPU, cadangan WebAssembly) | FastAPI |
| Penyimpanan | IndexedDB di browser, maksimal 500 pelanggaran | SQLite di server |
| Sumber kamera | Video contoh, CCTV publik Jakarta (HLS), bagikan layar, webcam, file video | File, webcam, RTSP, HTTP |
| Deploy | Vercel saja | Vercel ditambah server container |

Langkah deploy mode browser:

1. Impor repositori di Vercel, lalu pilih `frontend` sebagai Root Directory.
2. Biarkan `VITE_API_URL` kosong, lalu tekan Deploy. Pengaturan lain sudah ada di `frontend/vercel.json`.

Siaran CCTV berasal dari [CCTV Publik DKI Jakarta](https://jakcctv.jakarta.go.id/publik) dan dapat mati sewaktu-waktu. Daftar kamera ada di `frontend/src/lib/cctv.ts`.

Data mode browser hanya ada di perangkat masing-masing dan tidak dibagikan antar petugas. Untuk CCTV RTSP dan data bersama, pakai mode server:

```powershell
docker build -f backend/Dockerfile -t tilang-helm-backend .
docker run -p 8000:8000 -v ${PWD}/models:/app/models -v ${PWD}/samples:/app/samples tilang-helm-backend
```

Bobot model tidak ikut di dalam image, jadi sediakan `best.onnx` di `/app/models`. Isi `CORS_ORIGIN` dengan domain Vercel. Server butuh RAM dan CPU yang cukup karena satu frame memakan sekitar 500 ms di CPU laptop, sehingga paket gratis dengan RAM 512 MB tidak memadai.

## Pengujian

```powershell
py -m pytest tests -q          # 53 unit test modul ml/
py -m pytest backend/tests -q  # 19 integration test API
cd frontend; npx vitest run    # 94 unit test frontend
```

Hasil lengkap ada di [docs/pengujian.md](docs/pengujian.md).

## Dokumentasi

| Dokumen | Isi |
| --- | --- |
| [docs/portofolio.md](docs/portofolio.md) | Portofolio proyek lengkap (SDLC Scrum, fase, risiko, hasil) |
| [docs/pengujian.md](docs/pengujian.md) | Dokumentasi pengujian unit, integrasi, sistem, penerimaan |
| [docs/proposal-pkm-kc.md](docs/proposal-pkm-kc.md) | Proposal PKM Karsa Cipta |
| [docs/presentasi.md](docs/presentasi.md) | Outline slide dan skrip demo |
| [docs/manajemen-proyek/](docs/manajemen-proyek/README.md) | Product backlog siap impor dan panduan board |

## Tim

| Nama | Peran yang diusulkan |
| --- | --- |
| Jason Kenneth | ML engineer |
| Michael Artha Imannuel | Backend engineer |
| Elbert | Frontend engineer |
| Arron Christian | QA, dokumentasi, dan project manager |

Pembagian peran di atas adalah usulan dan dikonfirmasi oleh tim.
