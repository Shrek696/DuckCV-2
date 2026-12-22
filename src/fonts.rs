use serde::Serialize;
use std::collections::BTreeSet;
use typst::foundations::Bytes;
use typst::text::{Font, FontBook, FontInfo};
use typst::utils::LazyHash;

pub const MAX_FONT_BYTES: usize = 15 * 1024 * 1024; // 15 MiB

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FontRegistrationInfo {
    pub slot_id: String,
    pub families: Vec<String>,
    pub faces: usize,
}

struct Slot {
    id: String,
    fonts: Vec<Font>,
    /// Replaces the name inside the file. Some variable fonts call themselves "DM Sans 9pt".
    family: Option<String>,
}

pub struct FontRegistry {
    slots: Vec<Slot>,
    flat_fonts: Vec<(Font, FontInfo)>,
    book: LazyHash<FontBook>,
}

impl Default for FontRegistry {
    fn default() -> Self {
        Self::new()
    }
}

impl FontRegistry {
    pub fn new() -> Self {
        Self {
            slots: Vec::new(),
            flat_fonts: Vec::new(),
            book: LazyHash::new(FontBook::new()),
        }
    }

    pub fn register(
        &mut self,
        slot_id: &str,
        family: Option<&str>,
        bytes: &[u8],
    ) -> Result<FontRegistrationInfo, String> {
        let slot_clean = slot_id.trim();
        if slot_clean.is_empty() || slot_clean.len() > 160 {
            return Err("Invalid font slot_id (must be 1..=160 non-empty characters).".to_string());
        }
        if bytes.is_empty() {
            return Err("Font buffer is empty.".to_string());
        }
        if bytes.len() > MAX_FONT_BYTES {
            return Err(format!(
                "Font buffer exceeds the 15 MiB limit ({} bytes).",
                bytes.len()
            ));
        }
        if !has_valid_sfnt_header(bytes) {
            return Err(
                "Unsupported or corrupt font file (expected valid TTF, OTF, or TTC header)."
                    .to_string(),
            );
        }

        let parsed: Vec<Font> = Font::iter(Bytes::new(bytes.to_vec())).collect();
        if parsed.is_empty() {
            return Err("No valid font faces could be parsed from font file.".to_string());
        }

        let mut families_set = BTreeSet::new();
        for face in &parsed {
            let fam = face.info().family.trim();
            if !fam.is_empty() {
                families_set.insert(fam.to_string());
            }
        }
        let family = family
            .map(str::trim)
            .filter(|name| !name.is_empty() && name.len() <= 120)
            .map(str::to_string);
        let families: Vec<String> = match &family {
            Some(name) => vec![name.clone()],
            None => families_set.into_iter().collect(),
        };
        if families.is_empty() {
            return Err("Parsed font contains no valid family name.".to_string());
        }

        let faces = parsed.len();
        let slot = Slot {
            id: slot_clean.to_string(),
            fonts: parsed,
            family,
        };
        match self.slots.iter_mut().find(|s| s.id == slot_clean) {
            Some(existing) => *existing = slot,
            None => self.slots.push(slot),
        }
        self.rebuild();

        Ok(FontRegistrationInfo {
            slot_id: slot_clean.to_string(),
            families,
            faces,
        })
    }

    pub fn remove(&mut self, slot_id: &str) -> bool {
        let prev_len = self.slots.len();
        self.slots.retain(|s| s.id != slot_id);
        if self.slots.len() != prev_len {
            self.rebuild();
            true
        } else {
            false
        }
    }

    pub fn list_families(&self) -> Vec<String> {
        let mut set = BTreeSet::new();
        for (_, info) in &self.flat_fonts {
            let fam = info.family.trim();
            if !fam.is_empty() {
                set.insert(fam.to_string());
            }
        }
        set.into_iter().collect()
    }

    pub fn ordered_fallback_families(&self) -> Vec<String> {
        let mut out = Vec::new();
        for (_, info) in &self.flat_fonts {
            let fam = info.family.trim().to_string();
            if !fam.is_empty() && !out.contains(&fam) {
                out.push(fam);
            }
        }
        out
    }

    pub fn is_empty(&self) -> bool {
        self.flat_fonts.is_empty()
    }

    pub fn book(&self) -> &LazyHash<FontBook> {
        &self.book
    }

    pub fn font(&self, index: usize) -> Option<Font> {
        self.flat_fonts.get(index).map(|(font, _)| font.clone())
    }

    fn rebuild(&mut self) {
        self.flat_fonts.clear();
        for slot in &self.slots {
            for font in &slot.fonts {
                let mut info = font.info().clone();
                if let Some(name) = &slot.family {
                    info.family = name.clone();
                }
                self.flat_fonts.push((font.clone(), info));
            }
        }
        self.book = LazyHash::new(FontBook::from_infos(
            self.flat_fonts.iter().map(|(_, info)| info.clone()),
        ));
    }
}

fn has_valid_sfnt_header(bytes: &[u8]) -> bool {
    if bytes.len() < 12 {
        return false;
    }
    matches!(
        &bytes[0..4],
        [0x00, 0x01, 0x00, 0x00] | b"OTTO" | b"true" | b"ttcf"
    )
}
