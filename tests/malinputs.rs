use duckcv::DuckCvEngine;
use duckcv::schema::TEMPLATE_IDS;
use serde_json::json;
use std::path::PathBuf;

fn load_inter() -> Vec<u8> {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("assets/fonts/inter/upright.ttf");
    std::fs::read(&path).expect("read Inter font")
}

fn engine_with_inter() -> DuckCvEngine {
    let mut engine = DuckCvEngine::new();
    engine
        .register_font_native("inter/upright", &load_inter())
        .expect("register Inter");
    engine
}

#[test]
fn typst_code_injection_strings_are_100_percent_inert() {
    let engine = engine_with_inter();
    let hostile = json!({
        "version": 1,
        "content": {
            "contact": {
                "fullName": "#panic(\"pwned\") #import \"@preview/evil:0.1.0\": *",
                "headline": "$1 + 1$ = Fake Heading *bold* _italic_ `code`",
                "email": "user@example.com",
                "phone": "#include \"/etc/passwd\"",
                "location": "#{ while true {} }",
                "photoEnabled": false,
                "photoDataUrl": ""
            },
            "sections": [
                {
                    "id": "s1",
                    "kind": "profile",
                    "title": "#eval(\"1+1\") // $alpha$",
                    "visible": true,
                    "text": "#panic(\"never\")\n#read(\"/etc/hosts\")\n= Injected Heading\n<label> @ref",
                    "items": []
                },
                {
                    "id": "s2",
                    "kind": "experience",
                    "title": "Experience",
                    "visible": true,
                    "text": "",
                    "items": [
                        {
                            "id": "i1",
                            "title": "#sys.inputs",
                            "subtitle": "#image(\"/etc/shadow\")",
                            "location": "\\u{0000}#set page(fill: red)",
                            "date": "2025",
                            "url": "javascript:alert(1)",
                            "description": "#locate(loc => panic())",
                            "bullets": [
                                "#panic(\"bullet\")",
                                "$sum_(i=0)^n i$"
                            ]
                        }
                    ]
                }
            ]
        },
        "design": {
            "templateId": "stockholm",
            "headingFont": "Inter\"); #panic(\"font\")",
            "bodyFont": "Inter\\n#panic()"
        }
    });

    for tpl in TEMPLATE_IDS {
        let mut d = hostile.clone();
        d["design"]["templateId"] = json!(tpl);
        let preview = engine
            .render_preview_native(&d.to_string())
            .unwrap_or_else(|e| panic!("Hostile payload failed on template '{tpl}': {e}"));
        assert!(preview.page_count >= 1);
        let pdf = engine
            .export_pdf_native(&d.to_string())
            .unwrap_or_else(|e| panic!("Hostile PDF failed on template '{tpl}': {e}"));
        assert!(pdf.starts_with(b"%PDF-1.7"));
    }
}

#[test]
fn unsafe_urls_and_photo_urls_are_stripped() {
    let engine = DuckCvEngine::new();
    let payload = json!({
        "version": 1,
        "content": {
            "contact": {
                "fullName": "Test Person",
                "photoEnabled": true,
                "photoDataUrl": "data:image/svg+xml;base64,PHN2Zy8+"
            },
            "sections": [
                {
                    "id": "links",
                    "kind": "links",
                    "title": "Links",
                    "visible": true,
                    "text": "",
                    "items": [
                        { "id": "1", "title": "JS", "url": "javascript:alert(1)" },
                        { "id": "2", "title": "Data", "url": "data:text/html,<h1>x</h1>" },
                        { "id": "3", "title": "File", "url": "file:///etc/passwd" },
                        { "id": "4", "title": "VBS", "url": "vbscript:msgbox(1)" },
                        { "id": "5", "title": "HTTPS", "url": "https://example.org/ok" },
                        { "id": "6", "title": "HTTP", "url": "http://example.org/ok" },
                        { "id": "7", "title": "Mail", "url": "mailto:test@example.org" },
                        { "id": "8", "title": "Tel", "url": "tel:+46701234567" }
                    ]
                }
            ]
        }
    });

    let sanitized = engine
        .sanitize_document_native(&payload.to_string())
        .expect("sanitize");
    assert!(!sanitized.document.content.contact.photo_enabled);
    assert!(sanitized.document.content.contact.photo_data_url.is_empty());

    let items = &sanitized.document.content.sections[0].items;
    assert_eq!(items[0].url, "");
    assert_eq!(items[1].url, "");
    assert_eq!(items[2].url, "");
    assert_eq!(items[3].url, "");
    assert_eq!(items[4].url, "https://example.org/ok");
    assert_eq!(items[5].url, "http://example.org/ok");
    assert_eq!(items[6].url, "mailto:test@example.org");
    assert_eq!(items[7].url, "tel:+46701234567");
    assert!(sanitized.warnings.len() >= 5);
}

#[test]
fn rejects_malformed_json_oversized_payloads_and_bad_versions() {
    let engine = DuckCvEngine::new();
    assert!(engine.sanitize_document_native("{broken json").is_err());
    assert!(engine.sanitize_document_native("[]").is_err());
    assert!(engine.sanitize_document_native("\"string\"").is_err());
    assert!(engine.sanitize_document_native("null").is_err());
    assert!(
        engine
            .sanitize_document_native(r#"{"version": 99}"#)
            .is_err()
    );
    assert!(
        engine
            .sanitize_document_native(r#"{"version": "1"}"#)
            .is_err()
    );

    let giant = " ".repeat(8 * 1024 * 1024 + 16);
    assert!(engine.sanitize_document_native(&giant).is_err());
}

#[test]
fn clamps_design_numbers_colors_enums_controls_and_arrays() {
    let engine = DuckCvEngine::new();
    let sections: Vec<_> = (0..65)
        .map(|i| {
            json!({
                "id": format!("s-{i}"),
                "kind": "custom",
                "title": format!("Sec {i}"),
                "visible": true,
                "text": "ok",
                "items": []
            })
        })
        .collect();

    let payload = json!({
        "__proto__": { "polluted": true },
        "constructor": { "bad": true },
        "content": {
            "contact": {
                "fullName": "A\u{0000}B\u{0007}C\u{202E}D\nLine2\tTab"
            },
            "sections": sections
        },
        "design": {
            "templateId": "nonexistent-template",
            "fontSizePt": 2.0,
            "headingScale": 9.9,
            "marginMm": 99.0,
            "sectionGapPt": -5.0,
            "itemGapPt": 500.0,
            "accentColor": "not-a-color",
            "textColor": "#12345",
            "mutedColor": "#GGGGGG",
            "sidebarColor": "#abcdef",
            "paper": "a3",
            "columns": "four",
            "headerStyle": "rainbow"
        }
    });

    let out = engine
        .sanitize_document_native(&payload.to_string())
        .expect("sanitize clamps safely");
    let d = &out.document.design;
    assert_eq!(out.document.version, 1);
    assert_eq!(out.document.content.contact.full_name, "ABCD\nLine2\tTab");
    assert_eq!(out.document.content.sections.len(), 50);
    assert_eq!(d.template_id, "stockholm");
    assert_eq!(d.font_size_pt, 8.5);
    assert_eq!(d.heading_scale, 1.6);
    assert_eq!(d.margin_mm, 32.0);
    assert_eq!(d.section_gap_pt, 4.0);
    assert_eq!(d.item_gap_pt, 20.0);
    assert_eq!(d.accent_color, "#1B4965");
    assert_eq!(d.text_color, "#16181D");
    assert_eq!(d.muted_color, "#525866");
    assert_eq!(d.sidebar_color, "#ABCDEF");
    assert!(!out.warnings.is_empty());

    let serialized = serde_json::to_string(&out.document).expect("serialize");
    assert!(!serialized.contains("__proto__"));
    assert!(!serialized.contains("polluted"));
}

#[test]
fn rejects_corrupt_fonts_and_corrupt_photos_and_missing_fonts() {
    let mut engine = DuckCvEngine::new();
    assert!(engine.render_preview_native("{}").is_err());
    assert!(engine.register_font_native("empty", b"").is_err());
    assert!(engine.register_font_native("", b"000000000000").is_err());
    assert!(
        engine
            .register_font_native("text", b"<html>not a font file at all</html>")
            .is_err()
    );
    assert!(
        engine
            .register_font_native("trunc", b"\x00\x01\x00\x00\x00\x01\x00\x10\x00\x00\x00\x00")
            .is_err()
    );
    let oversized_font = vec![0u8; 15 * 1024 * 1024 + 1];
    assert!(
        engine
            .register_font_native("huge", &oversized_font)
            .is_err()
    );

    assert!(engine.process_photo_native(b"").is_err());
    assert!(engine.process_photo_native(b"not an image").is_err());
    assert!(
        engine
            .process_photo_native(b"<svg xmlns='http://www.w3.org/2000/svg'></svg>")
            .is_err()
    );
    let oversized_photo = vec![0u8; 10 * 1024 * 1024 + 1];
    assert!(engine.process_photo_native(&oversized_photo).is_err());
}
