# Backend Deteksi Asap dan Api

Server FastAPI yang membaca video CCTV, menjalankan model YOLO untuk mendeteksi asap dan api, lalu memberi status `aman`, `waspada`, atau `alarm` per kamera. Setiap alarm disimpan ke SQLite beserta snapshot JPEG.

## Persiapan

Jalankan semua perintah dari folder root repo.

```bash
py -m pip install -r backend/requirements.txt
```

Letakkan model hasil training di `models/best.onnx` (atau `models/best.pt`). Tanpa model, server tetap jalan, `/health` mengembalikan `model_loaded: false`, dan `/detect` membalas 503. Untuk mencoba tanpa model sendiri bisa pakai `MODEL_PATH=yolo11n.pt` (diunduh otomatis, kelasnya bukan asap/api jadi hanya untuk uji alur).

Video di folder `samples/` otomatis didaftarkan sebagai kamera saat server start.

## Menjalankan

```bash
py -m uvicorn backend.app.main:app --reload --port 8000
```

Dokumentasi API interaktif tersedia di `http://localhost:8000/docs`.

## Konfigurasi (environment variable)

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `MODEL_PATH` | `models/best.onnx` | Jika tidak ada, dicoba `models/best.pt` |
| `CONF` | `0.35` | Ambang confidence |
| `IMGSZ` | `640` | Ukuran input model |
| `ALARM_WINDOW` | `10` | Jumlah frame terakhir yang dihitung |
| `ALARM_MIN_HITS` | `6` | Minimal frame berisi deteksi agar alarm |
| `ALARM_COOLDOWN_S` | `30` | Jeda antar alarm untuk kelas yang sama |
| `TARGET_FPS` | `4` | Frame yang diproses per detik per kamera |
| `DATA_DIR` | `./backend_data` | Lokasi database dan snapshot |
| `CORS_ORIGIN` | `http://localhost:5173,http://localhost:3000` | Daftar origin frontend, dipisah koma |
| `SAMPLES_DIR` | `./samples` | Folder video contoh |

## Endpoint

- `GET /health`
- `GET /cameras`, `POST /cameras`, `DELETE /cameras/{id}`
- `GET /cameras/{id}/stream` (MJPEG), `GET /cameras/{id}/snapshot`
- `POST /detect` (form field `image`, maksimal 10 MB)
- `GET /events?limit=50&camera_id=`
- `GET /snapshots/{filename}`
- `WS /ws` untuk status per kamera dan notifikasi alarm

## Tes

```bash
py -m pytest backend/tests -q
```

## Deploy

Frontend di Vercel, backend dijalankan sebagai container di Railway, Render, atau Hugging Face Spaces. Build dari root repo:

```bash
docker build -f backend/Dockerfile -t deteksi-api .
docker run -p 8000:8000 -v "$(pwd)/models:/app/models" -e CORS_ORIGIN=https://nama-app.vercel.app deteksi-api
```

Langkah singkat:

1. Railway / Render: buat service baru dari repo ini, pilih Dockerfile `backend/Dockerfile` dengan build context root repo. Port dibaca dari `$PORT`.
2. Hugging Face Spaces: buat Space tipe Docker, salin isi repo, set `PORT=7860` di pengaturan Space.
3. Isi `CORS_ORIGIN` dengan domain Vercel, misalnya `https://nama-app.vercel.app,http://localhost:5173`.
4. File model tidak ikut di git. Pasang volume ke `/app/models` lalu unggah `best.onnx` ke sana, atau ubah `MODEL_PATH` ke lokasi lain.
5. Agar riwayat alarm tidak hilang saat redeploy, pasang volume ke `/app/backend_data`.
