pub mod fonts;
pub mod photo;
pub mod schema;
pub mod templates;
pub mod world;

use fonts::{FontRegistrationInfo, FontRegistry};
use schema::{CvDocument, SanitizedOutput, sanitize_document_str};
use serde::Serialize;
use typst::Library;
use typst::utils::LazyHash;
use typst_layout::PagedDocument;
use typst_pdf::PdfOptions;
use typst_svg::SvgOptions;
use wasm_bindgen::prelude::*;
use world::{DuckCvWorld, new_shared_library};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewOutput {
    pub page_count: usize,
    pub svgs: Vec<String>,
    pub warnings: Vec<String>,
}

#[wasm_bindgen]
pub struct DuckCvEngine {
    library: LazyHash<Library>,
    fonts: FontRegistry,
}

impl Default for DuckCvEngine {
    fn default() -> Self {
        Self::new()
    }
}

impl DuckCvEngine {
    pub fn register_font_native(
        &mut self,
        slot_id: &str,
        bytes: &[u8],
    ) -> Result<FontRegistrationInfo, String> {
        self.fonts.register(slot_id, None, bytes)
    }

    /// Registers a font under a chosen family name instead of the one inside the file.
    pub fn register_font_as_native(
        &mut self,
        slot_id: &str,
        family: &str,
        bytes: &[u8],
    ) -> Result<FontRegistrationInfo, String> {
        self.fonts.register(slot_id, Some(family), bytes)
    }

    pub fn remove_font_native(&mut self, slot_id: &str) -> bool {
        self.fonts.remove(slot_id)
    }

    pub fn list_fonts_native(&self) -> Vec<String> {
        self.fonts.list_families()
    }

    pub fn process_photo_native(&self, image_bytes: &[u8]) -> Result<Vec<u8>, String> {
        photo::process_photo_bytes(image_bytes)
    }

    pub fn sanitize_document_native(&self, raw_json: &str) -> Result<SanitizedOutput, String> {
        sanitize_document_str(raw_json)
    }

    pub fn render_preview_native(&self, doc_json: &str) -> Result<PreviewOutput, String> {
        let (paged, warnings) = self.compile_document(doc_json)?;
        let opts = SvgOptions::default();
        let svgs: Vec<String> = paged
            .pages()
            .iter()
            .map(|page| typst_svg::svg(page, &opts))
            .collect();
        Ok(PreviewOutput {
            page_count: paged.pages().len(),
            svgs,
            warnings,
        })
    }

    pub fn export_pdf_native(&self, doc_json: &str) -> Result<Vec<u8>, String> {
        let (paged, _warnings) = self.compile_document(doc_json)?;
        typst_pdf::pdf(&paged, &PdfOptions::default()).map_err(|errs| {
            errs.iter()
                .map(|d| d.message.as_str())
                .collect::<Vec<_>>()
                .join("; ")
        })
    }

    fn compile_document(&self, doc_json: &str) -> Result<(PagedDocument, Vec<String>), String> {
        if self.fonts.is_empty() {
            return Err(
                "No fonts are registered in DuckCvEngine. Register at least one font first."
                    .to_string(),
            );
        }

        let SanitizedOutput {
            document,
            mut warnings,
        } = sanitize_document_str(doc_json)?;

        let photo_png = prepare_photo(&document, &mut warnings);
        let has_photo = photo_png.is_some();

        let fallbacks = self.fonts.ordered_fallback_families();
        let data_json = templates::build_render_json(&document, has_photo, &fallbacks)?;
        let main_source = templates::template_source(&document.design.template_id);
        let common_source = templates::common_source();

        let world = DuckCvWorld::new(
            &self.library,
            &self.fonts,
            main_source,
            common_source,
            &data_json,
            photo_png,
        )?;

        let compiled = typst::compile::<PagedDocument>(&world);
        for w in compiled.warnings {
            warnings.push(w.message.to_string());
        }

        let paged = compiled.output.map_err(|errs| {
            errs.iter()
                .map(|d| d.message.as_str())
                .collect::<Vec<_>>()
                .join("; ")
        })?;

        Ok((paged, warnings))
    }
}

fn prepare_photo(document: &CvDocument, warnings: &mut Vec<String>) -> Option<Vec<u8>> {
    if !document.content.contact.photo_enabled {
        return None;
    }
    let raw_url = document.content.contact.photo_data_url.trim();
    if raw_url.is_empty() {
        return None;
    }
    match photo::decode_and_process_data_url(raw_url) {
        Ok(png_bytes) => Some(png_bytes),
        Err(err) => {
            warnings.push(format!("Skipped invalid photo: {err}"));
            None
        }
    }
}

#[wasm_bindgen]
impl DuckCvEngine {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            library: new_shared_library(),
            fonts: FontRegistry::new(),
        }
    }

    /// `family` may be empty: then the name inside the file is used.
    pub fn register_font(
        &mut self,
        slot_id: &str,
        family: &str,
        bytes: &[u8],
    ) -> Result<String, JsValue> {
        let info = self
            .register_font_as_native(slot_id, family, bytes)
            .map_err(|e| JsValue::from_str(&e))?;
        serde_json::to_string(&info).map_err(|e| JsValue::from_str(&e.to_string()))
    }

    pub fn remove_font(&mut self, slot_id: &str) -> bool {
        self.remove_font_native(slot_id)
    }

    pub fn list_fonts(&self) -> String {
        serde_json::to_string(&self.list_fonts_native()).unwrap_or_else(|_| "[]".to_string())
    }

    pub fn list_templates(&self) -> String {
        serde_json::to_string(templates::all_template_ids()).unwrap_or_else(|_| "[]".to_string())
    }

    pub fn process_photo(&self, image_bytes: &[u8]) -> Result<Vec<u8>, JsValue> {
        self.process_photo_native(image_bytes)
            .map_err(|e| JsValue::from_str(&e))
    }

    pub fn sanitize_document(&self, raw_json: &str) -> Result<String, JsValue> {
        let out = self
            .sanitize_document_native(raw_json)
            .map_err(|e| JsValue::from_str(&e))?;
        serde_json::to_string(&out).map_err(|e| JsValue::from_str(&e.to_string()))
    }

    pub fn render_preview(&self, doc_json: &str) -> Result<String, JsValue> {
        let out = self
            .render_preview_native(doc_json)
            .map_err(|e| JsValue::from_str(&e))?;
        serde_json::to_string(&out).map_err(|e| JsValue::from_str(&e.to_string()))
    }

    pub fn export_pdf(&self, doc_json: &str) -> Result<Vec<u8>, JsValue> {
        self.export_pdf_native(doc_json)
            .map_err(|e| JsValue::from_str(&e))
    }
}
