# Dashboard Deteksi Asap Dini

Antarmuka web untuk memantau kamera CCTV dan menerima peringatan dini saat asap atau api terdeteksi. Dibangun dengan Vite, React, TypeScript, Tailwind CSS dan React Router.

## Halaman

- `/` Monitor: siaran langsung setiap kamera, status Aman, Waspada atau Alarm secara real time lewat WebSocket, jumlah deteksi asap dan api, FPS, notifikasi dan suara alarm (bisa dinyalakan), tambah dan hapus kamera.
- `/riwayat` Riwayat alarm: tabel alarm terbaru dengan snapshot yang bisa diperbesar, filter kamera dan kelas.
- `/uji` Uji gambar: unggah atau seret gambar, lalu lihat kotak deteksi, tingkat keyakinan dan waktu inferensi.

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
| `VITE_API_URL` | Alamat dasar backend. Alamat WebSocket diturunkan otomatis (`http` menjadi `ws`, `https` menjadi `wss`) dengan path `/ws`. | `http://127.0.0.1:8000` |

Variabel dibaca saat build, jadi build ulang setelah mengubahnya.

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

- Vercel hanya menyajikan frontend. Backend (API, stream MJPEG dan WebSocket) harus berjalan di server lain.
- `VITE_API_URL` wajib memakai HTTPS. Halaman Vercel dibuka lewat HTTPS, sehingga browser memblokir permintaan ke backend `http://` dan WebSocket `ws://`.
- Backend perlu mengizinkan CORS dari domain Vercel.
- `vercel.json` mengarahkan semua rute ke `index.html` agar `/riwayat` dan `/uji` tetap bisa dibuka langsung atau di-refresh.

## Struktur

```
src/
  types/       tipe data API
  lib/         klien API, konfigurasi, logika kotak deteksi, utilitas
  hooks/       hook React (WebSocket, polling, data)
  context/     konteks untuk notifikasi dan data langsung
  components/  komponen antarmuka
  pages/       halaman Monitor, Riwayat dan Uji
```
