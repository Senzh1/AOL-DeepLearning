# Backend Tilang Helm

Server FastAPI yang membaca video CCTV jalan raya, mendeteksi kepala pengendara motor dengan model YOLO11 (`helm` dan `no_helm`), memastikan kepala tersebut milik pengendara motor (bukan pejalan kaki), lalu melacaknya antar frame. Satu pengendara tanpa helm hanya dicatat satu kali sebagai pelanggaran, lengkap dengan foto bukti (potongan pengendara) dan snapshot frame penuh. Petugas kemudian memverifikasi setiap pelanggaran (sah atau ditolak) dan mengisi nomor polisi.

## Alur deteksi

1. Frame diambil dari kamera sesuai `TARGET_FPS`.
2. Model helm mendeteksi kepala `helm` dan `no_helm`.
3. Filter pengendara (opsional, `RIDER_FILTER=true`): model YOLO11n COCO mendeteksi sepeda motor, kepala hanya dihitung jika posisinya berada di atas sepeda motor. Secara bawaan filter ini mati karena model COCO hampir tidak menemukan sepeda motor pada rekaman CCTV dataset (domain berbeda). Model helm sendiri dilatih hanya dengan label kepala pengendara, sehingga pejalan kaki pada dataset tidak diberi label.
4. Tracker mencocokkan kepala antar frame. Pelanggaran dikonfirmasi jika kepala yang sama terlihat tanpa helm minimal `TRACK_MIN_HITS` kali dalam `TRACK_WINDOW` frame terakhir.
5. Pelanggaran disimpan ke SQLite dengan status `baru`, dikirim lewat WebSocket, dan menunggu verifikasi petugas.

## Persiapan

Jalankan semua perintah dari folder root repo.

```bash
py -m pip install -r backend/requirements.txt
```

Letakkan model hasil training di `models/best.onnx` (atau `models/best.pt`). Tanpa model, server tetap jalan, `/health` mengembalikan `model_loaded: false`, dan `/detect` membalas 503. Model filter pengendara `yolo11n.pt` diunduh otomatis saat pertama kali dipakai.

Video di folder `samples/` otomatis didaftarkan sebagai kamera saat server start. Video dummy CCTV dibuat dengan:

```bash
py -m ml.make_dummy_cctv
```

## Menjalankan

```bash
py -m uvicorn backend.app.main:app --port 8000
```

Dokumentasi API interaktif tersedia di `http://localhost:8000/docs`.

## Konfigurasi (environment variable)

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `MODEL_PATH` | `models/best.onnx` | Jika tidak ada, dicoba `models/best.pt` |
| `CONF` | `0.25` | Ambang confidence deteksi kepala (dipilih dari data validasi) |
| `IMGSZ` | `1280` | Ukuran input model, harus sama dengan ukuran ekspor ONNX |
| `TRACK_WINDOW` | `6` | Jumlah frame terakhir yang dinilai per pengendara |
| `TRACK_MIN_HITS` | `3` | Minimal frame tanpa helm sebelum pelanggaran dicatat |
| `TRACK_MAX_MISSED` | `4` | Frame hilang maksimal sebelum track dihapus |
| `TARGET_FPS` | `2` | Frame yang diproses per detik per kamera |
| `RIDER_FILTER` | `false` | Aktifkan filter pengendara motor berbasis YOLO11n COCO |
| `RIDER_MODEL` | `yolo11n.pt` | Model COCO untuk mendeteksi sepeda motor |
| `RIDER_CONF` | `0.25` | Ambang confidence sepeda motor |
| `DATA_DIR` | `backend_data` | Lokasi `violations.db` dan folder `snapshots/` |
| `SAMPLES_DIR` | `samples` | Folder video yang otomatis jadi kamera |
| `CORS_ORIGIN` | `http://localhost:5173,http://localhost:3000` | Daftar origin frontend, pisahkan dengan koma |

## Endpoint

| Method | Path | Keterangan |
| --- | --- | --- |
| GET | `/health` | Status server, model, dan filter pengendara |
| GET | `/cameras` | Daftar kamera beserta level, jumlah pengendara, dan total pelanggaran |
| POST | `/cameras` | Tambah kamera `{name, source}`, source berupa path video, index webcam, atau URL RTSP/HTTP |
| DELETE | `/cameras/{id}` | Hapus kamera |
| GET | `/cameras/{id}/stream` | Stream MJPEG dengan kotak deteksi |
| GET | `/cameras/{id}/snapshot` | Frame terakhir (JPEG) |
| POST | `/detect` | Uji satu gambar (multipart field `image`, maksimal 10 MB) |
| GET | `/violations` | Daftar pelanggaran dengan paginasi dan filter `status`, `camera_id`, `q` |
| GET | `/violations/{id}` | Detail pelanggaran |
| PATCH | `/violations/{id}` | Verifikasi petugas `{status, plate, note}` |
| GET | `/stats` | Rekap total, hari ini, per status, per kamera, per jam (WIB) |
| GET | `/snapshots/{file}` | Foto bukti dan snapshot |
| WS | `/ws` | Pesan `status` per kamera dan `violation` saat pelanggaran baru |

## Tes

```bash
py -m pytest backend/tests -q
```

## Docker

```bash
docker build -f backend/Dockerfile -t tilang-helm-backend .
docker run -p 8000:8000 -v ./models:/app/models -v ./samples:/app/samples tilang-helm-backend
```

Backend tidak bisa berjalan di Vercel karena butuh proses Python yang terus hidup. Frontend tanpa backend (mode browser) dapat di-deploy ke Vercel saja, lihat README utama. Untuk mode server, jalankan image ini di layanan container dengan RAM dan CPU yang cukup, lalu isi `CORS_ORIGIN` dengan domain Vercel frontend dan `VITE_API_URL` di Vercel dengan URL backend.
