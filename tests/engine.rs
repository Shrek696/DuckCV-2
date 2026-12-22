use duckcv::DuckCvEngine;
use duckcv::schema::TEMPLATE_IDS;
use image::{ImageFormat, Rgb, RgbImage};
use serde_json::{Value, json};
use std::collections::HashSet;
use std::io::Cursor;
use std::path::PathBuf;

fn load_asset(rel: &str) -> Vec<u8> {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join(rel);
    std::fs::read(&path).unwrap_or_else(|e| panic!("Failed to read {}: {e}", path.display()))
}

fn engine_with_fonts() -> DuckCvEngine {
    let mut engine = DuckCvEngine::new();
    engine
        .register_font_native(
            "inter/upright",
            &load_asset("assets/fonts/inter/upright.ttf"),
        )
        .expect("register Inter upright");
    engine
        .register_font_native("inter/italic", &load_asset("assets/fonts/inter/italic.ttf"))
        .expect("register Inter italic");
    engine
        .register_font_native(
            "source-serif-4/upright",
            &load_asset("assets/fonts/source-serif-4/upright.ttf"),
        )
        .expect("register Source Serif 4");
    engine
        .register_font_native(
            "jetbrains-mono/upright",
            &load_asset("assets/fonts/jetbrains-mono/upright.ttf"),
        )
        .expect("register JetBrains Mono");
    engine
}

fn sample_doc(template_id: &str) -> Value {
    json!({
        "version": 1,
        "content": {
            "contact": {
                "fullName": "Astrid Lindström",
                "headline": "Senior Product Engineer — Malmö & Göteborg",
                "email": "astrid.lindstrom@example.se",
                "phone": "+46 70 123 45 67",
                "location": "Stockholm, Sweden",
                "photoEnabled": false,
                "photoDataUrl": ""
            },
            "sections": [
                {
                    "id": "sec-contact",
                    "kind": "contact",
                    "title": "Contact",
                    "visible": true,
                    "text": "",
                    "items": []
                },
                {
                    "id": "sec-profile",
                    "kind": "profile",
                    "title": "Profile",
                    "visible": true,
                    "text": "Invented persona building accessible software in Stockholm. Supports å ä ö é Å Ä Ö É ł ś č ž.",
                    "items": []
                },
                {
                    "id": "sec-exp",
                    "kind": "experience",
                    "title": "Experience",
                    "visible": true,
                    "text": "",
                    "items": [
                        {
                            "id": "exp-1",
                            "title": "Lead Systems Engineer",
                            "subtitle": "Nordlys Systems AB",
                            "location": "Stockholm",
                            "date": "2023 – Present",
                            "url": "https://example.se/nordlys",
                            "description": "Designed offline-first browser tools using Rust and WebAssembly.",
                            "bullets": [
                                "Reduced bundle latency by 45% across desktop and mobile browsers.",
                                "Mentored 6 engineers on accessible interfaces and automated verification."
                            ]
                        },
                        {
                            "id": "exp-2",
                            "title": "Software Engineer",
                            "subtitle": "Fjord Data Labs",
                            "location": "Göteborg",
                            "date": "2020 – 2023",
                            "url": "",
                            "description": "Built high-throughput telemetry pipelines and visualization tooling.",
                            "bullets": [
                                "Delivered zero-downtime migrations for 120,000 daily users."
                            ]
                        }
                    ]
                },
                {
                    "id": "sec-edu",
                    "kind": "education",
                    "title": "Education",
                    "visible": true,
                    "text": "",
                    "items": [
                        {
                            "id": "edu-1",
                            "title": "M.Sc. Computer Science",
                            "subtitle": "Nordic Technical University",
                            "location": "Uppsala",
                            "date": "2015 – 2020",
                            "url": "",
                            "description": "Focus on compilers, typography systems, and human-computer interaction.",
                            "bullets": []
                        }
                    ]
                },
                {
                    "id": "sec-skills",
                    "kind": "skills",
                    "title": "Skills",
                    "visible": true,
                    "text": "",
                    "items": [
                        { "id": "sk-1", "title": "Rust & WebAssembly", "subtitle": "Systems & Browser", "location": "", "date": "", "url": "", "description": "", "bullets": [] },
                        { "id": "sk-2", "title": "TypeScript & HTML/CSS", "subtitle": "Accessible UI", "location": "", "date": "", "url": "", "description": "", "bullets": [] },
                        { "id": "sk-3", "title": "Typography & Layout", "subtitle": "Typst, PDF/UA", "location": "", "date": "", "url": "", "description": "", "bullets": [] }
                    ]
                },
                {
                    "id": "sec-lang",
                    "kind": "languages",
                    "title": "Languages",
                    "visible": true,
                    "text": "",
                    "items": [
                        { "id": "la-1", "title": "Swedish", "subtitle": "Native", "location": "", "date": "", "url": "", "description": "", "bullets": [] },
                        { "id": "la-2", "title": "English", "subtitle": "Fluent", "location": "", "date": "", "url": "", "description": "", "bullets": [] }
                    ]
                },
                {
                    "id": "sec-proj",
                    "kind": "projects",
                    "title": "Projects",
                    "visible": true,
                    "text": "",
                    "items": [
                        {
                            "id": "pr-1",
                            "title": "Open Grid Engine",
                            "subtitle": "Open-source layout toolkit",
                            "location": "",
                            "date": "2024",
                            "url": "https://example.org/open-grid",
                            "description": "Deterministic document renderer compiled to WebAssembly.",
                            "bullets": []
                        }
                    ]
                },
                {
                    "id": "sec-links",
                    "kind": "links",
                    "title": "Links",
                    "visible": true,
                    "text": "",
                    "items": [
                        { "id": "li-1", "title": "Portfolio", "subtitle": "", "location": "", "date": "", "url": "https://astrid.example.se", "description": "", "bullets": [] },
                        { "id": "li-2", "title": "Email", "subtitle": "", "location": "", "date": "", "url": "mailto:astrid.lindstrom@example.se", "description": "", "bullets": [] }
                    ]
                },
                {
                    "id": "sec-custom-1",
                    "kind": "custom",
                    "title": "Publications",
                    "visible": true,
                    "text": "",
                    "items": [
                        {
                            "id": "cu-1",
                            "title": "Deterministic Browser Typesetting",
                            "subtitle": "Nordic Computing Journal",
                            "location": "",
                            "date": "2025",
                            "url": "https://example.org/paper",
                            "description": "Peer-reviewed study of local WASM typesetting.",
                            "bullets": []
                        }
                    ]
                },
                {
                    "id": "sec-custom-2",
                    "kind": "custom",
                    "title": "Volunteering",
                    "visible": true,
                    "text": "Weekly coding mentor at Stockholm Youth Tech Club.",
                    "items": []
                }
            ]
        },
        "design": {
            "templateId": template_id,
            "headingFont": "Inter",
            "bodyFont": "Inter",
            "fontSizePt": 10.0,
            "headingScale": 1.2,
            "accentColor": "#1B4965",
            "textColor": "#16181D",
            "mutedColor": "#525866",
            "sidebarColor": "#EEF2F6",
            "columns": "auto",
            "paper": "a4",
            "marginMm": 16.0,
            "sectionGapPt": 12.0,
            "itemGapPt": 7.0,
            "headerStyle": "auto"
        }
    })
}

fn three_page_doc(template_id: &str) -> Value {
    let mut doc = sample_doc(template_id);
    let mut items = Vec::new();
    for idx in 1..=26 {
        items.push(json!({
            "id": format!("exp-long-{idx}"),
            "title": format!("Principal Engineer Role #{idx}"),
            "subtitle": format!("Invented Nordic Company {idx} AB"),
            "location": "Stockholm, Sweden",
            "date": format!("20{} – 20{}", 10 + (idx % 12), 11 + (idx % 12)),
            "url": "",
            "description": format!("Led architecture and implementation of resilient local-first systems across milestone {idx} with measurable reliability improvements."),
            "bullets": [
                format!("Built deterministic rendering module #{idx} with zero network dependencies and strict validation."),
                format!("Maintained WCAG AA accessibility and multi-language Unicode support including å ä ö é for release #{idx}."),
                format!("Coordinated cross-functional engineering reviews and performance benchmarks for iteration #{idx}.")
            ]
        }));
    }
    doc["content"]["sections"][2]["items"] = Value::Array(items);
    doc
}

fn make_sample_png(width: u32, height: u32) -> Vec<u8> {
    let mut img = RgbImage::new(width, height);
    for (x, y, pixel) in img.enumerate_pixels_mut() {
        *pixel = Rgb([(x % 255) as u8, (y % 255) as u8, 120]);
    }
    let mut out = Vec::new();
    img.write_to(&mut Cursor::new(&mut out), ImageFormat::Png)
        .expect("encode png");
    out
}

fn encode_base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((triple >> 18) & 0x3F) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3F) as usize] as char);
        out.push(if chunk.len() > 1 {
            TABLE[((triple >> 6) & 0x3F) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[(triple & 0x3F) as usize] as char
        } else {
            '='
        });
    }
    out
}

#[test]
fn register_replace_and_list_fonts() {
    let mut engine = engine_with_fonts();
    let families = engine.list_fonts_native();
    assert!(families.contains(&"Inter".to_string()));
    assert!(families.contains(&"Source Serif 4".to_string()));
    assert!(families.contains(&"JetBrains Mono".to_string()));

    let replaced = engine
        .register_font_native(
            "inter/upright",
            &load_asset("assets/fonts/inter/upright.ttf"),
        )
        .expect("replace slot");
    assert_eq!(replaced.slot_id, "inter/upright");
    assert!(replaced.faces >= 1);

    assert!(engine.remove_font_native("jetbrains-mono/upright"));
    assert!(
        !engine
            .list_fonts_native()
            .contains(&"JetBrains Mono".to_string())
    );
}

#[test]
fn all_12_templates_render_distinct_svgs_and_valid_tagged_pdfs() {
    let engine = engine_with_fonts();
    let mut seen_svgs = HashSet::new();

    for tpl in TEMPLATE_IDS {
        let raw = sample_doc(tpl).to_string();
        let preview = engine
            .render_preview_native(&raw)
            .unwrap_or_else(|e| panic!("Template '{tpl}' preview failed: {e}"));
        assert!(preview.page_count >= 1, "Template '{tpl}' produced 0 pages");
        assert_eq!(preview.svgs.len(), preview.page_count);
        assert!(preview.svgs[0].contains("<svg"));
        assert!(
            !preview.svgs[0].contains("DuckCV"),
            "Template '{tpl}' leaked DuckCV branding into CV SVG"
        );
        assert!(
            seen_svgs.insert(preview.svgs[0].clone()),
            "Template '{tpl}' produced an identical SVG to another template"
        );

        let pdf = engine
            .export_pdf_native(&raw)
            .unwrap_or_else(|e| panic!("Template '{tpl}' PDF export failed: {e}"));
        assert!(
            pdf.starts_with(b"%PDF-1.7"),
            "Template '{tpl}' PDF missing %PDF-1.7 header"
        );
        let pdf_lossy = String::from_utf8_lossy(&pdf);
        assert!(
            pdf_lossy.contains("/StructTreeRoot"),
            "Template '{tpl}' PDF missing /StructTreeRoot tagged reading order"
        );
        assert!(
            pdf_lossy.contains("/FontFile"),
            "Template '{tpl}' PDF missing embedded font stream"
        );
        assert!(
            !pdf_lossy.contains("DuckCV"),
            "Template '{tpl}' leaked DuckCV watermark/metadata into PDF"
        );
    }
}

#[test]
fn all_12_templates_flow_across_three_plus_pages() {
    let engine = engine_with_fonts();

    for tpl in TEMPLATE_IDS {
        let raw = three_page_doc(tpl).to_string();
        let preview = engine
            .render_preview_native(&raw)
            .unwrap_or_else(|e| panic!("3-page template '{tpl}' failed: {e}"));
        assert!(
            preview.page_count >= 3,
            "Template '{tpl}' did not flow to 3+ pages (got {} pages)",
            preview.page_count
        );
        let pdf = engine
            .export_pdf_native(&raw)
            .unwrap_or_else(|e| panic!("3-page template '{tpl}' PDF failed: {e}"));
        assert!(pdf.starts_with(b"%PDF-1.7"));
    }
}

#[test]
fn paper_sizes_a4_and_us_letter_produce_distinct_dimensions() {
    let engine = engine_with_fonts();
    let mut a4_doc = sample_doc("stockholm");
    a4_doc["design"]["paper"] = json!("a4");
    let a4 = engine
        .render_preview_native(&a4_doc.to_string())
        .expect("a4");

    let mut letter_doc = sample_doc("stockholm");
    letter_doc["design"]["paper"] = json!("us-letter");
    let letter = engine
        .render_preview_native(&letter_doc.to_string())
        .expect("us-letter");

    assert_ne!(a4.svgs[0], letter.svgs[0]);
    assert!(a4.svgs[0].contains("595."));
    assert!(letter.svgs[0].contains("612"));
}

#[test]
fn design_overrides_columns_and_headers_work_across_templates() {
    let engine = engine_with_fonts();
    let cols = ["single", "two-left", "two-right"];
    let headers = ["left", "centered", "split", "banner", "minimal"];

    for tpl in ["stockholm", "sidebar", "atelier", "gridline", "timeline"] {
        for col in cols {
            let mut doc = sample_doc(tpl);
            doc["design"]["columns"] = json!(col);
            let res = engine
                .render_preview_native(&doc.to_string())
                .unwrap_or_else(|e| panic!("{tpl} with columns={col} failed: {e}"));
            assert!(res.page_count >= 1);
        }
    }

    for hdr in headers {
        let mut doc = sample_doc("sidebar");
        doc["design"]["headerStyle"] = json!(hdr);
        doc["design"]["sidebarColor"] = json!("#112233");
        doc["design"]["accentColor"] = json!("#FDE20E");
        let res = engine
            .render_preview_native(&doc.to_string())
            .unwrap_or_else(|e| panic!("sidebar with headerStyle={hdr} failed: {e}"));
        assert!(res.page_count >= 1);
    }
}

#[test]
fn photo_processing_strips_exif_and_downscales_and_renders() {
    let engine = engine_with_fonts();

    // Create a 1200x900 JPEG and inject an EXIF APP1 segment containing GPS/secret text.
    let mut rgb = RgbImage::new(1200, 900);
    for (x, y, px) in rgb.enumerate_pixels_mut() {
        *px = Rgb([(x % 250) as u8, (y % 250) as u8, 80]);
    }
    let mut raw_jpg = Vec::new();
    rgb.write_to(&mut Cursor::new(&mut raw_jpg), ImageFormat::Jpeg)
        .expect("encode jpeg");

    let secret = b"Exif\0\0SECRET_GPS_59.3293N_18.0686E_CAMERA_SERIAL_9999";
    let mut exif_jpg = Vec::with_capacity(raw_jpg.len() + secret.len() + 4);
    exif_jpg.extend_from_slice(&raw_jpg[..2]); // SOI 0xFF 0xD8
    exif_jpg.push(0xFF);
    exif_jpg.push(0xE1); // APP1
    let seg_len = (secret.len() + 2) as u16;
    exif_jpg.extend_from_slice(&seg_len.to_be_bytes());
    exif_jpg.extend_from_slice(secret);
    exif_jpg.extend_from_slice(&raw_jpg[2..]);

    let clean_png = engine
        .process_photo_native(&exif_jpg)
        .expect("process exif jpeg");
    assert!(clean_png.starts_with(b"\x89PNG\r\n\x1a\n"));
    let clean_lossy = String::from_utf8_lossy(&clean_png);
    assert!(!clean_lossy.contains("SECRET_GPS"));
    assert!(!clean_lossy.contains("CAMERA_SERIAL"));

    let decoded = image::load_from_memory(&clean_png).expect("decode cleaned png");
    assert!(decoded.width() <= 720 && decoded.height() <= 720);
    assert_eq!(decoded.width(), 720);
    assert_eq!(decoded.height(), 540);

    // Render with photoEnabled = true vs false
    let data_url = format!(
        "data:image/png;base64,{}",
        encode_base64(&make_sample_png(64, 64))
    );
    let mut doc_on = sample_doc("sidebar");
    doc_on["content"]["contact"]["photoEnabled"] = json!(true);
    doc_on["content"]["contact"]["photoDataUrl"] = json!(data_url);
    let with_photo = engine
        .render_preview_native(&doc_on.to_string())
        .expect("render with photo");
    assert!(with_photo.svgs[0].contains("<image"));

    let mut doc_off = doc_on.clone();
    doc_off["content"]["contact"]["photoEnabled"] = json!(false);
    let without_photo = engine
        .render_preview_native(&doc_off.to_string())
        .expect("render without photo");
    assert!(!without_photo.svgs[0].contains("<image"));
}

#[test]
fn empty_and_hidden_sections_and_contact_visibility_and_long_words() {
    let engine = engine_with_fonts();
    let mut doc = sample_doc("stockholm");
    doc["content"]["contact"]["fullName"] =
        json!("AstridSupercalifragilisticexpialidociousVeryLongUnbrokenSurnameNordstrom");
    doc["content"]["sections"][0]["visible"] = json!(false); // hide contact section
    doc["content"]["sections"][3]["visible"] = json!(false); // hide education
    doc["content"]["sections"][4]["items"] = json!([]); // empty skills
    doc["content"]["sections"][7]["items"][0]["url"] = json!(
        "https://example.se/extremely/long/unbroken/portfolio/path/with/many/segments/abcdefghijklmnopqrstuvwxyz0123456789"
    );

    let preview = engine
        .render_preview_native(&doc.to_string())
        .expect("render edge content");
    assert!(preview.page_count >= 1);
    let pdf = engine
        .export_pdf_native(&doc.to_string())
        .expect("pdf edge content");
    assert!(pdf.starts_with(b"%PDF-1.7"));
}

#[test]
fn chosen_family_name_replaces_the_name_inside_the_file() {
    let mut engine = DuckCvEngine::new();
    let bytes = load_asset("assets/fonts/dm-sans/upright.ttf");
    let info = engine
        .register_font_as_native("dm-sans/0", "DM Sans", &bytes)
        .expect("register DM Sans");
    assert_eq!(info.families, vec!["DM Sans".to_string()]);

    let mut doc = sample_doc("sidebar");
    doc["design"]["headingFont"] = json!("DM Sans");
    doc["design"]["bodyFont"] = json!("DM Sans");
    let out = engine
        .render_preview_native(&doc.to_string())
        .expect("render with DM Sans");
    assert!(
        !out.warnings
            .iter()
            .any(|w| w.contains("unknown font family")),
        "{:?}",
        out.warnings
    );
}

#[test]
fn photo_rotation_from_exif_is_applied() {
    // A 40x20 JPEG with EXIF orientation 6 (rotate 90 degrees) must come out as 20x40.
    let mut jpg = Vec::new();
    RgbImage::from_pixel(40, 20, Rgb([200, 40, 40]))
        .write_to(&mut Cursor::new(&mut jpg), ImageFormat::Jpeg)
        .expect("encode jpeg");
    let exif: &[u8] = b"Exif\0\0MM\0\x2a\0\0\0\x08\0\x01\x01\x12\0\x03\0\0\0\x01\0\x06\0\0\0\0\0\0";
    let mut rotated = jpg[..2].to_vec();
    rotated.extend_from_slice(&[0xFF, 0xE1]);
    rotated.extend_from_slice(&((exif.len() + 2) as u16).to_be_bytes());
    rotated.extend_from_slice(exif);
    rotated.extend_from_slice(&jpg[2..]);

    let png = DuckCvEngine::new()
        .process_photo_native(&rotated)
        .expect("process rotated jpeg");
    let image = image::load_from_memory(&png).expect("decode result");
    assert_eq!((image.width(), image.height()), (20, 40));
}

/// Every template, column mode and header style must show the photo exactly once.
#[test]
fn photo_is_shown_once_in_every_layout() {
    let engine = engine_with_fonts();
    let photo = format!(
        "data:image/png;base64,{}",
        encode_base64(&make_sample_png(24, 24))
    );
    for template in TEMPLATE_IDS {
        for columns in ["auto", "single", "two-left", "two-right"] {
            for header in ["auto", "left", "centered", "split", "banner", "minimal"] {
                let mut doc = json!({
                    "version": 1,
                    "content": { "contact": { "fullName": "Åsa Öberg", "photoEnabled": true, "photoDataUrl": photo }, "sections": [
                        { "id": "a", "kind": "contact", "title": "Contact", "visible": true },
                        { "id": "b", "kind": "profile", "title": "Profile", "visible": true, "text": "Short." }
                    ] },
                    "design": { "templateId": template, "columns": columns, "headerStyle": header }
                });
                doc["content"]["contact"]["email"] = json!("asa@example.com");
                let out = engine
                    .render_preview_native(&doc.to_string())
                    .expect("render");
                let photos: usize = out
                    .svgs
                    .iter()
                    .map(|svg| svg.matches("<image").count())
                    .sum();
                assert_eq!(photos, 1, "{template} / {columns} / {header}");
            }
        }
    }
}

/// No template may leave out something the user wrote.
#[test]
fn every_template_keeps_all_text() {
    let engine = engine_with_fonts();
    let render = |template: &str, columns: &str, level: &str| {
        let doc = json!({
            "version": 1,
            "content": { "contact": { "fullName": "Åsa Öberg" }, "sections": [
                { "id": "l", "kind": "languages", "title": "Languages", "visible": true, "items": [{ "title": "Swedish", "subtitle": level }] },
                { "id": "p", "kind": "projects", "title": "Projects", "visible": true, "items": [{ "url": format!("https://example.com/{level}") }] }
            ] },
            "design": { "templateId": template, "columns": columns }
        });
        engine
            .render_preview_native(&doc.to_string())
            .expect("render")
            .svgs
            .concat()
    };
    for template in TEMPLATE_IDS {
        for columns in ["auto", "single", "two-left", "two-right"] {
            // Drawn letters differ only if the changed word is really on the page.
            let glyphs = |svg: String| svg.matches("<use").count();
            assert!(
                glyphs(render(template, columns, "Conversational"))
                    >= glyphs(render(template, columns, "A")) + 26,
                "{template} / {columns} hides text"
            );
        }
    }
}
