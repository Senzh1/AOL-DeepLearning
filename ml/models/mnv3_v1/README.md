# Model mnv3_v1: MobileNetV3-Large, 6 kelas sampah

Model pertama yang memenuhi target proyek. Dilatih 2026-12-08 di Kaggle
(notebook `senzhi/train-kaggle` version 2, GPU Tesla T4) dari commit `923a221`,
dataset `senzhi/smart-waste-sorting-v1` (11.546 gambar, split 70/15/15, seed 42).

## File

| File | Di git? | Keterangan |
|------|:------:|------------|
| `model.onnx` | ❌ (GitHub Release) | model untuk inferensi, 16 MB |
| `best.pt` | ❌ (GitHub Release) | checkpoint PyTorch (state dict epoch terbaik), 17 MB |
| `labels.json` | ✅ | urutan kelas, mapping kategori, preprocessing |
| `metrics.json` | ✅ | argumen training + metrik val/test lengkap |
| `confusion_matrix.csv` | ✅ | confusion matrix test set |
| `history.csv` | ✅ | loss & metrik validasi per epoch |

`*.onnx` dan `*.pt` di-ignore git. Unduh dari Release (jalankan dari `Code/`):

```
gh release download model-mnv3-v1 -R Senzh1/AOL-DeepLearning -D ml/models/mnv3_v1
```

SHA-256:
- `model.onnx`: `379ea1cbcfee2b76cb5a66fb80a4547e18294ef1fce8680fce729487c1d6c4eb`
- `best.pt`: `33f2c3430e25057b6f6321ad3e23f27d924812aa09ac9efe939dc12036a548d5`

## Kontrak ONNX

- Input `input`: `float32[batch, 3, 224, 224]`, RGB, NCHW
- Output `logits`: `float32[batch, 6]`, **belum** di-softmax
- Opset 17, ukuran batch dinamis

Preprocessing (harus sama persis dengan training):
1. Resize sisi pendek ke 256 (bilinear)
2. Center crop 224×224
3. Skala ke [0, 1], lalu normalisasi `mean = [0.485, 0.456, 0.406]`, `std = [0.229, 0.224, 0.225]`

Urutan kelas (indeks logits): `organik, plastik, kertas, logam, kaca, b3`.
Kategori: organik → **Organik**; plastik/kertas/logam/kaca → **Anorganik**; b3 → **B3**.

## Training

`mobilenet_v3_large` pretrained ImageNet, 30 epoch, batch 64, lr 3e-4, patience 6
(early stopping tidak terpicu; loss sudah datar sejak ±epoch 25).

## Hasil

| Metrik | Target | Val | Test |
|--------|-------:|----:|-----:|
| Macro F1 | ≥ 0.85 | 0.951 | **0.954** |
| Recall B3 | ≥ 0.90 | 0.960 | **0.967** |
| Akurasi 6 kelas | – | 0.950 | 0.953 |
| Akurasi 3 kategori | – | 0.985 | 0.985 |

Recall per kelas (test): organik 0.99 · kertas 0.98 · b3 0.97 · kaca 0.95 · logam 0.94 · **plastik 0.90**

Confusion matrix test (baris = label asli, kolom = prediksi):

|         | organik | plastik | kertas | logam | kaca | b3 |
|---------|-----:|-----:|-----:|-----:|-----:|-----:|
| organik | 244 | 0 | 1 | 0 | 0 | 1 |
| plastik | 2 | 269 | 5 | 10 | 11 | 3 |
| kertas  | 0 | 1 | 293 | 3 | 1 | 2 |
| logam   | 0 | 7 | 4 | 270 | 2 | 3 |
| kaca    | 2 | 5 | 1 | 5 | 285 | 2 |
| b3      | 2 | 2 | 3 | 3 | 0 | 289 |

## Keterbatasan

- **Plastik paling lemah.** Sering tertukar dengan kaca (botol bening) dan logam (kemasan
  metalik). Karena ketiganya Anorganik, kesalahan ini tidak memengaruhi pemilahan tempat sampah.
- **Test set berasal dari distribusi yang sama dengan training** (gambar dataset publik).
  Akurasi pada foto kamera asli kemungkinan lebih rendah. Masih perlu test set foto sendiri.
- **Lisensi:** sebagian data ber-lisensi NC (NexTech14, RealWaste) dan sebagian besar data B3 berasal
  dari HF 4w4kt yang lisensinya belum jelas. Model ini **hanya untuk penelitian/non-komersial**.
  Lihat `docs/dataset-research.md` §6.
