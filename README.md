# AOL-DeepLearning — Smart Waste-Sorting Bin

Sistem *computer vision* untuk tempat sampah pintar yang memilah sampah secara otomatis
saat dibuang — terinspirasi dari sistem pemilahan sampah di Jepang, disesuaikan dengan
kategori sampah di Indonesia (PP 81/2012).

> Proyek AOL mata kuliah **COSC6051001 Deep Learning** — BINUS University.

## Masalah

Tempat sampah terpilah sudah banyak tersedia, namun masyarakat sering membuang sampah ke
kompartemen yang salah sehingga sampah tercampur dan sulit didaur ulang.

## Solusi

Kamera pada tempat sampah memotret sampah yang dibuang → model deep learning
mengklasifikasikan jenisnya → sistem mengarahkan sampah ke kompartemen yang benar.

### Kelas & Kategori

| Kelas (6)        | Kategori (3)  |
|------------------|---------------|
| Organik          | **Organik**   |
| Plastik          | **Anorganik** |
| Kertas / Kardus  | **Anorganik** |
| Logam            | **Anorganik** |
| Kaca             | **Anorganik** |
| B3               | **B3**        |

Jika *confidence* model di bawah ambang batas, sistem meminta konfirmasi manual.

## Arsitektur

```
[Next.js Frontend] --(upload gambar)--> [Rust Backend (Axum)] --> [ONNX Runtime] --> prediksi
                                                                      ^
                                     [ml/ : training PyTorch] --export ONNX--
```

## Struktur Repository

```
.
├── ml/         # Dataset, notebook, training & export model (Python / PyTorch)
├── backend/    # REST API inference (Rust / Axum + ONNX Runtime)
├── frontend/   # Web app & simulator tempat sampah (React / Next.js)
├── docs/       # Dokumentasi: problem statement, desain, laporan sprint
└── tests/      # Pengujian lintas komponen (integration / system / acceptance)
```

## Tech Stack

| Bagian    | Teknologi                                                  |
|-----------|------------------------------------------------------------|
| Model     | PyTorch, transfer learning (MobileNetV3 / EfficientNet-B0) |
| Format    | ONNX                                                       |
| Backend   | Rust, Axum, `ort` (ONNX Runtime)                           |
| Frontend  | React, Next.js                                             |
| SDLC      | Agile Scrum (sprint 2 minggu)                              |
| Tools     | GitHub, Notion                                             |

## Menjalankan Proyek

_Akan dilengkapi seiring pengembangan._

## Tim

_Daftar anggota kelompok._
