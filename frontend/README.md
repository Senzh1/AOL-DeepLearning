# Tilang Helm

Dashboard web untuk mendeteksi pengendara sepeda motor yang tidak memakai helm dari kamera CCTV lalu lintas, sebagai bahan tilang elektronik (e-tilang). Dibangun dengan Vite, React, TypeScript, Tailwind CSS dan React Router.

Sistem tidak pernah menerbitkan tilang secara otomatis. Setiap deteksi masuk ke antrean dengan status Menunggu verifikasi, lalu petugas memeriksa bukti, mengisi nomor polisi dan memutuskan Sah atau Ditolak. Dengan begitu deteksi yang keliru tidak pernah menjadi tilang.

## Halaman

- `/` Monitor: menu samping, tiga kartu ringkasan berwarna, dan siaran langsung setiap kamera, status Aman, Waspada atau Pelanggaran secara real time lewat WebSocket, jumlah pengendara, pemakai helm dan tanpa helm, total pelanggaran per kamera, FPS, tambah dan hapus kamera, serta pilihan 1, 2 atau 3 kolom. Klik kamera untuk membuka penampil besar dengan perbesaran (gulir, cubit, tombol plus dan minus, seret untuk menggeser) dan layar penuh. Di samping dinding ada antrean verifikasi berisi pelanggaran yang menunggu diperiksa. Pelanggaran baru memunculkan satu notifikasi saja yang digabung bila datang beruntun, dengan suara peringatan yang bisa dinyalakan. Gangguan koneksi hanya ditampilkan saat benar benar terjadi.
- `/pelanggaran` Pelanggaran: tabel dengan paginasi dari server, filter status dan kamera di kepala kolom, pencarian nomor polisi atau nama kamera, dan daftar filter aktif yang bisa dihapus satu per satu. Filter tersimpan di URL. Klik baris untuk membuka bukti (potongan pengendara dan frame lengkap) lalu verifikasi: isi nomor polisi, catatan, kemudian pilih Sah (tilang) atau Tolak.
- `/statistik` Statistik: total pelanggaran, hari ini, jumlah per status, keputusan petugas, pelanggaran per kamera dan per jam dalam sehari.
- `/uji` Uji gambar: unggah atau seret foto, lalu lihat kotak deteksi. Hijau untuk helm, merah untuk pengendara tanpa helm, abu putus-putus untuk kepala tanpa helm yang bukan pengendara motor, dan biru untuk sepeda motor. Ringkasan dan waktu inferensi ditampilkan di samping gambar.

## Dua mode

- Mode browser (bawaan): model `public/model/helm-v1-dinamis.onnx` berjalan di perangkat pengguna lewat ONNX Runtime Web. WebGPU dipakai bila tersedia, kalau tidak beralih ke WebAssembly. Video contoh ada di `public/contoh/`. Pelanggaran dan foto bukti disimpan di IndexedDB. Video yang sama tidak menghasilkan catatan ganda saat diputar ulang. Tombol Kosongkan data di halaman Pelanggaran memulai rekaman dari awal.
- Mode server: aktif bila `VITE_API_URL` diisi. Semua data, siaran dan deteksi berasal dari backend FastAPI.

Sumber kamera di mode browser: video contoh, CCTV publik Jakarta, bagikan layar, webcam dan file video. CCTV Jakarta diputar dengan hls.js dan dianalisis sampai 5 frame per detik per kamera. Kecepatan itu tercapai dengan GPU NVIDIA RTX 3050 untuk dua kamera, sedangkan GPU terintegrasi AMD mencapai sekitar 2 frame per detik.

Kode mode browser ada di `src/engine/`: `yolo.ts` (letterbox, dekode, NMS), `tracker.ts` (aturan 3 dari 6 frame untuk video, 5 dari 10 frame untuk siaran langsung), `camera.ts`, `store.ts` dan `detector.worker.ts` (model di Web Worker).

## Menjalankan secara lokal

```bash
cd frontend
npm install
npm run dev
```

Buka `http://localhost:5173`. Butuh Node.js 22.

## Konfigurasi

| Variabel | Keterangan | Bawaan |
|----------|------------|--------|
| `VITE_API_URL` | Alamat dasar backend. Kosong berarti mode browser. Alamat WebSocket diturunkan otomatis dengan path `/ws`. | Kosong |

Variabel dibaca saat build, jadi build ulang setelah mengubahnya.

## Endpoint backend yang dipakai (mode server)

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
2. Biarkan `VITE_API_URL` kosong untuk mode browser, lalu tekan Deploy.

Catatan:

- `vercel.json` mengarahkan semua rute ke `index.html` dan mengirim header isolasi (COOP dan COEP) agar WebAssembly dapat memakai beberapa thread.
- Kunjungan pertama mengunduh model sekitar 38 MB dan video contoh sekitar 27 MB. Kunjungan berikutnya memakai cache.
- Untuk mode server, isi `VITE_API_URL` dengan URL HTTPS dan izinkan CORS dari domain Vercel di backend.

## Struktur

```
src/
  types/       tipe data API
  lib/         klien API, konfigurasi, logika kotak deteksi, status pelanggaran, statistik
  engine/      deteksi di browser: model, pelacak, kamera, penyimpanan
  hooks/       hook React (WebSocket, polling, data)
  context/     konteks untuk notifikasi dan data langsung
  components/  komponen antarmuka
  pages/       halaman Monitor, Pelanggaran, Statistik dan Uji
```
