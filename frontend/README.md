# Tilang Helm

Dashboard web untuk mendeteksi pengendara sepeda motor yang tidak memakai helm dari kamera CCTV lalu lintas, sebagai bahan tilang elektronik (e-tilang). Dibangun dengan Vite, React, TypeScript, Tailwind CSS dan React Router.

Sistem tidak pernah menerbitkan tilang secara otomatis. Setiap deteksi masuk ke antrean dengan status Menunggu verifikasi, lalu petugas memeriksa bukti, mengisi nomor polisi dan memutuskan Sah atau Ditolak. Dengan begitu deteksi yang keliru tidak pernah menjadi tilang.

## Halaman

- `/` Monitor: dinding kamera dengan siaran langsung setiap kamera (MJPEG), status Aman, Waspada atau Pelanggaran secara real time lewat WebSocket, jumlah pengendara, pemakai helm dan tanpa helm, total pelanggaran per kamera, FPS, tambah dan hapus kamera, serta pilihan 1, 2 atau 3 kolom. Klik kamera untuk membuka penampil besar dengan perbesaran (gulir, cubit, tombol plus dan minus, seret untuk menggeser) dan layar penuh. Di samping dinding ada antrean verifikasi berisi pelanggaran yang menunggu diperiksa. Pelanggaran baru memunculkan satu notifikasi saja yang digabung bila datang beruntun, dengan suara peringatan yang bisa dinyalakan. Gangguan koneksi hanya ditampilkan saat benar benar terjadi.
- `/pelanggaran` Pelanggaran: tabel dengan paginasi dari server, filter status dan kamera di kepala kolom, pencarian nomor polisi atau nama kamera, dan daftar filter aktif yang bisa dihapus satu per satu. Filter tersimpan di URL. Klik baris untuk membuka bukti (potongan pengendara dan frame lengkap) lalu verifikasi: isi nomor polisi, catatan, kemudian pilih Sah (tilang) atau Tolak.
- `/statistik` Statistik: total pelanggaran, hari ini, jumlah per status, keputusan petugas, pelanggaran per kamera dan per jam dalam sehari.
- `/uji` Uji gambar: unggah atau seret foto, lalu lihat kotak deteksi. Hijau untuk helm, merah untuk pengendara tanpa helm, abu putus-putus untuk kepala tanpa helm yang bukan pengendara motor, dan biru untuk sepeda motor. Ringkasan dan waktu inferensi ditampilkan di samping gambar.

## Menjalankan secara lokal

Butuh Node.js 22 dan backend yang sudah berjalan (bawaan `http://127.0.0.1:8000`).

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Buka `http://localhost:5173`.

## Konfigurasi

| Variabel | Keterangan | Bawaan |
|----------|------------|--------|
| `VITE_API_URL` | Alamat dasar backend. Alamat WebSocket diturunkan otomatis (`http` menjadi `ws`, `https` menjadi `wss`) dengan path `/ws`. Gambar bukti dari backend (`/snapshots/...`) juga dimuat dari alamat ini. | `http://127.0.0.1:8000` |

Variabel dibaca saat build, jadi build ulang setelah mengubahnya.

## Endpoint backend yang dipakai

| Metode | Path | Fungsi |
|--------|------|--------|
| GET | `/health` | Status server, model dan filter pengendara |
| GET, POST | `/cameras` | Daftar dan tambah kamera |
| DELETE | `/cameras/{id}` | Hapus kamera |
| GET | `/cameras/{id}/stream` | Siaran MJPEG |
| POST | `/detect` | Deteksi satu gambar (field multipart `image`) |
| GET | `/violations` | Daftar pelanggaran dengan `limit`, `offset`, `camera_id`, `status`, `q` |
| PATCH | `/violations/{id}` | Verifikasi petugas: `status`, `plate`, `note` |
| GET | `/stats` | Ringkasan statistik |
| WS | `/ws` | Pesan `status` per kamera dan `violation` saat pelanggaran baru tercatat |

## Perintah

| Perintah | Fungsi |
|----------|--------|
| `npm run dev` | Server pengembangan |
| `npm run build` | Cek tipe lalu build produksi ke `dist/` |
| `npm run preview` | Menjalankan hasil build |
| `npm run lint` | Pemeriksaan kode dengan oxlint |
| `npm test` | Unit test dengan Vitest |

## Deploy ke Vercel

1. Impor repositori di Vercel dan pilih `frontend` sebagai Root Directory.
2. Framework preset Vite, build command `npm run build`, output `dist`. Nilai ini juga tertulis di `vercel.json`.
3. Tambahkan Environment Variable `VITE_API_URL` yang menunjuk ke backend yang di-deploy di tempat lain, misalnya `https://api.contoh.id`.

Catatan penting:

- Vercel hanya menyajikan frontend. Backend (API, stream MJPEG, gambar bukti dan WebSocket) harus berjalan di server lain.
- `VITE_API_URL` wajib memakai HTTPS. Halaman Vercel dibuka lewat HTTPS, sehingga browser memblokir permintaan ke backend `http://` dan WebSocket `ws://`.
- Backend perlu mengizinkan CORS dari domain Vercel.
- `vercel.json` mengarahkan semua rute ke `index.html` agar `/pelanggaran`, `/statistik` dan `/uji` tetap bisa dibuka langsung atau di-refresh.

## Struktur

```
src/
  types/       tipe data API
  lib/         klien API, konfigurasi, logika kotak deteksi, status pelanggaran, statistik
  hooks/       hook React (WebSocket, polling, data)
  context/     konteks untuk notifikasi dan data langsung
  components/  komponen antarmuka
  pages/       halaman Monitor, Pelanggaran, Statistik dan Uji
```
