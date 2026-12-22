use image::imageops::FilterType;
use image::{DynamicImage, ImageDecoder, ImageFormat, ImageReader, Limits};
use std::io::Cursor;

pub const MAX_PHOTO_INPUT_BYTES: usize = 10 * 1024 * 1024; // 10 MiB
pub const MAX_PHOTO_PIXELS: u64 = 25_000_000; // 25 MP
pub const MAX_PHOTO_DIMENSION: u32 = 720;

/// Decodes PNG/JPEG/WebP, enforces size & megapixel caps, downscales proportionally
/// to at most 720x720, and re-encodes to fresh PNG bytes (stripping all EXIF/GPS/XMP metadata).
pub fn process_photo_bytes(image_bytes: &[u8]) -> Result<Vec<u8>, String> {
    if image_bytes.is_empty() {
        return Err("Photo buffer is empty.".to_string());
    }
    if image_bytes.len() > MAX_PHOTO_INPUT_BYTES {
        return Err(format!(
            "Photo exceeds the 10 MiB limit ({} bytes).",
            image_bytes.len()
        ));
    }

    let reader = ImageReader::new(Cursor::new(image_bytes))
        .with_guessed_format()
        .map_err(|e| format!("Failed to inspect photo format: {e}"))?;

    let format = reader
        .format()
        .ok_or_else(|| "Unsupported image format (expected PNG, JPEG, or WebP).".to_string())?;

    if !matches!(
        format,
        ImageFormat::Png | ImageFormat::Jpeg | ImageFormat::WebP
    ) {
        return Err("Unsupported image format (expected PNG, JPEG, or WebP).".to_string());
    }

    let (width, height) = reader
        .into_dimensions()
        .map_err(|e| format!("Failed to read photo dimensions: {e}"))?;

    if width == 0 || height == 0 {
        return Err("Photo has zero width or height.".to_string());
    }

    let total_pixels = u64::from(width) * u64::from(height);
    if total_pixels > MAX_PHOTO_PIXELS {
        return Err(format!(
            "Photo resolution ({width}x{height} = {total_pixels} px) exceeds the 25 MP limit."
        ));
    }

    let mut decode_reader = ImageReader::new(Cursor::new(image_bytes))
        .with_guessed_format()
        .map_err(|e| format!("Failed to prepare photo decoder: {e}"))?;
    let mut limits = Limits::default();
    limits.max_image_width = Some(20_000);
    limits.max_image_height = Some(20_000);
    limits.max_alloc = Some(128 * 1024 * 1024);
    decode_reader.limits(limits);

    // Phones store rotation in EXIF. Apply it before the metadata is dropped.
    let mut decoder = decode_reader
        .into_decoder()
        .map_err(|e| format!("Failed to decode photo: {e}"))?;
    let orientation = decoder
        .orientation()
        .map_err(|e| format!("Failed to read photo orientation: {e}"))?;
    let mut img =
        DynamicImage::from_decoder(decoder).map_err(|e| format!("Failed to decode photo: {e}"))?;
    img.apply_orientation(orientation);

    let resized = if img.width() > MAX_PHOTO_DIMENSION || img.height() > MAX_PHOTO_DIMENSION {
        img.resize(
            MAX_PHOTO_DIMENSION,
            MAX_PHOTO_DIMENSION,
            FilterType::Lanczos3,
        )
    } else {
        img
    };

    let mut png_bytes = Vec::new();
    resized
        .write_to(&mut Cursor::new(&mut png_bytes), ImageFormat::Png)
        .map_err(|e| format!("Failed to encode clean PNG photo: {e}"))?;

    Ok(png_bytes)
}

/// Extracts and sanitizes a photo from a validated `data:image/...;base64,...` data URL.
pub fn decode_and_process_data_url(data_url: &str) -> Result<Vec<u8>, String> {
    let trimmed = data_url.trim();
    let comma = trimmed
        .find(',')
        .ok_or_else(|| "Invalid photo data URL (missing comma separator).".to_string())?;
    let header = trimmed[..comma].to_ascii_lowercase();
    let valid_header = matches!(
        header.as_str(),
        "data:image/png;base64"
            | "data:image/jpeg;base64"
            | "data:image/jpg;base64"
            | "data:image/webp;base64"
    );
    if !valid_header {
        return Err("Unsupported photo data URL MIME type.".to_string());
    }

    let b64_payload = &trimmed[comma + 1..];
    let raw_bytes = decode_base64(b64_payload, MAX_PHOTO_INPUT_BYTES)?;
    process_photo_bytes(&raw_bytes)
}

/// Strict, zero-dependency RFC 4648 base64 decoder with output byte cap.
pub fn decode_base64(input: &str, max_decoded_bytes: usize) -> Result<Vec<u8>, String> {
    let mut out = Vec::with_capacity((input.len() / 4).saturating_mul(3).min(max_decoded_bytes));
    let mut buf: u32 = 0;
    let mut bits: u8 = 0;
    let mut padding_seen = false;

    for b in input.bytes() {
        if b.is_ascii_whitespace() {
            continue;
        }
        if b == b'=' {
            padding_seen = true;
            continue;
        }
        if padding_seen {
            return Err("Invalid base64 padding in photo data.".to_string());
        }
        let val = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            _ => return Err("Invalid base64 character in photo data.".to_string()),
        };
        buf = (buf << 6) | u32::from(val);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            if out.len() >= max_decoded_bytes {
                return Err("Decoded photo exceeds the 10 MiB safety limit.".to_string());
            }
            out.push(((buf >> bits) & 0xFF) as u8);
        }
    }

    if out.is_empty() {
        return Err("Empty base64 payload in photo data.".to_string());
    }
    Ok(out)
}
