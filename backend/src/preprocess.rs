//! Image preprocessing that reproduces the Python/PIL training pipeline.

use crate::labels::Labels;
use image::imageops::{self, FilterType};
use image::{DynamicImage, ImageDecoder, ImageFormat, ImageReader, Limits, RgbImage};
use std::io::Cursor;

/// Maximum decoded width/height accepted.
const MAX_DIMENSION: u32 = 8000;
/// Maximum long/short side ratio accepted (bounds resize buffer size).
const MAX_ASPECT_RATIO: u32 = 20;

#[derive(Debug, thiserror::Error)]
pub enum PreprocessError {
    #[error("unsupported image format")]
    Unsupported,
    #[error("corrupt image: {0}")]
    Corrupt(String),
    #[error("image dimensions too large")]
    TooLarge,
}

fn map_image_error(e: image::ImageError) -> PreprocessError {
    match e {
        image::ImageError::Limits(_) => PreprocessError::TooLarge,
        other => PreprocessError::Corrupt(other.to_string()),
    }
}

/// Decode JPEG/PNG/WebP bytes into RGB8, applying EXIF orientation.
pub fn load_image(bytes: &[u8]) -> Result<RgbImage, PreprocessError> {
    let mut reader = ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()
        .map_err(|e| PreprocessError::Corrupt(e.to_string()))?;
    match reader.format() {
        Some(ImageFormat::Jpeg | ImageFormat::Png | ImageFormat::WebP) => {}
        _ => return Err(PreprocessError::Unsupported),
    }
    let mut limits = Limits::default();
    limits.max_image_width = Some(MAX_DIMENSION);
    limits.max_image_height = Some(MAX_DIMENSION);
    reader.limits(limits);

    let mut decoder = reader.into_decoder().map_err(map_image_error)?;
    let orientation = decoder.orientation().map_err(map_image_error)?;
    let mut img = DynamicImage::from_decoder(decoder).map_err(map_image_error)?;
    img.apply_orientation(orientation);
    let rgb = img.to_rgb8();
    let (short, long) = (rgb.width().min(rgb.height()), rgb.width().max(rgb.height()));
    if short == 0 {
        return Err(PreprocessError::Corrupt("empty image".into()));
    }
    if long as u64 > MAX_ASPECT_RATIO as u64 * short as u64 {
        return Err(PreprocessError::Corrupt("extreme aspect ratio".into()));
    }
    Ok(rgb)
}

/// Scale `long` by `target / short`, rounding half to even (Python `round`).
fn scaled_round(long: u32, target: u32, short: u32) -> u32 {
    (long as f64 * target as f64 / short as f64).round_ties_even() as u32
}

/// Scale `long` by `target / short`, flooring.
fn scaled_floor(long: u32, target: u32, short: u32) -> u32 {
    (long as f64 * target as f64 / short as f64).floor() as u32
}

fn resize_to(img: &RgbImage, w: u32, h: u32, filter: FilterType) -> RgbImage {
    imageops::resize(img, w.max(1), h.max(1), filter)
}

/// Dimensions after scaling so the short side equals `target`.
fn target_dims(w: u32, h: u32, target: u32, long_side: fn(u32, u32, u32) -> u32) -> (u32, u32) {
    if w <= h {
        (target, long_side(h, target, w))
    } else {
        (long_side(w, target, h), target)
    }
}

/// Two-stage resize: Lanczos3 when the short side exceeds `target`, then
/// bilinear when the short side still differs from `target`.
pub fn resize_short_side(img: &RgbImage, target: u32) -> RgbImage {
    let short = img.width().min(img.height());
    let stage1 = if short > target {
        let (w, h) = target_dims(img.width(), img.height(), target, scaled_round);
        Some(resize_to(img, w, h, FilterType::Lanczos3))
    } else {
        None
    };
    let cur = stage1.as_ref().unwrap_or(img);
    if cur.width().min(cur.height()) != target {
        let (w, h) = target_dims(cur.width(), cur.height(), target, scaled_floor);
        return resize_to(cur, w, h, FilterType::Triangle);
    }
    cur.clone()
}

fn crop_offset(len: u32, size: u32) -> u32 {
    ((len.saturating_sub(size)) as f64 / 2.0).round_ties_even() as u32
}

pub fn center_crop(img: &RgbImage, size: u32) -> RgbImage {
    let x = crop_offset(img.width(), size);
    let y = crop_offset(img.height(), size);
    imageops::crop_imm(img, x, y, size, size).to_image()
}

/// CHW f32 tensor: `(pixel / 255 - mean) / std` per channel.
pub fn to_tensor(img: &RgbImage, labels: &Labels) -> Vec<f32> {
    let (w, h) = (img.width() as usize, img.height() as usize);
    let plane = w * h;
    let mut out = vec![0f32; 3 * plane];
    for (i, px) in img.pixels().enumerate() {
        for c in 0..3 {
            out[c * plane + i] = (px[c] as f32 / 255.0 - labels.mean[c]) / labels.std[c];
        }
    }
    out
}

pub fn preprocess(img: &RgbImage, labels: &Labels) -> Vec<f32> {
    let resized = resize_short_side(img, labels.resize);
    let cropped = center_crop(&resized, labels.input_size);
    to_tensor(&cropped, labels)
}

/// Downscale (never upscale) so the short side is at most `max_short`.
pub fn shrink_for_storage(img: &RgbImage, max_short: u32) -> RgbImage {
    let short = img.width().min(img.height());
    if short <= max_short {
        return img.clone();
    }
    let (w, h) = target_dims(img.width(), img.height(), max_short, scaled_round);
    resize_to(img, w, h, FilterType::Lanczos3)
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::codecs::jpeg::JpegEncoder;
    use image::{ExtendedColorType, ImageEncoder, Rgb};

    fn labels() -> Labels {
        Labels {
            classes: vec![],
            category: Default::default(),
            mean: [0.485, 0.456, 0.406],
            std: [0.229, 0.224, 0.225],
            input_size: 224,
            resize: 256,
        }
    }

    fn gradient(w: u32, h: u32) -> RgbImage {
        RgbImage::from_fn(w, h, |x, y| Rgb([(x % 256) as u8, (y % 256) as u8, 77]))
    }

    fn encode_png(raw: &[u8], w: u32, h: u32, ct: ExtendedColorType) -> Vec<u8> {
        let mut out = Vec::new();
        image::codecs::png::PngEncoder::new(&mut out)
            .write_image(raw, w, h, ct)
            .unwrap();
        out
    }

    fn encode_jpeg(img: &RgbImage) -> Vec<u8> {
        let mut out = Vec::new();
        JpegEncoder::new_with_quality(&mut out, 90)
            .write_image(
                img.as_raw(),
                img.width(),
                img.height(),
                ExtendedColorType::Rgb8,
            )
            .unwrap();
        out
    }

    #[test]
    fn resize_large_uses_short_side_256() {
        let r = resize_short_side(&gradient(1000, 750), 256);
        assert_eq!(r.dimensions(), (341, 256));
    }

    #[test]
    fn resize_round_half_even() {
        let r = resize_short_side(&gradient(515, 512), 256);
        assert_eq!(r.dimensions(), (258, 256));
        let r = resize_short_side(&gradient(513, 512), 256);
        assert_eq!(r.dimensions(), (256, 256));
    }

    #[test]
    fn resize_small_upscales_bilinear() {
        assert_eq!(
            resize_short_side(&gradient(100, 80), 256).dimensions(),
            (320, 256)
        );
        assert_eq!(
            resize_short_side(&gradient(3000, 300), 256).dimensions(),
            (2560, 256)
        );
    }

    #[test]
    fn resize_exact_256_is_noop() {
        let img = gradient(300, 256);
        assert_eq!(resize_short_side(&img, 256), img);
    }

    #[test]
    fn center_crop_offsets() {
        let img = RgbImage::from_fn(341, 256, |x, y| Rgb([(x % 256) as u8, (y % 256) as u8, 0]));
        let c = center_crop(&img, 224);
        assert_eq!(c.dimensions(), (224, 224));
        let p = c.get_pixel(0, 0);
        assert_eq!(p[0], 58);
        assert_eq!(p[1], 16);
    }

    #[test]
    fn to_tensor_normalizes() {
        let img = RgbImage::from_pixel(224, 224, Rgb([255, 0, 0]));
        let t = to_tensor(&img, &labels());
        assert_eq!(t.len(), 150528);
        assert!((t[0] - (1.0 - 0.485) / 0.229).abs() < 1e-5);
        assert!((t[224 * 224] - (0.0 - 0.456) / 0.224).abs() < 1e-5);
        assert!((t[2 * 224 * 224] - (0.0 - 0.406) / 0.225).abs() < 1e-5);
    }

    #[test]
    fn preprocess_small_and_wide_give_full_tensor() {
        assert_eq!(preprocess(&gradient(100, 80), &labels()).len(), 150528);
        assert_eq!(preprocess(&gradient(3000, 300), &labels()).len(), 150528);
    }

    #[test]
    fn load_rejects_non_image() {
        assert!(matches!(
            load_image(b"hello"),
            Err(PreprocessError::Unsupported)
        ));
        let gif = [
            0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00, 0xFF,
            0xFF, 0xFF, 0x00, 0x00, 0x00, 0x2C, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00,
            0x00, 0x02, 0x02, 0x44, 0x01, 0x00, 0x3B,
        ];
        assert!(matches!(
            load_image(&gif),
            Err(PreprocessError::Unsupported)
        ));
    }

    #[test]
    fn load_rejects_truncated_jpeg() {
        let jpg = encode_jpeg(&gradient(64, 64));
        let cut = &jpg[..jpg.len() / 2];
        assert!(matches!(load_image(cut), Err(PreprocessError::Corrupt(_))));
    }

    #[test]
    fn load_converts_rgba_gray_16bit() {
        let rgba = encode_png(&[10u8; 8 * 4 * 4], 8, 4, ExtendedColorType::Rgba8);
        assert_eq!(load_image(&rgba).unwrap().dimensions(), (8, 4));
        let luma = encode_png(&[10u8; 6 * 5], 6, 5, ExtendedColorType::L8);
        assert_eq!(load_image(&luma).unwrap().dimensions(), (6, 5));
        let rgb16 = encode_png(&[7u8; 5 * 3 * 6], 5, 3, ExtendedColorType::Rgb16);
        assert_eq!(load_image(&rgb16).unwrap().dimensions(), (5, 3));
    }

    fn with_exif_orientation(jpg: &[u8], orientation: u16) -> Vec<u8> {
        let mut tiff = vec![b'I', b'I', 42, 0, 8, 0, 0, 0, 1, 0];
        tiff.extend_from_slice(&0x0112u16.to_le_bytes());
        tiff.extend_from_slice(&3u16.to_le_bytes());
        tiff.extend_from_slice(&1u32.to_le_bytes());
        tiff.extend_from_slice(&orientation.to_le_bytes());
        tiff.extend_from_slice(&[0, 0]);
        tiff.extend_from_slice(&0u32.to_le_bytes());
        let mut payload = b"Exif\0\0".to_vec();
        payload.extend_from_slice(&tiff);
        let mut out = vec![0xFF, 0xD8, 0xFF, 0xE1];
        out.extend_from_slice(&((payload.len() + 2) as u16).to_be_bytes());
        out.extend_from_slice(&payload);
        out.extend_from_slice(&jpg[2..]);
        out
    }

    #[test]
    fn load_applies_exif_orientation() {
        let jpg = encode_jpeg(&gradient(40, 20));
        assert_eq!(load_image(&jpg).unwrap().dimensions(), (40, 20));
        let rotated = with_exif_orientation(&jpg, 6);
        assert_eq!(load_image(&rotated).unwrap().dimensions(), (20, 40));
    }

    #[test]
    fn load_rejects_too_large() {
        let png = encode_png(&vec![0u8; 9000 * 10], 9000, 10, ExtendedColorType::L8);
        assert!(matches!(load_image(&png), Err(PreprocessError::TooLarge)));
    }

    #[test]
    fn load_rejects_extreme_aspect() {
        let png = encode_png(&[0u8; 8000], 8000, 1, ExtendedColorType::L8);
        assert!(matches!(load_image(&png), Err(PreprocessError::Corrupt(_))));
    }

    #[test]
    fn load_accepts_20_to_1() {
        let png = encode_png(&vec![0u8; 2000 * 100], 2000, 100, ExtendedColorType::L8);
        assert_eq!(load_image(&png).unwrap().dimensions(), (2000, 100));
    }

    #[test]
    fn load_rejects_just_over_20_to_1() {
        let png = encode_png(&vec![0u8; 2050 * 100], 2050, 100, ExtendedColorType::L8);
        assert!(matches!(load_image(&png), Err(PreprocessError::Corrupt(_))));
    }

    #[test]
    fn shrink_keeps_small() {
        let img = gradient(400, 300);
        assert_eq!(shrink_for_storage(&img, 512), img);
        assert_eq!(
            shrink_for_storage(&gradient(2000, 1000), 512).dimensions(),
            (1024, 512)
        );
    }
}
