# Backend klasifikasi sampah (Rust)

Server HTTP (axum + ONNX Runtime) yang mengklasifikasikan foto sampah ke 6 kelas
(`organik`, `plastik`, `kertas`, `logam`, `kaca`, `b3`) dan 3 kategori kompartemen
(Organik, Anorganik, B3), memakai model MobileNetV3 (`mnv3_v1`).

## Prasyarat

- Rust (toolchain stable, edisi 2021).
- Model ONNX di `ml/models/mnv3_v1/` (berisi `model.onnx` dan `labels.json`). Unduh dari
  direktori `Code/`:

```bash
gh release download model-mnv3-v1 -R Senzh1/AOL-DeepLearning -D ml/models/mnv3_v1
```

Server menolak start (exit 1) dengan pesan petunjuk di atas bila `model.onnx` tidak ditemukan.

## Menjalankan

```bash
cd backend
cargo run --release
```

Saat start, server mencatat SHA-256 model, membuat `DATA_DIR/koreksi/` dan
`DATA_DIR/backend.db`, lalu membersihkan foto kedaluwarsa (lihat bagian foto koreksi).

## Konfigurasi (variabel lingkungan)

| Variabel         | Default                   | Keterangan                                           |
|------------------|---------------------------|------------------------------------------------------|
| `MODEL_DIR`      | `../ml/models/mnv3_v1`    | Folder berisi `model.onnx` dan `labels.json`         |
| `DATA_DIR`       | `./data`                  | Folder data (`backend.db`, `koreksi/`)               |
| `HOST`           | `127.0.0.1`               | Alamat bind                                          |
| `PORT`           | `8080`                    | Port                                                 |
| `CONF_THRESHOLD` | `0.60`                    | Di bawah ini prediksi butuh konfirmasi (0 < x < 1)   |
| `B3_ALERT`       | `0.30`                    | Probabilitas B3 minimum untuk peringatan B3 (0 < x < 1) |
| `CORS_ORIGIN`    | `http://localhost:3000`   | Origin yang diizinkan CORS                           |
| `RATE_LIMIT_PER_SEC` | `10`                  | Permintaan per detik per IP (1..=1000)               |
| `RATE_LIMIT_BURST` | `20`                    | Burst maksimum per IP (minimal 1)                    |
| `TRUST_PROXY`    | `false`                   | `true`/`false`. Ambil IP klien dari header proxy (`X-Forwarded-For`). Setel `true` hanya di belakang proxy tepercaya seperti Render, karena header bisa dipalsukan jika server terbuka langsung |
| `RUST_LOG`       | `info`                    | Level log                                            |

Rate limit: default 10 permintaan/detik per IP dengan burst 20 (atur lewat `RATE_LIMIT_*`). Lebih dari itu dijawab
`429 Too Many Requests` (teks biasa dari pustaka rate limit, bukan envelope JSON), dan tetap membawa header CORS.

## Deploy ke Render

Image dibangun dari `backend/Dockerfile` dengan build context root repo (model ONNX diunduh
saat build dan diverifikasi SHA-256).

1. Render: New -> Web Service -> pilih repo.
2. Runtime: Docker. Root Directory dikosongkan.
3. Dockerfile Path: `backend/Dockerfile`. Docker Build Context: `.`
4. Health Check Path: `/health`. Plan: Free.
5. Environment: `CORS_ORIGIN` (isi dengan domain Vercel frontend), `RUST_LOG=info`.
   `HOST`, `MODEL_DIR`, `DATA_DIR`, dan `TRUST_PROXY=true` sudah diatur di image; `PORT` diisi Render.

6. Sesi uji kelas di Wi-Fi kampus bersama: banyak perangkat bisa terlihat sebagai satu IP (NAT), jadi
   setel `RATE_LIMIT_PER_SEC=50` dan `RATE_LIMIT_BURST=100` di Render agar tidak kena 429.
7. `TRUST_PROXY=true` memakai alamat paling kiri di `X-Forwarded-For`. Nilai itu bisa dipalsukan klien,
   jadi rate limit per IP bisa dilewati. Untuk demo ini dapat diterima.

Uji lokal: `docker build -f backend/Dockerfile -t waste-backend .` dari root repo, lalu
`docker run --rm -p 8080:8080 -e PORT=8080 waste-backend`.

Catatan: disk plan Free bersifat sementara, jadi `backend.db` dan foto koreksi hilang saat
instance restart/redeploy.

## API

Semua respons (kecuali 429 di atas) memakai envelope
`{ "success": bool, "data": ..., "error": string|null }`.

### `GET /health`

```bash
curl -s http://127.0.0.1:8080/health
```
```json
{"success":true,"data":{"status":"ok","model_version":"mnv3_v1","model_loaded":true},"error":null}
```

### `POST /classify`

Multipart, field `image` (JPEG/PNG/WebP, maks 10 MB; tipe dicek dari isi file).

```bash
curl -s -F image=@foto.jpg http://127.0.0.1:8080/classify
```
```json
{"success":true,"data":{"id":"b7b3682c-4f42-4c0b-8e1a-bdf27c286301","kelas":"b3","kategori":"B3",
"confidence":0.85,"probabilitas":{"organik":0.03,"plastik":0.06,"kertas":0.02,"logam":0.02,"kaca":0.02,"b3":0.85},
"perlu_konfirmasi":false,"peringatan_b3":false,
"instruksi_b3":"Jangan dicampur dengan sampah lain. Masukkan ke wadah B3 khusus, contoh: baterai, lampu, elektronik.",
"waktu_inferensi_ms":10},"error":null}
```

### `POST /confirm`

Konfirmasi manual untuk event yang `perlu_konfirmasi = true`. Body JSON:
`id`, `kategori` (`Organik|Anorganik|B3`), dan `kelas` (opsional, harus konsisten dengan
kategori; disarankan diisi agar foto bisa dipakai untuk training ulang).

```bash
curl -s -X POST http://127.0.0.1:8080/confirm \
  -H 'Content-Type: application/json' \
  -d '{"id":"<id-dari-classify>","kategori":"Anorganik","kelas":"plastik"}'
```

Error: 404 id tidak ada, 409 sudah dikonfirmasi atau tidak perlu konfirmasi, 422 input tidak valid.

### `GET /stats`

```bash
curl -s http://127.0.0.1:8080/stats
```
```json
{"success":true,"data":{"total":1,"per_kategori":{"B3":1},"per_kelas":{"b3":1},
"perlu_konfirmasi":0,"dikonfirmasi":0,"koreksi_beda":0,"b3_final":1,"peringatan_b3":0},"error":null}
```

## Foto koreksi dan retensi 24 jam

Foto hanya disimpan bila prediksi `perlu_konfirmasi` (keyakinan di bawah `CONF_THRESHOLD`),
di `DATA_DIR/koreksi/<id>.jpg`. Foto disimpan setelah rotasi EXIF, diperkecil hingga sisi
pendek maksimal 512 px, dan di-encode ulang ke JPEG q90 sehingga metadata EXIF/GPS terbuang.
Foto event yang tidak dikonfirmasi dalam 24 jam dihapus (file dihapus, `foto_path` di-NULL-kan).
Pembersihan berjalan sekali saat start lalu setiap jam; kegagalan hanya dicatat di log.

## Tes

```bash
cargo test                                       # semua tes unit dan integrasi
cargo test --release --test parity -- --nocapture  # paritas dengan inferensi referensi (butuh model)
cargo clippy --all-targets -- -D warnings
cargo fmt --check
cargo llvm-cov --summary-only --ignore-filename-regex main.rs   # cakupan (cargo install cargo-llvm-cov)
```

Tes yang membutuhkan model otomatis dilewati (SKIP) bila model belum diunduh.
