pub mod catalog;

use crate::schema::{
    CvContact, CvDesign, CvDocument, CvItem, CvSection, SectionKind, TEMPLATE_IDS, blend_hex,
    relative_luminance,
};
use serde::Serialize;

/// Family suffix for the second file of a font, with less common Latin letters.
pub const EXTENDED_SUFFIX: &str = " Latin Extended";

pub fn all_template_ids() -> &'static [&'static str] {
    &TEMPLATE_IDS
}

pub fn template_source(template_id: &str) -> &'static str {
    catalog::template_source(template_id)
}

pub fn common_source() -> &'static str {
    COMMON_TYP
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RenderPayload<'a> {
    content: RenderContent,
    design: &'a CvDesign,
    meta: RenderMeta,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RenderContent {
    contact: RenderContact,
    sections: Vec<RenderSection>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RenderContact {
    full_name: String,
    /// The name with more break opportunities, for the narrow side column.
    full_name_narrow: String,
    headline: String,
    email: String,
    email_href: String,
    phone: String,
    phone_href: String,
    location: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RenderSection {
    id: String,
    kind: SectionKind,
    title: String,
    visible: bool,
    text: String,
    items: Vec<RenderItem>,
    has_content: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RenderItem {
    id: String,
    title: String,
    subtitle: String,
    location: String,
    date: String,
    url: String,
    url_display: String,
    description: String,
    bullets: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RenderMeta {
    has_photo: bool,
    contact_visible: bool,
    contact_title: String,
    heading_fonts: Vec<String>,
    body_fonts: Vec<String>,
    accent_on_text: String,
    sidebar_text: String,
    sidebar_muted: String,
    accent_tint: String,
    accent_soft_border: String,
    border_color: String,
    light_surface: String,
}

pub fn build_render_json(
    doc: &CvDocument,
    has_photo: bool,
    fallback_fonts: &[String],
) -> Result<String, String> {
    let contact_sec = doc
        .content
        .sections
        .iter()
        .find(|s| s.kind == SectionKind::Contact);

    let contact_visible = contact_sec.map(|s| s.visible).unwrap_or(true);
    let contact_title = contact_sec
        .map(|s| s.title.clone())
        .filter(|t| !t.trim().is_empty())
        .unwrap_or_else(|| "Contact".to_string());

    let effective_photo = has_photo && contact_visible;
    let render_contact = build_render_contact(&doc.content.contact);

    let mut sections = Vec::with_capacity(doc.content.sections.len());
    for sec in &doc.content.sections {
        let rendered = build_render_section(sec, &doc.content.contact, effective_photo);
        sections.push(rendered);
    }

    let heading_fonts = build_font_chain(&doc.design.heading_font, fallback_fonts);
    let body_fonts = build_font_chain(&doc.design.body_font, fallback_fonts);

    let accent_lum = relative_luminance(&doc.design.accent_color);
    let accent_on_text = if accent_lum > 0.36 {
        "#14161A".to_string()
    } else {
        "#FFFFFF".to_string()
    };

    let sidebar_lum = relative_luminance(&doc.design.sidebar_color);
    let (sidebar_text, sidebar_muted) = if sidebar_lum < 0.32 {
        ("#FFFFFF".to_string(), "#D4DAE4".to_string())
    } else {
        (
            doc.design.text_color.clone(),
            doc.design.muted_color.clone(),
        )
    };

    let accent_tint = blend_hex(&doc.design.accent_color, "#FFFFFF", 0.08);
    let accent_soft_border = blend_hex(&doc.design.accent_color, "#FFFFFF", 0.30);
    let border_color = blend_hex(&doc.design.text_color, "#FFFFFF", 0.16);
    let light_surface = blend_hex(&doc.design.text_color, "#FFFFFF", 0.04);

    let payload = RenderPayload {
        content: RenderContent {
            contact: render_contact,
            sections,
        },
        design: &doc.design,
        meta: RenderMeta {
            has_photo: effective_photo,
            contact_visible,
            contact_title: soft_wrap_long_tokens(&contact_title),
            heading_fonts,
            body_fonts,
            accent_on_text,
            sidebar_text,
            sidebar_muted,
            accent_tint,
            accent_soft_border,
            border_color,
            light_surface,
        },
    };

    serde_json::to_string(&payload).map_err(|e| format!("Failed to serialize render payload: {e}"))
}

fn build_render_contact(c: &CvContact) -> RenderContact {
    let email_trim = c.email.trim();
    let email_href = if !email_trim.is_empty()
        && email_trim.contains('@')
        && !email_trim.chars().any(char::is_whitespace)
    {
        format!("mailto:{email_trim}")
    } else {
        String::new()
    };

    let phone_trim = c.phone.trim();
    let phone_digits: String = phone_trim
        .chars()
        .filter(|ch| ch.is_ascii_digit() || *ch == '+')
        .collect();
    let phone_href = if phone_digits.len() >= 5 {
        format!("tel:{phone_digits}")
    } else {
        String::new()
    };

    RenderContact {
        full_name: soft_wrap_long_tokens(c.full_name.trim()),
        full_name_narrow: soft_wrap_tokens(c.full_name.trim(), 18, 14),
        headline: soft_wrap_long_tokens(c.headline.trim()),
        email: soft_wrap_url_like(email_trim),
        email_href,
        phone: soft_wrap_long_tokens(phone_trim),
        phone_href,
        location: soft_wrap_long_tokens(c.location.trim()),
    }
}

fn build_render_section(sec: &CvSection, contact: &CvContact, has_photo: bool) -> RenderSection {
    let text_trim = sec.text.trim();
    let mut items = Vec::new();
    for item in &sec.items {
        let r = build_render_item(item);
        if item_has_content(&r) {
            items.push(r);
        }
    }

    let has_content = if !sec.visible {
        false
    } else if sec.kind == SectionKind::Contact {
        !contact.email.trim().is_empty()
            || !contact.phone.trim().is_empty()
            || !contact.location.trim().is_empty()
            || !text_trim.is_empty()
            || !items.is_empty()
            || has_photo
    } else {
        !text_trim.is_empty() || !items.is_empty()
    };

    RenderSection {
        id: sec.id.clone(),
        kind: sec.kind,
        title: soft_wrap_long_tokens(sec.title.trim()),
        visible: sec.visible,
        text: soft_wrap_long_tokens(text_trim),
        items,
        has_content,
    }
}

fn build_render_item(item: &CvItem) -> RenderItem {
    let bullets: Vec<String> = item
        .bullets
        .iter()
        .map(|b| b.trim())
        .filter(|b| !b.is_empty())
        .map(soft_wrap_long_tokens)
        .collect();

    let url_clean = item.url.trim().to_string();
    let url_display = if url_clean.is_empty() {
        String::new()
    } else {
        let stripped = url_clean
            .strip_prefix("https://")
            .or_else(|| url_clean.strip_prefix("http://"))
            .or_else(|| url_clean.strip_prefix("mailto:"))
            .or_else(|| url_clean.strip_prefix("tel:"))
            .unwrap_or(&url_clean);
        let trimmed = stripped.trim_end_matches('/');
        soft_wrap_url_like(trimmed)
    };

    RenderItem {
        id: item.id.clone(),
        title: soft_wrap_long_tokens(item.title.trim()),
        subtitle: soft_wrap_long_tokens(item.subtitle.trim()),
        location: soft_wrap_long_tokens(item.location.trim()),
        date: soft_wrap_long_tokens(item.date.trim()),
        url: url_clean,
        url_display,
        description: soft_wrap_long_tokens(item.description.trim()),
        bullets,
    }
}

fn item_has_content(item: &RenderItem) -> bool {
    !item.title.is_empty()
        || !item.subtitle.is_empty()
        || !item.location.is_empty()
        || !item.date.is_empty()
        || !item.url.is_empty()
        || !item.description.is_empty()
        || !item.bullets.is_empty()
}

fn build_font_chain(primary: &str, fallbacks: &[String]) -> Vec<String> {
    let mut chain = Vec::new();
    let p = primary.trim();
    if !p.is_empty() {
        chain.push(p.to_string());
        // Fontsource keeps letters such as "ł" in a second file. Try it before other fonts.
        let extended = format!("{p}{EXTENDED_SUFFIX}");
        if fallbacks.contains(&extended) {
            chain.push(extended);
        }
    }
    for f in fallbacks {
        if !chain.iter().any(|x| x.eq_ignore_ascii_case(f)) {
            chain.push(f.clone());
        }
    }
    chain
}

/// Inserts zero-width break opportunities (`\u{200B}`) ONLY into unusually long unbroken
/// runs (> 28 chars without whitespace) so long test words wrap cleanly without overflowing.
fn soft_wrap_long_tokens(input: &str) -> String {
    soft_wrap_tokens(input, 28, 24)
}

/// Words longer than `longest` characters get a break opportunity after every `every` characters.
fn soft_wrap_tokens(input: &str, longest: usize, every: usize) -> String {
    let mut out = String::with_capacity(input.len() + 8);
    let mut word: Vec<char> = Vec::new();
    let flush = |word: &mut Vec<char>, out: &mut String| {
        let split = word.len() > longest;
        for (i, ch) in word.drain(..).enumerate() {
            if split && i > 0 && i % every == 0 {
                out.push('\u{200B}');
            }
            out.push(ch);
        }
    };
    for ch in input.chars() {
        if ch.is_whitespace() || ch == '-' || ch == '/' {
            flush(&mut word, &mut out);
            out.push(ch);
        } else {
            word.push(ch);
        }
    }
    flush(&mut word, &mut out);
    out
}

/// Inserts zero-width break opportunities after URL/email punctuation so long links wrap cleanly.
fn soft_wrap_url_like(input: &str) -> String {
    if input.len() <= 20 {
        return input.to_string();
    }
    let mut out = String::with_capacity(input.len() + 12);
    let mut run = 0usize;
    for ch in input.chars() {
        out.push(ch);
        if matches!(ch, '/' | '-' | '_' | '.' | '?' | '&' | '=' | '@' | ':') {
            out.push('\u{200B}');
            run = 0;
        } else {
            run += 1;
            if run >= 22 {
                out.push('\u{200B}');
                run = 0;
            }
        }
    }
    out
}

pub const COMMON_TYP: &str = r#"
// DuckCV shared Typst 0.15.1 rendering primitives.
// Security invariant: ALL user data enters exclusively via json("/data.json").

#let load-cv() = json("/data.json")

#let apply-doc-setup(data, body) = {
  let c = data.content.contact
  let title = if c.fullName != "" { c.fullName + " — CV" } else { "Curriculum Vitae" }
  set document(title: title, author: c.fullName)
  // The same line box for every font, so small gaps between blocks look the same everywhere.
  set text(top-edge: 0.86em, bottom-edge: -0.24em)
  set par(leading: 0.25em, spacing: 0.25em, justify: false)
  show heading: it => it.body
  body
}

// Headings and names in narrow columns: shrink the text when its longest word does not fit.
#let fitted(words, size, render) = layout(area => {
  let widest = calc.max(..words.split(regex("[ \u{200B}-]")).map(word => measure(render(word, size)).width))
  let factor = if widest > area.width { calc.max(0.55, area.width / widest * 0.98) } else { 1.0 }
  render(words, size * factor)
})

// Entries stay on one page unless they are so long that they have to be split.
#let is-long(item) = {
  item.description.len() + item.bullets.map(b => b.len() + 60).sum(default: 0) > 1500
}

#let is-rail-kind(kind) = {
  kind == "contact" or kind == "skills" or kind == "languages" or kind == "links"
}

#let active-sections(data) = {
  data.content.sections.filter(s => s.visible and s.hasContent)
}

#let non-contact-sections(data) = {
  active-sections(data).filter(s => s.kind != "contact")
}

#let rail-sections(data) = {
  active-sections(data).filter(s => is-rail-kind(s.kind))
}

#let main-sections(data) = {
  active-sections(data).filter(s => not is-rail-kind(s.kind))
}

#let render-photo(data, size: 52pt, radius: 6pt, stroke-color: none) = {
  if data.meta.hasPhoto {
    box(
      width: size,
      height: size,
      radius: radius,
      clip: true,
      stroke: if stroke-color != none { 1pt + stroke-color } else { none },
      image("/photo.png", width: size, height: size, fit: "cover"),
    )
  }
}

#let contact-entries(data) = {
  let c = data.content.contact
  let out = ()
  if not data.meta.contactVisible {
    return out
  }
  if c.email != "" {
    out.push((label: c.email, href: c.emailHref))
  }
  if c.phone != "" {
    out.push((label: c.phone, href: c.phoneHref))
  }
  if c.location != "" {
    out.push((label: c.location, href: ""))
  }
  for sec in data.content.sections {
    if sec.kind == "contact" and sec.visible {
      for item in sec.items {
        let lbl = if item.title != "" { item.title } else if item.urlDisplay != "" { item.urlDisplay } else { item.subtitle }
        if lbl != "" {
          out.push((label: lbl, href: item.url))
        }
      }
    }
  }
  out
}

#let render-contact-inline(data, sep: "  ·  ", color: none, size: 0.88em) = {
  let items = contact-entries(data)
  if items.len() > 0 {
    let fill-c = if color != none { color } else { rgb(data.design.mutedColor) }
    set text(size: size, fill: fill-c)
    items.map(it => {
      if it.href != "" {
        link(it.href)[#it.label]
      } else {
        it.label
      }
    }).join(text(fill: fill-c.transparentize(35%))[#sep])
  }
}

#let render-contact-stacked(data, color: none, size: 0.88em, gap: 3pt) = {
  let items = contact-entries(data)
  if items.len() > 0 {
    let fill-c = if color != none { color } else { rgb(data.design.mutedColor) }
    set text(size: size, fill: fill-c)
    stack(
      dir: ttb,
      spacing: gap,
      ..items.map(it => {
        if it.href != "" {
          link(it.href)[#it.label]
        } else {
          it.label
        }
      }),
    )
  }
}

#let render-bullets(bullets, marker: "•", marker-color: none, text-color: none) = {
  if bullets.len() > 0 {
    let mc = if marker-color != none { marker-color } else { black }
    let tc = if text-color != none { text-color } else { black }
    v(2.5pt)
    for b in bullets {
      block(above: 0pt, below: 2.2pt, {
        grid(
          columns: (9pt, 1fr),
          column-gutter: 3pt,
          text(fill: mc, weight: "bold")[#marker],
          text(fill: tc)[#b],
        )
      })
    }
  }
}

#let render-link-line(item, accent-color, muted-color) = {
  if item.url != "" {
    let disp = if item.urlDisplay != "" { item.urlDisplay } else { item.url }
    text(size: 0.88em, fill: accent-color)[#link(item.url)[#disp]]
  }
}

#let render-standard-item(
  item,
  data,
  text-color: none,
  muted-color: none,
  accent-color: none,
  date-pill: false,
  bullet-marker: "•",
  compact: false,
) = {
  let tc = if text-color != none { text-color } else { rgb(data.design.textColor) }
  let mc = if muted-color != none { muted-color } else { rgb(data.design.mutedColor) }
  let ac = if accent-color != none { accent-color } else { rgb(data.design.accentColor) }
  let gap = (data.design.itemGapPt * (if compact { 0.72 } else { 1.0 })) * 1pt
  let title-size = data.design.fontSizePt * (0.98 + (data.design.headingScale - 1.0) * 0.25) * 1pt

  block(
    above: 0pt,
    below: gap,
    width: 100%,
    {
      let has-top = item.title != "" or item.date != "" or item.subtitle != "" or item.location != ""
      if has-top {
        block(sticky: true, above: 0pt, below: if item.description != "" or item.bullets.len() > 0 { 2.5pt } else { 0pt }, {
          grid(
            columns: (1fr, auto),
            column-gutter: 8pt,
            align: (left + top, right + top),
            {
              if item.title != "" {
                text(font: data.meta.headingFonts, size: title-size, weight: "bold", fill: tc)[
                  #if item.url != "" { link(item.url)[#item.title] } else { item.title }
                ]
              }
              if item.subtitle != "" {
                if item.title != "" { linebreak() }
                text(size: 0.94em, fill: mc, style: "italic")[#item.subtitle]
              }
            },
            {
              if item.date != "" {
                if date-pill {
                  box(
                    fill: rgb(data.meta.accentTint),
                    stroke: 0.5pt + rgb(data.meta.accentSoftBorder),
                    inset: (x: 5pt, y: 2pt),
                    radius: 2pt,
                    text(size: 0.82em, weight: "semibold", fill: ac)[#item.date],
                  )
                } else {
                  text(size: 0.86em, weight: "medium", fill: mc)[#item.date]
                }
              }
              if item.location != "" {
                if item.date != "" { linebreak() }
                text(size: 0.84em, fill: mc)[#item.location]
              }
            },
          )
        })
      }
      if item.description != "" {
        block(above: 0pt, below: if item.bullets.len() > 0 { 2pt } else { 0pt }, text(fill: tc)[#item.description])
      }
      if item.url != "" and item.title == "" {
        block(above: 0pt, below: 2pt, render-link-line(item, ac, mc))
      }
      render-bullets(item.bullets, marker: bullet-marker, marker-color: ac, text-color: tc)
    },
  )
}

#let render-skills-section(sec, data, style: "inline", text-color: none, muted-color: none, accent-color: none, chip-bg: none, chip-border: none) = {
  let tc = if text-color != none { text-color } else { rgb(data.design.textColor) }
  let mc = if muted-color != none { muted-color } else { rgb(data.design.mutedColor) }
  let ac = if accent-color != none { accent-color } else { rgb(data.design.accentColor) }
  let cbg = if chip-bg != none { chip-bg } else { rgb(data.meta.accentTint) }
  let cbd = if chip-border != none { chip-border } else { rgb(data.meta.accentSoftBorder) }

  if sec.text != "" {
    block(above: 0pt, below: 4pt, text(fill: tc)[#sec.text])
  }
  if sec.items.len() > 0 {
    if style == "pills" {
      for item in sec.items {
        let lbl = if item.title != "" { item.title } else { item.description }
        let det = if item.subtitle != "" { " · " + item.subtitle } else if item.description != "" and item.title != "" { " · " + item.description } else { "" }
        if lbl != "" {
          box(
            fill: cbg,
            stroke: 0.5pt + cbd,
            inset: (x: 5.5pt, y: 2.5pt),
            radius: 2.5pt,
            text(size: 0.86em, fill: tc)[*#lbl*#text(fill: mc)[#det]],
          )
          h(4pt)
        }
      }
      v(2pt)
    } else if style == "brackets" {
      for item in sec.items {
        let detail = if item.subtitle != "" { item.subtitle } else { item.description }
        let lbl = (item.title, detail).filter(part => part != "").join(": ")
        if lbl != none {
          box(
            stroke: 0.6pt + cbd,
            fill: cbg,
            inset: (x: 5pt, y: 2pt),
            text(size: 0.84em, fill: tc)[#("[ " + lbl + " ]")],
          )
          h(4pt)
        }
      }
      v(2pt)
    } else if style == "grid2" {
      grid(
        columns: (1fr, 1fr),
        column-gutter: 10pt,
        row-gutter: 4pt,
        ..sec.items.map(item => {
          block(above: 0pt, below: 0pt, {
            if item.title != "" {
              text(weight: "bold", fill: tc)[#item.title]
            }
            let detail = if item.subtitle != "" { item.subtitle } else if item.description != "" { item.description } else { item.bullets.join(", ") }
            if detail != "" {
              if item.title != "" { text(fill: mc)[: ] }
              text(fill: mc, size: 0.92em)[#detail]
            }
          })
        }),
      )
    } else if style == "stacked" {
      for item in sec.items {
        block(above: 0pt, below: 4pt, {
          if item.title != "" {
            text(weight: "bold", fill: tc, size: 0.92em)[#item.title]
          }
          let detail = if item.subtitle != "" { item.subtitle } else if item.description != "" { item.description } else { item.bullets.join(", ") }
          if detail != "" {
            if item.title != "" { linebreak() }
            text(fill: mc, size: 0.86em)[#detail]
          }
        })
      }
    } else {
      for item in sec.items {
        block(above: 0pt, below: 3.5pt, {
          if item.title != "" {
            text(weight: "bold", fill: tc)[#item.title]
          }
          let detail = if item.subtitle != "" { item.subtitle } else if item.description != "" { item.description } else { item.bullets.join(" · ") }
          if detail != "" {
            if item.title != "" { text(fill: mc)[ — ] }
            text(fill: tc)[#detail]
          }
        })
      }
    }
  }
}

#let render-links-section(sec, data, stacked: false, text-color: none, muted-color: none, accent-color: none) = {
  let tc = if text-color != none { text-color } else { rgb(data.design.textColor) }
  let mc = if muted-color != none { muted-color } else { rgb(data.design.mutedColor) }
  let ac = if accent-color != none { accent-color } else { rgb(data.design.accentColor) }

  if sec.text != "" {
    block(above: 0pt, below: 4pt, text(fill: tc)[#sec.text])
  }
  if stacked {
    for item in sec.items {
      block(above: 0pt, below: 4pt, {
        if item.title != "" {
          text(weight: "bold", size: 0.9em, fill: tc)[#item.title]
          if item.url != "" or item.subtitle != "" { linebreak() }
        }
        if item.url != "" {
          let disp = if item.urlDisplay != "" { item.urlDisplay } else { item.url }
          text(size: 0.84em, fill: ac)[#link(item.url)[#disp]]
        } else if item.subtitle != "" {
          text(size: 0.86em, fill: mc)[#item.subtitle]
        }
      })
    }
  } else {
    for item in sec.items {
      block(above: 0pt, below: 3.5pt, {
        if item.title != "" {
          text(weight: "bold", fill: tc)[#item.title]
          if item.url != "" or item.subtitle != "" { text(fill: mc)[: ] }
        }
        if item.url != "" {
          let disp = if item.urlDisplay != "" { item.urlDisplay } else { item.url }
          text(fill: ac)[#link(item.url)[#disp]]
        } else if item.subtitle != "" {
          text(fill: mc)[#item.subtitle]
        }
        if item.description != "" {
          text(fill: mc)[ — #item.description]
        }
      })
    }
  }
}

#let render-section-body(
  sec,
  data,
  skills-style: "inline",
  stacked-links: false,
  date-pill: false,
  bullet-marker: "•",
  compact: false,
  text-color: none,
  muted-color: none,
  accent-color: none,
  chip-bg: none,
  chip-border: none,
) = {
  let tc = if text-color != none { text-color } else { rgb(data.design.textColor) }
  let mc = if muted-color != none { muted-color } else { rgb(data.design.mutedColor) }
  let ac = if accent-color != none { accent-color } else { rgb(data.design.accentColor) }

  if sec.kind == "contact" {
    render-contact-stacked(data, color: tc, size: 0.88em, gap: 3.5pt)
    if sec.text != "" {
      v(4pt)
      text(fill: mc, size: 0.86em)[#sec.text]
    }
  } else if sec.kind == "skills" or sec.kind == "languages" {
    render-skills-section(
      sec,
      data,
      style: skills-style,
      text-color: tc,
      muted-color: mc,
      accent-color: ac,
      chip-bg: chip-bg,
      chip-border: chip-border,
    )
  } else if sec.kind == "links" {
    render-links-section(
      sec,
      data,
      stacked: stacked-links,
      text-color: tc,
      muted-color: mc,
      accent-color: ac,
    )
  } else {
    if sec.text != "" {
      block(above: 0pt, below: if sec.items.len() > 0 { 6pt } else { 0pt }, text(fill: tc)[#sec.text])
    }
    for item in sec.items {
      render-standard-item(
        item,
        data,
        text-color: tc,
        muted-color: mc,
        accent-color: ac,
        date-pill: date-pill,
        bullet-marker: bullet-marker,
        compact: compact,
      )
    }
  }
}

#let render-override-header(data, style, show-contact: true, show-photo: true, bleed: true) = {
  let c = data.content.contact
  let cfg = data.design
  let ac = rgb(cfg.accentColor)
  let tc = rgb(cfg.textColor)
  let mc = rgb(cfg.mutedColor)
  let on-ac = rgb(data.meta.accentOnText)
  let name-size = cfg.fontSizePt * cfg.headingScale * 1.9 * 1pt
  let m = cfg.marginMm * 1mm

  if style == "centered" {
    block(width: 100%, above: 0pt, below: cfg.sectionGapPt * 1pt, {
      align(center, {
        if data.meta.hasPhoto and show-photo {
          render-photo(data, size: 54pt, radius: 27pt, stroke-color: ac)
          v(6pt)
        }
        if c.fullName != "" {
          heading(level: 1, outlined: false, text(font: data.meta.headingFonts, size: name-size, weight: "bold", fill: tc)[#c.fullName])
        }
        if c.headline != "" {
          v(2pt)
          text(size: 1.05em, fill: ac, weight: "medium")[#c.headline]
        }
        if show-contact {
          let line-c = render-contact-inline(data, color: mc)
          if line-c != none {
            v(5pt)
            line-c
          }
        }
      })
      v(7pt)
      line(length: 100%, stroke: 0.8pt + rgb(data.meta.borderColor))
    })
  } else if style == "split" {
    block(width: 100%, above: 0pt, below: cfg.sectionGapPt * 1pt, {
      let with-photo = data.meta.hasPhoto and show-photo
      grid(
        columns: if with-photo { (auto, 1fr, auto) } else { (1fr, auto) },
        column-gutter: 12pt,
        align: if with-photo { (left + horizon, left + horizon, right + horizon) } else { (left + horizon, right + horizon) },
        ..(if with-photo { (render-photo(data, size: 48pt, radius: 5pt),) } else { () }),
        {
          if c.fullName != "" {
            heading(level: 1, outlined: false, text(font: data.meta.headingFonts, size: name-size, weight: "bold", fill: tc)[#c.fullName])
          }
          if c.headline != "" {
            v(2pt)
            text(size: 1.02em, fill: ac, weight: "medium")[#c.headline]
          }
        },
        if show-contact {
          align(right, render-contact-stacked(data, color: mc, size: 0.86em, gap: 2.5pt))
        },
      )
      v(7pt)
      line(length: 100%, stroke: 1.2pt + ac)
    })
  } else if style == "banner" {
    let inner = {
      let with-photo = data.meta.hasPhoto and show-photo
      grid(
        columns: if with-photo { (1fr, auto) } else { (1fr,) },
        column-gutter: 14pt,
        align: if with-photo { (left + horizon, right + horizon) } else { (left + horizon,) },
        {
          if c.fullName != "" {
            heading(level: 1, outlined: false, text(font: data.meta.headingFonts, size: name-size * 1.05, weight: "bold", fill: on-ac)[#c.fullName])
          }
          if c.headline != "" {
            v(2.5pt)
            text(size: 1.05em, fill: on-ac.transparentize(12%))[#c.headline]
          }
          if show-contact {
            let line-c = render-contact-inline(data, color: on-ac.transparentize(15%))
            if line-c != none {
              v(6pt)
              line-c
            }
          }
        },
        ..(if with-photo {
          (render-photo(data, size: 56pt, radius: 6pt, stroke-color: on-ac.transparentize(40%)),)
        } else { () }),
      )
    }
    if bleed {
      v(-m)
      pad(x: -m, bottom: cfg.sectionGapPt * 1pt, {
        block(
          width: 100%,
          fill: ac,
          inset: (x: m, top: m + 4pt, bottom: m * 0.78 + 4pt),
          inner,
        )
      })
    } else {
      block(
        width: 100%,
        above: 0pt,
        below: cfg.sectionGapPt * 1pt,
        fill: ac,
        radius: 4pt,
        inset: 12pt,
        inner,
      )
    }
  } else if style == "minimal" {
    block(width: 100%, above: 0pt, below: cfg.sectionGapPt * 1.25 * 1pt, {
      let with-photo = data.meta.hasPhoto and show-photo
      grid(
        columns: if with-photo { (1fr, auto) } else { (1fr,) },
        column-gutter: 12pt,
        {
          if c.fullName != "" {
            heading(level: 1, outlined: false, text(font: data.meta.headingFonts, size: name-size * 1.08, weight: "semibold", fill: tc, tracking: -0.01em)[#c.fullName])
          }
          if c.headline != "" {
            v(3pt)
            text(size: 1.04em, fill: mc)[#c.headline]
          }
          if show-contact {
            let line-c = render-contact-inline(data, sep: "   /   ", color: mc)
            if line-c != none {
              v(6pt)
              line-c
            }
          }
        },
        ..(if with-photo { (render-photo(data, size: 52pt, radius: 26pt),) } else { () }),
      )
    })
  } else {
    // "left"
    block(width: 100%, above: 0pt, below: cfg.sectionGapPt * 1pt, {
      grid(
        columns: if data.meta.hasPhoto and show-photo { (1fr, auto) } else { (1fr,) },
        column-gutter: 12pt,
        align: (left + horizon, right + horizon),
        {
          if c.fullName != "" {
            heading(level: 1, outlined: false, text(font: data.meta.headingFonts, size: name-size, weight: "bold", fill: tc)[#c.fullName])
          }
          if c.headline != "" {
            v(2pt)
            text(size: 1.04em, fill: ac, weight: "medium")[#c.headline]
          }
          if show-contact {
            let line-c = render-contact-inline(data, color: mc)
            if line-c != none {
              v(5pt)
              line-c
            }
          }
        },
        ..(if data.meta.hasPhoto and show-photo { (render-photo(data, size: 52pt, radius: 6pt),) } else { () }),
      )
      v(6pt)
      line(length: 100%, stroke: 0.9pt + ac)
    })
  }
}

#let render-two-col-body(data, left-rail: true, heading-fn: none, rail-width: 30%, divider: true, skills-style: "stacked", date-pill: false, bullet-marker: "•", compact: false) = {
  let cfg = data.design
  let rail = rail-sections(data)
  let main = main-sections(data)
  let rail-block = {
    for sec in rail {
      block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
        heading-fn(sec.title)
        render-section-body(
          sec,
          data,
          skills-style: skills-style,
          stacked-links: true,
          date-pill: date-pill,
          bullet-marker: bullet-marker,
          compact: compact,
        )
      })
    }
  }
  let main-block = {
    for sec in main {
      block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
        heading-fn(sec.title)
        render-section-body(
          sec,
          data,
          skills-style: "inline",
          stacked-links: false,
          date-pill: date-pill,
          bullet-marker: bullet-marker,
          compact: compact,
        )
      })
    }
  }

  let border = rgb(data.meta.borderColor)
  if left-rail {
    grid(
      columns: (rail-width, 1fr),
      column-gutter: 16pt,
      stroke: if divider { (x, y) => if x == 0 { (right: 0.6pt + border) } } else { none },
      inset: if divider { (x, y) => if x == 0 { (right: 12pt) } else { (left: 4pt) } } else { 0pt },
      rail-block,
      main-block,
    )
  } else {
    grid(
      columns: (1fr, rail-width),
      column-gutter: 16pt,
      stroke: if divider { (x, y) => if x == 1 { (left: 0.6pt + border) } } else { none },
      inset: if divider { (x, y) => if x == 1 { (left: 12pt) } else { (right: 4pt) } } else { 0pt },
      main-block,
      rail-block,
    )
  }
}
"#;
