use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

pub const MAX_JSON_BYTES: usize = 8 * 1024 * 1024; // 8 MiB
pub const MAX_SECTIONS: usize = 50;
pub const MAX_ITEMS_PER_SECTION: usize = 200;
pub const MAX_BULLETS_PER_ITEM: usize = 40;
pub const MAX_PHOTO_DATA_URL_LEN: usize = 4 * 1024 * 1024;

pub const TEMPLATE_IDS: [&str; 12] = [
    "stockholm",
    "atelier",
    "gridline",
    "banner",
    "sidebar",
    "academic",
    "monospace",
    "split",
    "minimal",
    "timeline",
    "compact",
    "headline",
];

const FORBIDDEN_KEYS: [&str; 3] = ["__proto__", "constructor", "prototype"];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CvDocument {
    pub version: u32,
    pub content: CvContent,
    pub design: CvDesign,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CvContent {
    pub contact: CvContact,
    pub sections: Vec<CvSection>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CvContact {
    pub full_name: String,
    pub headline: String,
    pub email: String,
    pub phone: String,
    pub location: String,
    pub photo_enabled: bool,
    pub photo_data_url: String,
}

impl Default for CvContact {
    fn default() -> Self {
        Self {
            full_name: String::new(),
            headline: String::new(),
            email: String::new(),
            phone: String::new(),
            location: String::new(),
            photo_enabled: false,
            photo_data_url: String::new(),
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum SectionKind {
    Contact,
    Profile,
    Experience,
    Education,
    Skills,
    Languages,
    Projects,
    Links,
    Custom,
}

impl SectionKind {
    pub fn from_str_lossy(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "contact" => Some(Self::Contact),
            "profile" => Some(Self::Profile),
            "experience" => Some(Self::Experience),
            "education" => Some(Self::Education),
            "skills" => Some(Self::Skills),
            "languages" => Some(Self::Languages),
            "projects" => Some(Self::Projects),
            "links" => Some(Self::Links),
            "custom" => Some(Self::Custom),
            _ => None,
        }
    }

    pub fn default_title(self) -> &'static str {
        match self {
            Self::Contact => "Contact",
            Self::Profile => "Profile",
            Self::Experience => "Experience",
            Self::Education => "Education",
            Self::Skills => "Skills",
            Self::Languages => "Languages",
            Self::Projects => "Projects",
            Self::Links => "Links",
            Self::Custom => "Additional",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CvSection {
    pub id: String,
    pub kind: SectionKind,
    pub title: String,
    pub visible: bool,
    pub text: String,
    pub items: Vec<CvItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct CvItem {
    pub id: String,
    pub title: String,
    pub subtitle: String,
    pub location: String,
    pub date: String,
    pub url: String,
    pub description: String,
    pub bullets: Vec<String>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum PaperSize {
    A4,
    UsLetter,
}

impl PaperSize {
    pub fn as_typst_paper(self) -> &'static str {
        match self {
            Self::A4 => "a4",
            Self::UsLetter => "us-letter",
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum ColumnMode {
    Auto,
    Single,
    TwoLeft,
    TwoRight,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum HeaderStyle {
    Auto,
    Left,
    Centered,
    Split,
    Banner,
    Minimal,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CvDesign {
    pub template_id: String,
    pub heading_font: String,
    pub body_font: String,
    pub font_size_pt: f64,
    pub heading_scale: f64,
    pub accent_color: String,
    pub text_color: String,
    pub muted_color: String,
    pub sidebar_color: String,
    pub columns: ColumnMode,
    pub paper: PaperSize,
    pub margin_mm: f64,
    pub section_gap_pt: f64,
    pub item_gap_pt: f64,
    pub header_style: HeaderStyle,
}

impl Default for CvDesign {
    fn default() -> Self {
        Self {
            template_id: "stockholm".to_string(),
            heading_font: "Inter".to_string(),
            body_font: "Inter".to_string(),
            font_size_pt: 10.0,
            heading_scale: 1.2,
            accent_color: "#1B4965".to_string(),
            text_color: "#16181D".to_string(),
            muted_color: "#525866".to_string(),
            sidebar_color: "#F3F5F8".to_string(),
            columns: ColumnMode::Auto,
            paper: PaperSize::A4,
            margin_mm: 16.0,
            section_gap_pt: 12.0,
            item_gap_pt: 7.0,
            header_style: HeaderStyle::Auto,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SanitizedOutput {
    pub document: CvDocument,
    pub warnings: Vec<String>,
}

pub fn sanitize_document_str(raw_json: &str) -> Result<SanitizedOutput, String> {
    if raw_json.len() > MAX_JSON_BYTES {
        return Err(format!(
            "Document payload exceeds the 8 MiB limit ({} bytes).",
            raw_json.len()
        ));
    }

    let parsed: Value =
        serde_json::from_str(raw_json).map_err(|e| format!("Invalid JSON document: {e}"))?;

    let root = parsed
        .as_object()
        .ok_or_else(|| "Document root must be a JSON object.".to_string())?;

    let mut warnings = Vec::new();
    scan_forbidden_keys(&parsed, &mut warnings);

    let version = match root.get("version") {
        None | Some(Value::Null) => 1,
        Some(v) => match v.as_u64() {
            Some(1) => 1,
            Some(other) => {
                return Err(format!(
                    "Unsupported .duckcv.json version {other} (expected version 1)."
                ));
            }
            None => {
                return Err("Invalid .duckcv.json version field (expected 1).".to_string());
            }
        },
    };

    let content = match root.get("content") {
        Some(Value::Object(obj)) => sanitize_content(obj, &mut warnings),
        Some(_) => {
            warnings.push("Invalid 'content' field ignored; using empty content.".to_string());
            CvContent {
                contact: CvContact::default(),
                sections: default_sections(),
            }
        }
        None => CvContent {
            contact: CvContact::default(),
            sections: default_sections(),
        },
    };

    let design = match root.get("design") {
        Some(Value::Object(obj)) => sanitize_design(obj, &mut warnings),
        Some(_) => {
            warnings.push("Invalid 'design' field ignored; using default design.".to_string());
            CvDesign::default()
        }
        None => CvDesign::default(),
    };

    Ok(SanitizedOutput {
        document: CvDocument {
            version,
            content,
            design,
        },
        warnings,
    })
}

fn scan_forbidden_keys(val: &Value, warnings: &mut Vec<String>) {
    match val {
        Value::Object(map) => {
            for (k, v) in map {
                if FORBIDDEN_KEYS.contains(&k.as_str()) {
                    warnings.push(format!("Ignored forbidden JSON key '{k}'."));
                    continue;
                }
                scan_forbidden_keys(v, warnings);
            }
        }
        Value::Array(arr) => {
            for item in arr {
                scan_forbidden_keys(item, warnings);
            }
        }
        _ => {}
    }
}

fn default_sections() -> Vec<CvSection> {
    vec![CvSection {
        id: "sec-contact".to_string(),
        kind: SectionKind::Contact,
        title: "Contact".to_string(),
        visible: true,
        text: String::new(),
        items: Vec::new(),
    }]
}

fn sanitize_content(obj: &Map<String, Value>, warnings: &mut Vec<String>) -> CvContent {
    let contact = match obj.get("contact") {
        Some(Value::Object(c)) => sanitize_contact(c, warnings),
        Some(_) => {
            warnings.push("Invalid 'content.contact' ignored.".to_string());
            CvContact::default()
        }
        None => CvContact::default(),
    };

    let sections = match obj.get("sections") {
        Some(Value::Array(arr)) => {
            let mut out = Vec::with_capacity(arr.len().min(MAX_SECTIONS));
            if arr.len() > MAX_SECTIONS {
                warnings.push(format!(
                    "Truncated sections from {} to maximum of {MAX_SECTIONS}.",
                    arr.len()
                ));
            }
            for (idx, item) in arr.iter().take(MAX_SECTIONS).enumerate() {
                if let Some(sec_obj) = item.as_object() {
                    out.push(sanitize_section(sec_obj, idx, warnings));
                } else {
                    warnings.push(format!("Ignored non-object section at index {idx}."));
                }
            }
            out
        }
        Some(_) => {
            warnings.push("Invalid 'content.sections' ignored.".to_string());
            Vec::new()
        }
        None => Vec::new(),
    };

    CvContent { contact, sections }
}

fn sanitize_contact(obj: &Map<String, Value>, warnings: &mut Vec<String>) -> CvContact {
    let full_name = read_text(obj, "fullName", 200, "contact.fullName", warnings);
    let headline = read_text(obj, "headline", 200, "contact.headline", warnings);
    let email = read_text(obj, "email", 200, "contact.email", warnings);
    let phone = read_text(obj, "phone", 80, "contact.phone", warnings);
    let location = read_text(obj, "location", 200, "contact.location", warnings);
    let mut photo_enabled = obj
        .get("photoEnabled")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    let raw_photo = obj
        .get("photoDataUrl")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim();

    let photo_data_url = if raw_photo.is_empty() {
        String::new()
    } else if raw_photo.len() > MAX_PHOTO_DATA_URL_LEN {
        warnings.push("Removed photoDataUrl exceeding 4 MiB safety cap.".to_string());
        photo_enabled = false;
        String::new()
    } else if is_allowed_photo_data_url(raw_photo) {
        strip_control_chars(raw_photo)
    } else {
        warnings.push(
            "Removed unsupported or unsafe photoDataUrl (only PNG, JPEG, or WebP data URLs are allowed)."
                .to_string(),
        );
        photo_enabled = false;
        String::new()
    };

    CvContact {
        full_name,
        headline,
        email,
        phone,
        location,
        photo_enabled,
        photo_data_url,
    }
}

pub fn is_allowed_photo_data_url(raw: &str) -> bool {
    let lower_prefix: String = raw
        .chars()
        .take(32)
        .collect::<String>()
        .to_ascii_lowercase();
    lower_prefix.starts_with("data:image/png;base64,")
        || lower_prefix.starts_with("data:image/jpeg;base64,")
        || lower_prefix.starts_with("data:image/jpg;base64,")
        || lower_prefix.starts_with("data:image/webp;base64,")
}

fn sanitize_section(obj: &Map<String, Value>, idx: usize, warnings: &mut Vec<String>) -> CvSection {
    let kind = match obj.get("kind").and_then(Value::as_str) {
        Some(raw) => match SectionKind::from_str_lossy(raw) {
            Some(k) => k,
            None => {
                warnings.push(format!(
                    "Unknown section kind '{}' at index {idx}; defaulted to 'custom'.",
                    truncate_chars(&strip_control_chars(raw), 40)
                ));
                SectionKind::Custom
            }
        },
        None => SectionKind::Custom,
    };

    let mut id = read_text(obj, "id", 80, "section.id", warnings);
    if id.trim().is_empty() {
        id = format!("sec-{}", idx + 1);
    }

    let mut title = read_text(obj, "title", 120, "section.title", warnings);
    if title.trim().is_empty() {
        title = kind.default_title().to_string();
    }

    let visible = obj.get("visible").and_then(Value::as_bool).unwrap_or(true);

    let text = read_text(obj, "text", 8_000, "section.text", warnings);

    let items = match obj.get("items") {
        Some(Value::Array(arr)) => {
            if arr.len() > MAX_ITEMS_PER_SECTION {
                warnings.push(format!(
                    "Truncated items in section '{}' from {} to maximum of {MAX_ITEMS_PER_SECTION}.",
                    title,
                    arr.len()
                ));
            }
            let mut out = Vec::with_capacity(arr.len().min(MAX_ITEMS_PER_SECTION));
            for (i_idx, item) in arr.iter().take(MAX_ITEMS_PER_SECTION).enumerate() {
                if let Some(item_obj) = item.as_object() {
                    out.push(sanitize_item(item_obj, i_idx, warnings));
                }
            }
            out
        }
        _ => Vec::new(),
    };

    CvSection {
        id,
        kind,
        title,
        visible,
        text,
        items,
    }
}

fn sanitize_item(obj: &Map<String, Value>, idx: usize, warnings: &mut Vec<String>) -> CvItem {
    let mut id = read_text(obj, "id", 80, "item.id", warnings);
    if id.trim().is_empty() {
        id = format!("item-{}", idx + 1);
    }

    let title = read_text(obj, "title", 200, "item.title", warnings);
    let subtitle = read_text(obj, "subtitle", 200, "item.subtitle", warnings);
    let location = read_text(obj, "location", 150, "item.location", warnings);
    let date = read_text(obj, "date", 120, "item.date", warnings);
    let raw_url = read_text(obj, "url", 1_000, "item.url", warnings);
    let url = sanitize_url(&raw_url, warnings);
    let description = read_text(obj, "description", 4_000, "item.description", warnings);

    let bullets = match obj.get("bullets") {
        Some(Value::Array(arr)) => {
            if arr.len() > MAX_BULLETS_PER_ITEM {
                warnings.push(format!(
                    "Truncated item bullets from {} to maximum of {MAX_BULLETS_PER_ITEM}.",
                    arr.len()
                ));
            }
            arr.iter()
                .take(MAX_BULLETS_PER_ITEM)
                .filter_map(Value::as_str)
                .map(|b| {
                    let clean = strip_control_chars(b);
                    clamp_string(clean, 1_000, "item.bullet", warnings)
                })
                .collect()
        }
        _ => Vec::new(),
    };

    CvItem {
        id,
        title,
        subtitle,
        location,
        date,
        url,
        description,
        bullets,
    }
}

fn sanitize_design(obj: &Map<String, Value>, warnings: &mut Vec<String>) -> CvDesign {
    let defaults = CvDesign::default();

    let template_id = match obj.get("templateId").and_then(Value::as_str) {
        Some(raw) => {
            let norm = raw.trim().to_ascii_lowercase();
            if TEMPLATE_IDS.contains(&norm.as_str()) {
                norm
            } else {
                warnings.push(format!(
                    "Unknown templateId '{}'; fell back to 'stockholm'.",
                    truncate_chars(&strip_control_chars(raw), 40)
                ));
                "stockholm".to_string()
            }
        }
        None => defaults.template_id,
    };

    let heading_font = sanitize_font_name(
        obj.get("headingFont").and_then(Value::as_str),
        &defaults.heading_font,
    );
    let body_font = sanitize_font_name(
        obj.get("bodyFont").and_then(Value::as_str),
        &defaults.body_font,
    );

    let font_size_pt = clamp_number(
        obj.get("fontSizePt"),
        8.5,
        15.0,
        defaults.font_size_pt,
        "design.fontSizePt",
        warnings,
    );
    let heading_scale = clamp_number(
        obj.get("headingScale"),
        1.0,
        1.6,
        defaults.heading_scale,
        "design.headingScale",
        warnings,
    );
    let margin_mm = clamp_number(
        obj.get("marginMm"),
        8.0,
        32.0,
        defaults.margin_mm,
        "design.marginMm",
        warnings,
    );
    let section_gap_pt = clamp_number(
        obj.get("sectionGapPt"),
        4.0,
        28.0,
        defaults.section_gap_pt,
        "design.sectionGapPt",
        warnings,
    );
    let item_gap_pt = clamp_number(
        obj.get("itemGapPt"),
        2.0,
        20.0,
        defaults.item_gap_pt,
        "design.itemGapPt",
        warnings,
    );

    let accent_color = sanitize_hex_color(
        obj.get("accentColor").and_then(Value::as_str),
        &defaults.accent_color,
        "design.accentColor",
        warnings,
    );
    let text_color = sanitize_hex_color(
        obj.get("textColor").and_then(Value::as_str),
        &defaults.text_color,
        "design.textColor",
        warnings,
    );
    let muted_color = sanitize_hex_color(
        obj.get("mutedColor").and_then(Value::as_str),
        &defaults.muted_color,
        "design.mutedColor",
        warnings,
    );
    let sidebar_color = sanitize_hex_color(
        obj.get("sidebarColor").and_then(Value::as_str),
        &defaults.sidebar_color,
        "design.sidebarColor",
        warnings,
    );

    let columns = match obj.get("columns").and_then(Value::as_str) {
        None => defaults.columns,
        Some(raw) => match raw.trim().to_ascii_lowercase().as_str() {
            "auto" => ColumnMode::Auto,
            "single" => ColumnMode::Single,
            "two-left" => ColumnMode::TwoLeft,
            "two-right" => ColumnMode::TwoRight,
            other => {
                warnings.push(format!(
                    "Invalid design.columns '{}'; defaulted to 'auto'.",
                    truncate_chars(&strip_control_chars(other), 32)
                ));
                ColumnMode::Auto
            }
        },
    };

    let paper = match obj.get("paper").and_then(Value::as_str) {
        None => defaults.paper,
        Some(raw) => match raw.trim().to_ascii_lowercase().as_str() {
            "a4" => PaperSize::A4,
            "us-letter" => PaperSize::UsLetter,
            other => {
                warnings.push(format!(
                    "Invalid design.paper '{}'; defaulted to 'a4'.",
                    truncate_chars(&strip_control_chars(other), 32)
                ));
                PaperSize::A4
            }
        },
    };

    let header_style = match obj.get("headerStyle").and_then(Value::as_str) {
        None => defaults.header_style,
        Some(raw) => match raw.trim().to_ascii_lowercase().as_str() {
            "auto" => HeaderStyle::Auto,
            "left" => HeaderStyle::Left,
            "centered" => HeaderStyle::Centered,
            "split" => HeaderStyle::Split,
            "banner" => HeaderStyle::Banner,
            "minimal" => HeaderStyle::Minimal,
            other => {
                warnings.push(format!(
                    "Invalid design.headerStyle '{}'; defaulted to 'auto'.",
                    truncate_chars(&strip_control_chars(other), 32)
                ));
                HeaderStyle::Auto
            }
        },
    };

    CvDesign {
        template_id,
        heading_font,
        body_font,
        font_size_pt,
        heading_scale,
        accent_color,
        text_color,
        muted_color,
        sidebar_color,
        columns,
        paper,
        margin_mm,
        section_gap_pt,
        item_gap_pt,
        header_style,
    }
}

fn read_text(
    obj: &Map<String, Value>,
    key: &str,
    max_chars: usize,
    field_label: &str,
    warnings: &mut Vec<String>,
) -> String {
    let raw = match obj.get(key) {
        Some(Value::String(s)) => s.as_str(),
        _ => return String::new(),
    };
    let clean = strip_control_chars(raw);
    clamp_string(clean, max_chars, field_label, warnings)
}

pub fn strip_control_chars(input: &str) -> String {
    let normalized = input.replace("\r\n", "\n").replace('\r', "\n");
    normalized
        .chars()
        .filter(|&c| {
            if c == '\n' || c == '\t' {
                return true;
            }
            if c.is_control() {
                return false;
            }
            // Strip Unicode bidirectional override controls to prevent display spoofing.
            !matches!(c, '\u{202A}'..='\u{202E}' | '\u{2066}'..='\u{2069}')
        })
        .collect()
}

fn clamp_string(
    input: String,
    max_chars: usize,
    field_label: &str,
    warnings: &mut Vec<String>,
) -> String {
    if input.chars().count() > max_chars {
        warnings.push(format!(
            "Truncated {field_label} to maximum of {max_chars} characters."
        ));
        truncate_chars(&input, max_chars)
    } else {
        input
    }
}

fn truncate_chars(s: &str, max_chars: usize) -> String {
    s.chars().take(max_chars).collect()
}

fn sanitize_font_name(raw: Option<&str>, fallback: &str) -> String {
    match raw {
        Some(s) => {
            let cleaned: String = strip_control_chars(s)
                .chars()
                .filter(|&c| c != '\n' && c != '\t' && c != '"' && c != '\\')
                .take(120)
                .collect();
            let trimmed = cleaned.trim();
            if trimmed.is_empty() {
                fallback.to_string()
            } else {
                trimmed.to_string()
            }
        }
        None => fallback.to_string(),
    }
}

pub fn sanitize_url(raw: &str, warnings: &mut Vec<String>) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let lower = trimmed.to_ascii_lowercase();
    let allowed = lower.starts_with("https://")
        || lower.starts_with("http://")
        || lower.starts_with("mailto:")
        || lower.starts_with("tel:");
    if !allowed {
        warnings.push(format!(
            "Removed disallowed URL '{}' (only https://, http://, mailto:, and tel: are allowed).",
            truncate_chars(trimmed, 48)
        ));
        return String::new();
    }
    if trimmed.chars().any(|c| c.is_whitespace() || c.is_control()) {
        warnings.push("Removed URL containing whitespace or control characters.".to_string());
        return String::new();
    }
    trimmed.to_string()
}

pub fn sanitize_hex_color(
    raw: Option<&str>,
    fallback: &str,
    field_label: &str,
    warnings: &mut Vec<String>,
) -> String {
    let Some(s) = raw else {
        return fallback.to_string();
    };
    let trimmed = s.trim();
    let bytes = trimmed.as_bytes();
    if bytes.len() == 7 && bytes[0] == b'#' && bytes[1..].iter().all(|b| b.is_ascii_hexdigit()) {
        trimmed.to_ascii_uppercase()
    } else {
        warnings.push(format!(
            "Invalid hex color '{}' for {field_label}; defaulted to {fallback}.",
            truncate_chars(&strip_control_chars(trimmed), 24)
        ));
        fallback.to_string()
    }
}

fn clamp_number(
    val: Option<&Value>,
    min: f64,
    max: f64,
    default: f64,
    field_label: &str,
    warnings: &mut Vec<String>,
) -> f64 {
    let Some(v) = val else {
        return default;
    };
    if v.is_null() {
        return default;
    }
    let Some(n) = v.as_f64() else {
        warnings.push(format!(
            "Invalid numeric value for {field_label}; defaulted to {default}."
        ));
        return default;
    };
    if !n.is_finite() {
        warnings.push(format!(
            "Non-finite number for {field_label}; defaulted to {default}."
        ));
        return default;
    }
    if n < min || n > max {
        let clamped = n.clamp(min, max);
        warnings.push(format!(
            "Clamped {field_label} from {n} to {clamped} (allowed {min}..={max})."
        ));
        clamped
    } else {
        n
    }
}

/// Parse `#RRGGBB` into `(r, g, b)` bytes.
pub fn parse_hex_rgb(hex: &str) -> (u8, u8, u8) {
    let bytes = hex.as_bytes();
    if bytes.len() == 7 && bytes[0] == b'#' {
        if let (Ok(r), Ok(g), Ok(b)) = (
            u8::from_str_radix(&hex[1..3], 16),
            u8::from_str_radix(&hex[3..5], 16),
            u8::from_str_radix(&hex[5..7], 16),
        ) {
            return (r, g, b);
        }
    }
    (0x1B, 0x49, 0x65)
}

/// Relative WCAG luminance in `0.0..=1.0`.
pub fn relative_luminance(hex: &str) -> f64 {
    let (r, g, b) = parse_hex_rgb(hex);
    let to_linear = |c: u8| {
        let s = f64::from(c) / 255.0;
        if s <= 0.03928 {
            s / 12.92
        } else {
            ((s + 0.055) / 1.055).powf(2.4)
        }
    };
    0.2126 * to_linear(r) + 0.7152 * to_linear(g) + 0.0722 * to_linear(b)
}

/// Blend `fg` toward `bg` by `fg_weight` (0.0..=1.0) and return `#RRGGBB`.
pub fn blend_hex(fg: &str, bg: &str, fg_weight: f64) -> String {
    let w = fg_weight.clamp(0.0, 1.0);
    let (r1, g1, b1) = parse_hex_rgb(fg);
    let (r2, g2, b2) = parse_hex_rgb(bg);
    let mix = |a: u8, b: u8| -> u8 {
        ((f64::from(a) * w + f64::from(b) * (1.0 - w)).round()).clamp(0.0, 255.0) as u8
    };
    format!("#{:02X}{:02X}{:02X}", mix(r1, r2), mix(g1, g2), mix(b1, b2))
}
