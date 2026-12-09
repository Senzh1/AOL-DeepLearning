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

## Deploy (Render + Vercel)

Urutan penting: backend dulu, lalu frontend, lalu kembali ke backend untuk mengisi CORS.

1. **Push ke GitHub.**
2. **Render (backend).** Buat Web Service sesuai bagian "Deploy ke Render" di [`../backend/README.md`](../backend/README.md) (Docker, Root Directory kosong, Dockerfile Path `backend/Dockerfile`, Build Context `.`, Health Check `/health`, plan Free). Isi `CORS_ORIGIN=http://localhost:3000` sementara dan `RUST_LOG=info`. Setelah live, buka `https://<render>.onrender.com/health` dan pastikan `model_loaded: true`.
3. **Vercel (frontend).** Add New Project, pilih repo, set **Root Directory** ke `frontend`, tambahkan env `NEXT_PUBLIC_API_URL=https://<render>.onrender.com`, lalu Deploy.
4. **Render lagi.** Ubah `CORS_ORIGIN=https://<proyek>.vercel.app` (tanpa `/` di akhir), lalu redeploy.
5. **Coba.** Buka situs Vercel, izinkan kamera, potret satu sampah.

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
