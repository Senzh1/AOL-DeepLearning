# Frontend klasifikasi sampah

Antarmuka web (Next.js 16) untuk kotak sampah pintar. Halaman ini memakai kamera browser, mengirim foto ke backend Rust (`/classify`), lalu menyalakan kompartemen yang sesuai (Organik, Anorganik, B3).

## Jalankan lokal

Prasyarat: Node.js dan backend yang sudah jalan.

1. Jalankan backend dulu (lihat [`../backend/README.md`](../backend/README.md), bagian Prasyarat: model ONNX harus sudah diunduh ke `ml/models/mnv3_v1/`):

   ```bash
   cd backend
   cargo run --release
   ```

2. Jalankan frontend di terminal lain:

   ```bash
   cd frontend
   npm install
   cp .env.example .env.local
   npm run dev
   ```

3. Buka http://localhost:3000. Kamera browser hanya jalan di `localhost` atau HTTPS.

## Variabel lingkungan

| Variabel | Default | Keterangan |
|----------|---------|------------|
| `NEXT_PUBLIC_API_URL` | `http://127.0.0.1:8080` | URL backend |
| `NEXT_PUBLIC_SUS_FORM_URL` | kosong | Link kuesioner. Kosong = tombol kuesioner disembunyikan |

Variabel `NEXT_PUBLIC_*` ikut tertanam saat build. Di Vercel, setelah mengubahnya kamu harus Redeploy.

## Skrip

| Perintah | Fungsi |
|----------|--------|
| `npm run dev` | Server pengembangan |
| `npm run build` / `npm start` | Build produksi / jalankan hasil build |
| `npm run lint` | Lint |
| `npm test` | Tes |
| `npm run test:cov` | Tes dengan laporan cakupan |
| `npm run e2e` | Tes E2E Playwright (backend di-mock) |

## Tes

- **Unit/komponen (Vitest):** `npm test`. Cakupan `lib/**` minimal 80% lewat `npm run test:cov`.
- **E2E (Playwright):** sekali saja jalankan `npx playwright install chromium`, lalu `npm run e2e`. Skrip ini membuat video webcam palsu `e2e/fixtures/bottle.y4m` (latar polos, kotak gelap di zona, latar polos; diputar berulang), membangun frontend dengan `NEXT_PUBLIC_API_URL=http://127.0.0.1:8080`, menjalankannya di port 3100, dan men-mock `/health`, `/classify`, `/confirm`, `/stats` dengan `page.route`. Backend asli tidak diperlukan.
- `npm run e2e` selalu membangun ulang frontend dan memulai server baru di port 3100. Untuk memakai server yang sudah jalan (misalnya saat iterasi), set `E2E_REUSE=1`; pastikan server itu dibangun dengan `NEXT_PUBLIC_API_URL=http://127.0.0.1:8080`.
- Kasus "kamera ditolak" memakai `getUserMedia` yang ditolak dengan `NotAllowedError`, karena flag Chromium berlaku per browser, bukan per context.

## Panduan demo

1. Buka web 2 menit sebelum presentasi supaya server Render sempat bangun (pertama kali sekitar 1 menit).
2. Pasang latar polos berwarna terang di belakang kotak zona. Jauhkan wajah dan tangan dari kotak saat klik **Kalibrasi & mulai**.
3. Klik **Kalibrasi ulang** kapan pun cahaya ruangan berubah.
   Di laptop yang pernah memakai aplikasi ini, panduan awal tidak muncul lagi: klik **Kalibrasi** (atau **Kalibrasi ulang**) dengan kotak kosong sebelum mulai.
   Kalau kotak tetap kuning, angkat sampahnya lalu klik **Kalibrasi ulang**.
4. Urutan demo:
   1. Botol plastik: Anorganik menyala.
   2. Kulit pisang: Organik menyala.
   3. Baterai: B3 menyala merah dengan instruksi penanganan.
   4. Benda ambigu: sistem ragu, pilih jenisnya sendiri (alur ragu).
   5. Buka halaman **Statistik** untuk menunjukkan angka dan grafik.

## Deploy (Render + Vercel)

Urutan penting: backend dulu, lalu frontend, lalu kembali ke backend untuk mengisi CORS.

1. **Push ke GitHub.**
2. **Render (backend).** Buat Web Service sesuai bagian "Deploy ke Render" di [`../backend/README.md`](../backend/README.md) (Docker, Root Directory kosong, Dockerfile Path `backend/Dockerfile`, Build Context `.`, Health Check `/health`, plan Free). Isi `CORS_ORIGIN=http://localhost:3000` sementara dan `RUST_LOG=info`. Setelah live, buka `https://<render>.onrender.com/health` dan pastikan `model_loaded: true`.
3. **Vercel (frontend).** Add New Project, pilih repo, set **Root Directory** ke `frontend`, tambahkan env `NEXT_PUBLIC_API_URL=https://<render>.onrender.com`, lalu Deploy.
4. **Render lagi.** Ubah `CORS_ORIGIN=https://<proyek>.vercel.app` (tanpa `/` di akhir), lalu redeploy.
5. **Coba.** Buka situs Vercel, izinkan kamera, potret satu sampah.

Sesi uji kelas di Wi-Fi kampus bersama: setel `RATE_LIMIT_PER_SEC=50` dan `RATE_LIMIT_BURST=100` di Render (banyak perangkat bisa berbagi satu IP). Catatan: `TRUST_PROXY=true` memakai alamat paling kiri di `X-Forwarded-For`, yang bisa dipalsukan klien. Untuk demo ini dapat diterima.

Catatan plan Free Render:
- Instance tidur setelah 15 menit tanpa trafik. Permintaan pertama setelah itu butuh sekitar 1 menit (cold start).
- Disk sementara: statistik dan foto koreksi hilang saat restart/redeploy.

## Cek manual lokal (pemilik proyek)

1. Jalankan backend dan `npm run dev`.
2. Buka http://localhost:3000.
3. Pegang botol di dalam kotak, klik **Foto**: kompartemen yang sesuai menyala.
4. Di DevTools, tab Network, lihat respons `/classify`: `waktu_inferensi_ms` harus di bawah 500.

## Troubleshooting

- **Error CORS di console browser:** `CORS_ORIGIN` di Render harus persis sama dengan origin Vercel, tanpa `/` di akhir. Setelah diubah, redeploy Render.
- **Kamera diblokir:** buka pengaturan izin situs di browser dan izinkan kamera. Pastikan halaman diakses lewat HTTPS atau localhost.
- **Permintaan pertama lambat:** Render sedang bangun dari tidur (sekitar 1 menit). Coba lagi setelah itu.
- **Frontend masih memanggil URL lama:** `NEXT_PUBLIC_*` tertanam saat build, jadi Redeploy di Vercel setelah mengubahnya.
