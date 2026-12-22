pub fn template_source(template_id: &str) -> &'static str {
    match template_id {
        "stockholm" => STOCKHOLM_TYP,
        "atelier" => ATELIER_TYP,
        "gridline" => GRIDLINE_TYP,
        "banner" => BANNER_TYP,
        "sidebar" => SIDEBAR_TYP,
        "academic" => ACADEMIC_TYP,
        "monospace" => MONOSPACE_TYP,
        "split" => SPLIT_TYP,
        "minimal" => MINIMAL_TYP,
        "timeline" => TIMELINE_TYP,
        "compact" => COMPACT_TYP,
        "headline" => HEADLINE_TYP,
        _ => STOCKHOLM_TYP,
    }
}

// 1. STOCKHOLM — Crisp Nordic single-column, thin full-width horizontal rules, right-aligned dates.
const STOCKHOLM_TYP: &str = r#"
#import "/common.typ": *
#let data = load-cv()
#let cfg = data.design
#let ac = rgb(cfg.accentColor)
#let tc = rgb(cfg.textColor)
#let mc = rgb(cfg.mutedColor)

#show: apply-doc-setup.with(data)
#set page(paper: cfg.paper, margin: cfg.marginMm * 1mm)
#set text(font: data.meta.bodyFonts, size: cfg.fontSizePt * 1pt, fill: tc)

#let sec-heading(title) = {
  let hs = cfg.fontSizePt * cfg.headingScale * 0.92 * 1pt
  block(sticky: true, above: 0pt, below: 6pt, width: 100%, {
    fitted(title, hs, (title, hs) => heading(level: 2, outlined: false, text(font: data.meta.headingFonts, size: hs, weight: "bold", fill: ac, tracking: 0.08em)[#upper(title)]))
    v(-0.5pt)
    line(length: 100%, stroke: 0.6pt + rgb(data.meta.accentSoftBorder))
  })
}

#let is-two-col = cfg.columns == "two-left" or cfg.columns == "two-right"

#if cfg.headerStyle != "auto" {
  render-override-header(data, cfg.headerStyle, show-contact: not is-two-col)
} else {
  let c = data.content.contact
  let name-size = cfg.fontSizePt * cfg.headingScale * 1.85 * 1pt
  block(width: 100%, above: 0pt, below: cfg.sectionGapPt * 1pt, {
    grid(
      columns: if data.meta.hasPhoto { (1fr, auto) } else { (1fr,) },
      column-gutter: 12pt,
      align: (left + horizon, right + horizon),
      {
        if c.fullName != "" {
          heading(level: 1, outlined: false, text(font: data.meta.headingFonts, size: name-size, weight: "bold", fill: tc, tracking: -0.01em)[#c.fullName])
        }
        if c.headline != "" {
          v(2pt)
          text(size: 1.04em, fill: ac, weight: "medium")[#c.headline]
        }
        if not is-two-col {
          let cl = render-contact-inline(data, sep: "  ·  ", color: mc)
          if cl != none {
            v(5pt)
            cl
          }
        }
      },
      ..(if data.meta.hasPhoto { (render-photo(data, size: 52pt, radius: 5pt),) } else { () }),
    )
    v(7pt)
    line(length: 100%, stroke: 1.2pt + ac)
  })
}

#if cfg.columns == "two-left" {
  render-two-col-body(data, left-rail: true, heading-fn: sec-heading, rail-width: 30%, divider: true, skills-style: "stacked")
} else if cfg.columns == "two-right" {
  render-two-col-body(data, left-rail: false, heading-fn: sec-heading, rail-width: 30%, divider: true, skills-style: "stacked")
} else {
  for sec in non-contact-sections(data) {
    block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
      sec-heading(sec.title)
      render-section-body(sec, data, skills-style: "inline", stacked-links: false)
    })
  }
}
"#;

// 2. ATELIER — Editorial serif aesthetic, asymmetric 28% left rail + 72% right narrative column with vertical hairline.
const ATELIER_TYP: &str = r#"
#import "/common.typ": *
#let data = load-cv()
#let cfg = data.design
#let ac = rgb(cfg.accentColor)
#let tc = rgb(cfg.textColor)
#let mc = rgb(cfg.mutedColor)
#let bd = rgb(data.meta.borderColor)

#show: apply-doc-setup.with(data)
#set page(paper: cfg.paper, margin: cfg.marginMm * 1mm)
#set text(font: data.meta.bodyFonts, size: cfg.fontSizePt * 1pt, fill: tc)

#let sec-heading(title) = {
  let hs = cfg.fontSizePt * cfg.headingScale * 0.96 * 1pt
  block(sticky: true, above: 0pt, below: 6pt, width: 100%, {
    fitted(title, hs, (title, hs) => heading(level: 2, outlined: false, text(font: data.meta.headingFonts, size: hs, weight: "bold", fill: tc, tracking: 0.04em)[#title]))
    v(-0.5pt)
    line(length: 26pt, stroke: 1.4pt + ac)
  })
}

#let c = data.content.contact
#let name-size = cfg.fontSizePt * cfg.headingScale * 2.0 * 1pt

#if cfg.headerStyle != "auto" {
  render-override-header(data, cfg.headerStyle, show-contact: cfg.columns == "single")
} else {
  block(width: 100%, above: 0pt, below: cfg.sectionGapPt * 1.1 * 1pt, {
    grid(
      columns: if data.meta.hasPhoto and cfg.columns == "single" { (auto, 1fr) } else { (1fr,) },
      column-gutter: 14pt,
      align: (left + horizon, left + horizon),
      ..(if data.meta.hasPhoto and cfg.columns == "single" { (render-photo(data, size: 54pt, radius: 2pt, stroke-color: bd),) } else { () }),
      {
        if c.fullName != "" {
          heading(level: 1, outlined: false, text(font: data.meta.headingFonts, size: name-size, weight: "bold", fill: tc)[#c.fullName])
        }
        if c.headline != "" {
          v(2pt)
          text(size: 1.06em, style: "italic", fill: ac)[#c.headline]
        }
        if cfg.columns == "single" {
          let cl = render-contact-inline(data, sep: "   —   ", color: mc)
          if cl != none {
            v(5pt)
            cl
          }
        }
      },
    )
    v(7pt)
    line(length: 100%, stroke: 0.9pt + tc)
    v(-0.5pt)
    line(length: 100%, stroke: 0.35pt + bd)
  })
}

#if cfg.columns == "single" {
  for sec in non-contact-sections(data) {
    block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
      sec-heading(sec.title)
      render-section-body(sec, data, skills-style: "inline", bullet-marker: "–")
    })
  }
} else {
  let left-rail = cfg.columns != "two-right"
  let rail = rail-sections(data)
  let main = main-sections(data)
  let rail-col = {
    if data.meta.hasPhoto and cfg.headerStyle == "auto" {
      block(above: 0pt, below: cfg.sectionGapPt * 1pt, render-photo(data, size: 68pt, radius: 3pt, stroke-color: bd))
    }
    for sec in rail {
      block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
        sec-heading(sec.title)
        render-section-body(sec, data, skills-style: "stacked", stacked-links: true, bullet-marker: "–")
      })
    }
  }
  let main-col = {
    for sec in main {
      block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
        sec-heading(sec.title)
        render-section-body(sec, data, skills-style: "inline", stacked-links: false, bullet-marker: "–")
      })
    }
  }
  if left-rail {
    grid(
      columns: (28%, 1fr),
      column-gutter: 16pt,
      stroke: (x, y) => if x == 0 { (right: 0.6pt + bd) },
      inset: (x, y) => if x == 0 { (right: 12pt) } else { (left: 4pt) },
      rail-col,
      main-col,
    )
  } else {
    grid(
      columns: (1fr, 28%),
      column-gutter: 16pt,
      stroke: (x, y) => if x == 1 { (left: 0.6pt + bd) },
      inset: (x, y) => if x == 1 { (left: 12pt) } else { (right: 4pt) },
      main-col,
      rail-col,
    )
  }
}
"#;

// 3. GRIDLINE — Swiss architectural grid: 24% left uppercase section label gutter + 76% right entries separated by crisp horizontal rules.
const GRIDLINE_TYP: &str = r#"
#import "/common.typ": *
#let data = load-cv()
#let cfg = data.design
#let ac = rgb(cfg.accentColor)
#let tc = rgb(cfg.textColor)
#let mc = rgb(cfg.mutedColor)
#let bd = rgb(data.meta.borderColor)

#show: apply-doc-setup.with(data)
#set page(paper: cfg.paper, margin: cfg.marginMm * 1mm)
#set text(font: data.meta.bodyFonts, size: cfg.fontSizePt * 1pt, fill: tc)

#let sec-heading(title) = {
  let hs = cfg.fontSizePt * cfg.headingScale * 0.84 * 1pt
  block(sticky: true, above: 0pt, below: 5pt, {
    fitted(title, hs, (title, hs) => heading(level: 2, outlined: false, text(font: data.meta.headingFonts, size: hs, weight: "bold", fill: ac, tracking: 0.1em)[#upper(title)]))
  })
}

#if cfg.headerStyle != "auto" {
  render-override-header(data, cfg.headerStyle, show-contact: cfg.columns == "auto" or cfg.columns == "single")
} else {
  let c = data.content.contact
  let name-size = cfg.fontSizePt * cfg.headingScale * 2.05 * 1pt
  block(width: 100%, above: 0pt, below: cfg.sectionGapPt * 1pt, {
    line(length: 100%, stroke: 2.5pt + tc)
    v(8pt)
    let with-photo = data.meta.hasPhoto
    grid(
      columns: if with-photo { (auto, 1fr, auto) } else { (1fr, auto) },
      column-gutter: 12pt,
      align: if with-photo { (left + top, left + top, right + top) } else { (left + top, right + top) },
      ..(if with-photo { (render-photo(data, size: 48pt, radius: 0pt),) } else { () }),
      {
        if c.fullName != "" {
          heading(level: 1, outlined: false, text(font: data.meta.headingFonts, size: name-size, weight: "bold", fill: tc, tracking: -0.02em)[#c.fullName])
        }
        if c.headline != "" {
          v(2pt)
          text(size: 1.0em, fill: ac, weight: "semibold")[#c.headline]
        }
      },
      if cfg.columns == "auto" or cfg.columns == "single" {
        align(right, render-contact-stacked(data, color: mc, size: 0.84em, gap: 2.5pt))
      },
    )
  })
}

#if cfg.columns == "two-left" {
  render-two-col-body(data, left-rail: true, heading-fn: sec-heading, rail-width: 28%, divider: true, skills-style: "stacked")
} else if cfg.columns == "two-right" {
  render-two-col-body(data, left-rail: false, heading-fn: sec-heading, rail-width: 28%, divider: true, skills-style: "stacked")
} else if cfg.columns == "single" {
  for sec in non-contact-sections(data) {
    block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
      line(length: 100%, stroke: 0.6pt + bd)
      v(6pt)
      sec-heading(sec.title)
      render-section-body(sec, data, skills-style: "grid2")
    })
  }
} else {
  for sec in non-contact-sections(data) {
    block(sticky: true, above: 0pt, below: 8pt, line(length: 100%, stroke: 0.6pt + bd))
    grid(
      columns: (24%, 1fr),
      column-gutter: 14pt,
      {
        sec-heading(sec.title)
      },
      {
        render-section-body(sec, data, skills-style: "grid2", bullet-marker: "▪")
      },
    )
    v(cfg.sectionGapPt * 0.7 * 1pt)
  }
}
"#;

// 4. BANNER — Full-bleed top accent header band with high-contrast header typography + structured body below.
const BANNER_TYP: &str = r#"
#import "/common.typ": *
#let data = load-cv()
#let cfg = data.design
#let ac = rgb(cfg.accentColor)
#let tc = rgb(cfg.textColor)
#let mc = rgb(cfg.mutedColor)
#let on-ac = rgb(data.meta.accentOnText)
#let m = cfg.marginMm * 1mm

#show: apply-doc-setup.with(data)
#set page(paper: cfg.paper, margin: m)
#set text(font: data.meta.bodyFonts, size: cfg.fontSizePt * 1pt, fill: tc)

#let sec-heading(title) = {
  let hs = cfg.fontSizePt * cfg.headingScale * 0.94 * 1pt
  block(sticky: true, above: 0pt, below: 6pt, width: 100%, {
    grid(
      columns: (auto, 1fr),
      column-gutter: 8pt,
      align: (left + horizon, left + horizon),
      fitted(title, hs, (title, hs) => heading(level: 2, outlined: false, text(font: data.meta.headingFonts, size: hs, weight: "bold", fill: ac)[#upper(title)])),
      line(length: 100%, stroke: 0.7pt + rgb(data.meta.borderColor)),
    )
  })
}

#let is-two-col = cfg.columns == "two-left" or cfg.columns == "two-right"
#let hdr = if cfg.headerStyle == "auto" { "banner" } else { cfg.headerStyle }
#render-override-header(data, hdr, show-contact: not is-two-col)

#if cfg.columns == "two-left" {
  render-two-col-body(data, left-rail: true, heading-fn: sec-heading, rail-width: 30%, divider: true, skills-style: "pills")
} else if cfg.columns == "two-right" {
  render-two-col-body(data, left-rail: false, heading-fn: sec-heading, rail-width: 30%, divider: true, skills-style: "pills")
} else {
  for sec in non-contact-sections(data) {
    block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
      sec-heading(sec.title)
      render-section-body(sec, data, skills-style: "pills", bullet-marker: "•")
    })
  }
}
"#;

// 5. SIDEBAR — Full-height tinted left sidebar cleanly spanning 1, 2, or 3+ pages without clipping.
const SIDEBAR_TYP: &str = r#"
#import "/common.typ": *
#let data = load-cv()
#let cfg = data.design
#let ac = rgb(cfg.accentColor)
#let tc = rgb(cfg.textColor)
#let mc = rgb(cfg.mutedColor)
#let sb-bg = rgb(cfg.sidebarColor)
#let sb-tc = rgb(data.meta.sidebarText)
#let sb-mc = rgb(data.meta.sidebarMuted)
#let m = cfg.marginMm * 1mm
#let single-mode = cfg.columns == "single"
#let right-mode = cfg.columns == "two-right"

#show: apply-doc-setup.with(data)
#set page(
  paper: cfg.paper,
  margin: if single-mode { m } else { (top: m, bottom: m, left: 0mm, right: 0mm) },
  background: if single-mode {
    none
  } else if right-mode {
    align(right, rect(width: 32%, height: 100%, fill: sb-bg))
  } else {
    align(left, rect(width: 32%, height: 100%, fill: sb-bg))
  },
)
#set text(font: data.meta.bodyFonts, size: cfg.fontSizePt * 1pt, fill: tc)

#let main-heading(title) = {
  let hs = cfg.fontSizePt * cfg.headingScale * 0.95 * 1pt
  block(sticky: true, above: 0pt, below: 6pt, width: 100%, {
    fitted(title, hs, (title, hs) => heading(level: 2, outlined: false, text(font: data.meta.headingFonts, size: hs, weight: "bold", fill: ac, tracking: 0.06em)[#upper(title)]))
    v(-0.5pt)
    line(length: 100%, stroke: 0.8pt + rgb(data.meta.accentSoftBorder))
  })
}

#let sb-heading(title) = {
  let hs = cfg.fontSizePt * cfg.headingScale * 0.84 * 1pt
  block(sticky: true, above: 0pt, below: 5pt, width: 100%, {
    fitted(title, hs, (title, hs) => heading(level: 2, outlined: false, text(font: data.meta.headingFonts, size: hs, weight: "bold", fill: sb-tc, tracking: 0.09em)[#upper(title)]))
    v(-0.5pt)
    line(length: 24pt, stroke: 1.4pt + ac)
  })
}

#if single-mode {
  let hdr = if cfg.headerStyle == "auto" { "left" } else { cfg.headerStyle }
  render-override-header(data, hdr, show-contact: true)
  for sec in non-contact-sections(data) {
    block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
      main-heading(sec.title)
      render-section-body(sec, data, skills-style: "pills")
    })
  }
} else {
  let c = data.content.contact
  let name-size = cfg.fontSizePt * cfg.headingScale * 1.55 * 1pt
  let rail-secs = rail-sections(data)
  let main-secs = main-sections(data)
  let side-pad = if right-mode { (left: m * 0.72, right: m) } else { (left: m, right: m * 0.72) }
  let main-pad = if right-mode { (left: m, right: m * 0.85) } else { (left: m * 0.85, right: m) }

  let sidebar-col = pad(..side-pad, {
    if data.meta.hasPhoto {
      block(above: 0pt, below: 10pt, align(left, render-photo(data, size: 68pt, radius: 34pt, stroke-color: ac)))
    }
    if cfg.headerStyle == "auto" {
      if c.fullName != "" {
        fitted(c.fullNameNarrow, name-size, (name, size) => heading(level: 1, outlined: false, text(font: data.meta.headingFonts, size: size, weight: "bold", fill: sb-tc)[#name]))
      }
      if c.headline != "" {
        v(3pt)
        text(size: 0.94em, fill: sb-mc, weight: "medium")[#c.headline]
      }
      v(cfg.sectionGapPt * 1.1 * 1pt)
    }
    for sec in rail-secs {
      block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
        sb-heading(sec.title)
        render-section-body(
          sec,
          data,
          skills-style: "stacked",
          stacked-links: true,
          text-color: sb-tc,
          muted-color: sb-mc,
          accent-color: sb-tc,
        )
      })
    }
  })

  let main-col = pad(..main-pad, {
    if cfg.headerStyle != "auto" {
      render-override-header(data, cfg.headerStyle, show-contact: false, show-photo: false, bleed: false)
    }
    for sec in main-secs {
      block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
        main-heading(sec.title)
        render-section-body(sec, data, skills-style: "inline", stacked-links: false)
      })
    }
  })

  if right-mode {
    grid(columns: (1fr, 32%), column-gutter: 0pt, main-col, sidebar-col)
  } else {
    grid(columns: (32%, 1fr), column-gutter: 0pt, sidebar-col, main-col)
  }
}
"#;

// 6. ACADEMIC — Classic centered scholarly CV with double rules and multi-page-friendly density.
const ACADEMIC_TYP: &str = r#"
#import "/common.typ": *
#let data = load-cv()
#let cfg = data.design
#let ac = rgb(cfg.accentColor)
#let tc = rgb(cfg.textColor)
#let mc = rgb(cfg.mutedColor)

#show: apply-doc-setup.with(data)
#set page(paper: cfg.paper, margin: cfg.marginMm * 1mm)
#set text(font: data.meta.bodyFonts, size: cfg.fontSizePt * 1pt, fill: tc)

#let sec-heading(title) = {
  let hs = cfg.fontSizePt * cfg.headingScale * 0.94 * 1pt
  block(sticky: true, above: 0pt, below: 6pt, width: 100%, {
    align(center, fitted(title, hs, (title, hs) => heading(level: 2, outlined: false, text(font: data.meta.headingFonts, size: hs, weight: "bold", fill: tc, tracking: 0.12em)[#upper(title)])))
    v(-0.5pt)
    line(length: 100%, stroke: 0.6pt + ac)
  })
}

#let is-two-col = cfg.columns == "two-left" or cfg.columns == "two-right"

#if cfg.headerStyle != "auto" {
  render-override-header(data, cfg.headerStyle, show-contact: not is-two-col)
} else {
  let c = data.content.contact
  let name-size = cfg.fontSizePt * cfg.headingScale * 1.95 * 1pt
  block(width: 100%, above: 0pt, below: cfg.sectionGapPt * 1.05 * 1pt, {
    align(center, {
      if data.meta.hasPhoto {
        render-photo(data, size: 52pt, radius: 26pt, stroke-color: ac)
        v(5pt)
      }
      if c.fullName != "" {
        heading(level: 1, outlined: false, text(font: data.meta.headingFonts, size: name-size, weight: "bold", fill: tc, tracking: 0.03em)[#c.fullName])
      }
      if c.headline != "" {
        v(2pt)
        text(size: 1.04em, style: "italic", fill: mc)[#c.headline]
      }
      if not is-two-col {
        let cl = render-contact-inline(data, sep: "  |  ", color: mc, size: 0.88em)
        if cl != none {
          v(5pt)
          cl
        }
      }
    })
    v(7pt)
    line(length: 100%, stroke: 1.2pt + tc)
    v(-0.5pt)
    line(length: 100%, stroke: 0.45pt + tc)
  })
}

#if cfg.columns == "two-left" {
  render-two-col-body(data, left-rail: true, heading-fn: sec-heading, rail-width: 28%, divider: true, skills-style: "stacked", bullet-marker: "–")
} else if cfg.columns == "two-right" {
  render-two-col-body(data, left-rail: false, heading-fn: sec-heading, rail-width: 28%, divider: true, skills-style: "stacked", bullet-marker: "–")
} else {
  for sec in non-contact-sections(data) {
    block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
      sec-heading(sec.title)
      render-section-body(sec, data, skills-style: "inline", bullet-marker: "–")
    })
  }
}
"#;

// 7. MONOSPACE — Technical engineering specification style with framed metadata header, bracketed tags, and tabular dates.
const MONOSPACE_TYP: &str = r#"
#import "/common.typ": *
#let data = load-cv()
#let cfg = data.design
#let ac = rgb(cfg.accentColor)
#let tc = rgb(cfg.textColor)
#let mc = rgb(cfg.mutedColor)
#let bd = rgb(data.meta.borderColor)

#show: apply-doc-setup.with(data)
#set page(paper: cfg.paper, margin: cfg.marginMm * 1mm)
#set text(font: data.meta.bodyFonts, size: cfg.fontSizePt * 1pt, fill: tc, number-width: "tabular")

#let sec-heading(title, num: none) = {
  let hs = cfg.fontSizePt * cfg.headingScale * 0.9 * 1pt
  let prefix = if num != none { if num < 10 { "0" + str(num) + " // " } else { str(num) + " // " } } else { "// " }
  block(sticky: true, above: 0pt, below: 6pt, width: 100%, {
    heading(level: 2, outlined: false, {
      text(font: data.meta.headingFonts, size: hs, weight: "bold", fill: ac)[#prefix]
      text(font: data.meta.headingFonts, size: hs, weight: "bold", fill: tc, tracking: 0.06em)[#upper(title)]
    })
    v(-0.5pt)
    line(length: 100%, stroke: (paint: bd, thickness: 0.6pt, dash: "densely-dashed"))
  })
}

#let is-two-col = cfg.columns == "two-left" or cfg.columns == "two-right"

#if cfg.headerStyle != "auto" {
  render-override-header(data, cfg.headerStyle, show-contact: not is-two-col)
} else {
  let c = data.content.contact
  let name-size = cfg.fontSizePt * cfg.headingScale * 1.7 * 1pt
  block(
    width: 100%,
    above: 0pt,
    below: cfg.sectionGapPt * 1pt,
    fill: rgb(data.meta.lightSurface),
    stroke: 1pt + tc,
    inset: 10pt,
    {
      grid(
        columns: if data.meta.hasPhoto { (1fr, auto) } else { (1fr,) },
        column-gutter: 12pt,
        align: (left + horizon, right + horizon),
        {
          if c.fullName != "" {
            heading(level: 1, outlined: false, text(font: data.meta.headingFonts, size: name-size, weight: "bold", fill: tc)[#c.fullName])
          }
          if c.headline != "" {
            v(2pt)
            text(size: 0.96em, fill: ac, weight: "semibold")[#("> " + c.headline)]
          }
          if not is-two-col {
            let cl = render-contact-inline(data, sep: "  |  ", color: mc, size: 0.84em)
            if cl != none {
              v(5pt)
              cl
            }
          }
        },
        ..(if data.meta.hasPhoto { (render-photo(data, size: 48pt, radius: 0pt, stroke-color: tc),) } else { () }),
      )
    },
  )
}

#if cfg.columns == "two-left" {
  render-two-col-body(data, left-rail: true, heading-fn: t => sec-heading(t), rail-width: 31%, divider: true, skills-style: "brackets", date-pill: true, bullet-marker: ">")
} else if cfg.columns == "two-right" {
  render-two-col-body(data, left-rail: false, heading-fn: t => sec-heading(t), rail-width: 31%, divider: true, skills-style: "brackets", date-pill: true, bullet-marker: ">")
} else {
  let secs = non-contact-sections(data)
  for (idx, sec) in secs.enumerate() {
    block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
      sec-heading(sec.title, num: idx + 1)
      render-section-body(sec, data, skills-style: "brackets", date-pill: true, bullet-marker: ">")
    })
  }
}
"#;

// 8. SPLIT — Modern 68% left main narrative + 32% right metadata rail with accent callout headers.
const SPLIT_TYP: &str = r#"
#import "/common.typ": *
#let data = load-cv()
#let cfg = data.design
#let ac = rgb(cfg.accentColor)
#let tc = rgb(cfg.textColor)
#let mc = rgb(cfg.mutedColor)

#show: apply-doc-setup.with(data)
#set page(paper: cfg.paper, margin: cfg.marginMm * 1mm)
#set text(font: data.meta.bodyFonts, size: cfg.fontSizePt * 1pt, fill: tc)

#let main-heading(title) = {
  let hs = cfg.fontSizePt * cfg.headingScale * 0.96 * 1pt
  block(sticky: true, above: 0pt, below: 6pt, width: 100%, {
    fitted(title, hs, (title, hs) => heading(level: 2, outlined: false, text(font: data.meta.headingFonts, size: hs, weight: "bold", fill: tc)[#title]))
    v(-0.5pt)
    line(length: 100%, stroke: 0.7pt + rgb(data.meta.borderColor))
  })
}

#let rail-heading(title) = {
  let hs = cfg.fontSizePt * cfg.headingScale * 0.86 * 1pt
  block(sticky: true, above: 0pt, below: 6pt, width: 100%, {
    block(
      width: 100%,
      fill: rgb(data.meta.accentTint),
      stroke: (top: 1.8pt + ac),
      inset: (x: 6pt, y: 3.5pt),
      fitted(title, hs, (title, hs) => heading(level: 2, outlined: false, text(font: data.meta.headingFonts, size: hs, weight: "bold", fill: ac, tracking: 0.06em)[#upper(title)])),
    )
  })
}

#let single-mode = cfg.columns == "single"

#if cfg.headerStyle != "auto" {
  render-override-header(data, cfg.headerStyle, show-contact: single-mode)
} else {
  let c = data.content.contact
  let name-size = cfg.fontSizePt * cfg.headingScale * 1.95 * 1pt
  block(width: 100%, above: 0pt, below: cfg.sectionGapPt * 1.05 * 1pt, {
    grid(
      columns: if data.meta.hasPhoto { (1fr, auto) } else { (1fr,) },
      column-gutter: 12pt,
      align: (left + horizon, right + horizon),
      {
        if c.fullName != "" {
          heading(level: 1, outlined: false, text(font: data.meta.headingFonts, size: name-size, weight: "bold", fill: tc)[#c.fullName])
        }
        if c.headline != "" {
          v(2pt)
          text(size: 1.06em, fill: ac, weight: "semibold")[#c.headline]
        }
        if single-mode {
          let cl = render-contact-inline(data, color: mc)
          if cl != none {
            v(5pt)
            cl
          }
        }
      },
      ..(if data.meta.hasPhoto { (render-photo(data, size: 52pt, radius: 8pt, stroke-color: ac),) } else { () }),
    )
    v(7pt)
    line(length: 100%, stroke: 1.5pt + ac)
  })
}

#if single-mode {
  for sec in non-contact-sections(data) {
    block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
      main-heading(sec.title)
      render-section-body(sec, data, skills-style: "pills")
    })
  }
} else {
  let left-rail = cfg.columns == "two-left"
  let rail = rail-sections(data)
  let main = main-sections(data)
  let bd = rgb(data.meta.borderColor)
  let rail-col = {
    for sec in rail {
      block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
        rail-heading(sec.title)
        render-section-body(sec, data, skills-style: "pills", stacked-links: true)
      })
    }
  }
  let main-col = {
    for sec in main {
      block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
        main-heading(sec.title)
        render-section-body(sec, data, skills-style: "inline", stacked-links: false)
      })
    }
  }
  if left-rail {
    grid(
      columns: (32%, 1fr),
      column-gutter: 16pt,
      stroke: (x, y) => if x == 0 { (right: 0.7pt + bd) },
      inset: (x, y) => if x == 0 { (right: 12pt) } else { (left: 4pt) },
      rail-col,
      main-col,
    )
  } else {
    grid(
      columns: (1fr, 32%),
      column-gutter: 16pt,
      stroke: (x, y) => if x == 1 { (left: 0.7pt + bd) },
      inset: (x, y) => if x == 1 { (left: 12pt) } else { (right: 4pt) },
      main-col,
      rail-col,
    )
  }
}
"#;

// 9. MINIMAL — Airy generous whitespace, pure typographic scale & weight hierarchy, zero heavy borders or background boxes.
const MINIMAL_TYP: &str = r#"
#import "/common.typ": *
#let data = load-cv()
#let cfg = data.design
#let ac = rgb(cfg.accentColor)
#let tc = rgb(cfg.textColor)
#let mc = rgb(cfg.mutedColor)

#show: apply-doc-setup.with(data)
#set page(paper: cfg.paper, margin: (cfg.marginMm + 3.0) * 1mm)
#set text(font: data.meta.bodyFonts, size: cfg.fontSizePt * 1pt, fill: tc)
#set par(leading: 0.36em, spacing: 0.36em)

#let sec-heading(title) = {
  let hs = cfg.fontSizePt * cfg.headingScale * 0.85 * 1pt
  block(sticky: true, above: 0pt, below: 7pt, width: 100%, {
    fitted(title, hs, (title, hs) => heading(level: 2, outlined: false, text(font: data.meta.headingFonts, size: hs, weight: "semibold", fill: mc, tracking: 0.14em)[#upper(title)]))
  })
}

#let is-two-col = cfg.columns == "two-left" or cfg.columns == "two-right"
#let hdr = if cfg.headerStyle == "auto" { "minimal" } else { cfg.headerStyle }
#render-override-header(data, hdr, show-contact: not is-two-col)

#if cfg.columns == "two-left" {
  render-two-col-body(data, left-rail: true, heading-fn: sec-heading, rail-width: 28%, divider: false, skills-style: "stacked", bullet-marker: "–")
} else if cfg.columns == "two-right" {
  render-two-col-body(data, left-rail: false, heading-fn: sec-heading, rail-width: 28%, divider: false, skills-style: "stacked", bullet-marker: "–")
} else {
  for sec in non-contact-sections(data) {
    block(above: 0pt, below: cfg.sectionGapPt * 1.25 * 1pt, width: 100%, {
      sec-heading(sec.title)
      render-section-body(sec, data, skills-style: "inline", bullet-marker: "–")
    })
  }
}
"#;

// 10. TIMELINE — Chronological spine layout with left date rail, continuous vertical track line, and geometric node markers.
const TIMELINE_TYP: &str = r#"
#import "/common.typ": *
#let data = load-cv()
#let cfg = data.design
#let ac = rgb(cfg.accentColor)
#let tc = rgb(cfg.textColor)
#let mc = rgb(cfg.mutedColor)
#let soft-bd = rgb(data.meta.accentSoftBorder)

#show: apply-doc-setup.with(data)
#set page(paper: cfg.paper, margin: cfg.marginMm * 1mm)
#set text(font: data.meta.bodyFonts, size: cfg.fontSizePt * 1pt, fill: tc)

#let sec-heading(title) = {
  let hs = cfg.fontSizePt * cfg.headingScale * 0.94 * 1pt
  block(sticky: true, above: 0pt, below: 7pt, width: 100%, {
    grid(
      columns: (8pt, auto),
      column-gutter: 6pt,
      align: (center + horizon, left + horizon),
      rect(width: 6pt, height: 6pt, fill: ac, radius: 1pt),
      fitted(title, hs, (title, hs) => heading(level: 2, outlined: false, text(font: data.meta.headingFonts, size: hs, weight: "bold", fill: tc, tracking: 0.06em)[#upper(title)])),
    )
  })
}

#let render-timeline-items(items) = {
  let title-size = cfg.fontSizePt * (0.98 + (cfg.headingScale - 1.0) * 0.25) * 1pt
  let gap = cfg.itemGapPt * 1pt
  grid(
    columns: (21%, 1fr),
    column-gutter: 0pt,
    stroke: (x, y) => if x == 1 { (left: 1.2pt + soft-bd) },
    inset: (x, y) => if x == 0 {
      (right: 10pt, bottom: gap)
    } else {
      (left: 13pt, bottom: gap)
    },
    ..items.map(item => (
      grid.cell(breakable: is-long(item), align(right + top, {
        if item.date != "" {
          text(size: 0.84em, weight: "semibold", fill: ac)[#item.date]
        }
        if item.location != "" {
          if item.date != "" { linebreak() }
          text(size: 0.8em, fill: mc)[#item.location]
        }
      })),
      grid.cell(breakable: is-long(item), {
        place(
          left + top,
          dx: -17.1pt,
          dy: 2.5pt,
          circle(radius: 3.5pt, fill: ac, stroke: 1.5pt + white),
        )
        block(sticky: true, above: 0pt, below: if item.description != "" or item.bullets.len() > 0 { 2.5pt } else { 0pt }, {
          if item.title != "" {
            text(font: data.meta.headingFonts, size: title-size, weight: "bold", fill: tc)[
              #if item.url != "" { link(item.url)[#item.title] } else { item.title }
            ]
          }
          if item.subtitle != "" {
            if item.title != "" { linebreak() }
            text(size: 0.92em, fill: mc, style: "italic")[#item.subtitle]
          }
        })
        if item.description != "" {
          block(above: 0pt, below: if item.bullets.len() > 0 { 2pt } else { 0pt }, text(fill: tc)[#item.description])
        }
        if item.title == "" { render-link-line(item, ac, mc) }
        render-bullets(item.bullets, marker: "•", marker-color: ac, text-color: tc)
      }),
    )).flatten(),
  )
}

#let is-two-col = cfg.columns == "two-left" or cfg.columns == "two-right"

#if cfg.headerStyle != "auto" {
  render-override-header(data, cfg.headerStyle, show-contact: not is-two-col)
} else {
  let c = data.content.contact
  let name-size = cfg.fontSizePt * cfg.headingScale * 1.88 * 1pt
  block(
    width: 100%,
    above: 0pt,
    below: cfg.sectionGapPt * 1.1 * 1pt,
    stroke: (left: 3.5pt + ac),
    inset: (left: 11pt, y: 2pt),
    {
      grid(
        columns: if data.meta.hasPhoto { (1fr, auto) } else { (1fr,) },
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
          if not is-two-col {
            let cl = render-contact-inline(data, color: mc)
            if cl != none {
              v(5pt)
              cl
            }
          }
        },
        ..(if data.meta.hasPhoto { (render-photo(data, size: 50pt, radius: 25pt, stroke-color: ac),) } else { () }),
      )
    },
  )
}

#if cfg.columns == "two-left" {
  render-two-col-body(data, left-rail: true, heading-fn: sec-heading, rail-width: 29%, divider: true, skills-style: "pills")
} else if cfg.columns == "two-right" {
  render-two-col-body(data, left-rail: false, heading-fn: sec-heading, rail-width: 29%, divider: true, skills-style: "pills")
} else {
  for sec in non-contact-sections(data) {
    block(above: 0pt, below: cfg.sectionGapPt * 1pt, width: 100%, {
      sec-heading(sec.title)
      let use-timeline = (sec.kind == "experience" or sec.kind == "education" or sec.kind == "projects" or sec.kind == "custom") and sec.items.len() > 0
      if use-timeline {
        if sec.text != "" {
          block(above: 0pt, below: 6pt, text(fill: tc)[#sec.text])
        }
        render-timeline-items(sec.items)
      } else {
        render-section-body(sec, data, skills-style: "pills")
      }
    })
  }
}
"#;

// 11. COMPACT — High-density executive layout with split header bar, left-accent section strips, and compact two-column skills/languages.
const COMPACT_TYP: &str = r#"
#import "/common.typ": *
#let data = load-cv()
#let cfg = data.design
#let ac = rgb(cfg.accentColor)
#let tc = rgb(cfg.textColor)
#let mc = rgb(cfg.mutedColor)

#show: apply-doc-setup.with(data)
#set page(paper: cfg.paper, margin: calc.max(8.0, cfg.marginMm - 2.0) * 1mm)
#set text(font: data.meta.bodyFonts, size: cfg.fontSizePt * 0.96 * 1pt, fill: tc)
#set par(leading: 0.16em, spacing: 0.16em)

#let sec-heading(title) = {
  let hs = cfg.fontSizePt * cfg.headingScale * 0.88 * 1pt
  block(sticky: true, above: 0pt, below: 5pt, width: 100%, {
    block(
      width: 100%,
      fill: rgb(data.meta.accentTint),
      stroke: (left: 3pt + ac),
      inset: (x: 6pt, y: 3pt),
      fitted(title, hs, (title, hs) => heading(level: 2, outlined: false, text(font: data.meta.headingFonts, size: hs, weight: "bold", fill: tc, tracking: 0.06em)[#upper(title)])),
    )
  })
}

#let is-two-col = cfg.columns == "two-left" or cfg.columns == "two-right"
#let hdr = if cfg.headerStyle == "auto" { "split" } else { cfg.headerStyle }
#render-override-header(data, hdr, show-contact: not is-two-col)

#if cfg.columns == "two-left" {
  render-two-col-body(data, left-rail: true, heading-fn: sec-heading, rail-width: 30%, divider: true, skills-style: "stacked", compact: true)
} else if cfg.columns == "two-right" {
  render-two-col-body(data, left-rail: false, heading-fn: sec-heading, rail-width: 30%, divider: true, skills-style: "stacked", compact: true)
} else {
  for sec in non-contact-sections(data) {
    block(above: 0pt, below: cfg.sectionGapPt * 0.78 * 1pt, width: 100%, {
      sec-heading(sec.title)
      render-section-body(sec, data, skills-style: "grid2", compact: true)
    })
  }
}
"#;

// 12. HEADLINE — Bold oversized display name header with thick horizontal accent bar, full-width contact strip, and structured divider blocks.
const HEADLINE_TYP: &str = r#"
#import "/common.typ": *
#let data = load-cv()
#let cfg = data.design
#let ac = rgb(cfg.accentColor)
#let tc = rgb(cfg.textColor)
#let mc = rgb(cfg.mutedColor)
#let bd = rgb(data.meta.borderColor)

#show: apply-doc-setup.with(data)
#set page(paper: cfg.paper, margin: cfg.marginMm * 1mm)
#set text(font: data.meta.bodyFonts, size: cfg.fontSizePt * 1pt, fill: tc)

#let sec-heading(title) = {
  let hs = cfg.fontSizePt * cfg.headingScale * 1.02 * 1pt
  block(sticky: true, above: 0pt, below: 6pt, width: 100%, {
    fitted(title, hs, (title, hs) => heading(level: 2, outlined: false, text(font: data.meta.headingFonts, size: hs, weight: "extrabold", fill: tc, tracking: 0.02em)[#upper(title)]))
    v(-0.5pt)
    line(length: 34pt, stroke: 2.2pt + ac)
  })
}

#let is-two-col = cfg.columns == "two-left" or cfg.columns == "two-right"

#if cfg.headerStyle != "auto" {
  render-override-header(data, cfg.headerStyle, show-contact: not is-two-col)
} else {
  let c = data.content.contact
  let name-size = cfg.fontSizePt * cfg.headingScale * 2.45 * 1pt
  block(width: 100%, above: 0pt, below: cfg.sectionGapPt * 1.1 * 1pt, {
    grid(
      columns: if data.meta.hasPhoto { (1fr, auto) } else { (1fr,) },
      column-gutter: 14pt,
      align: (left + bottom, right + bottom),
      {
        if c.fullName != "" {
          heading(level: 1, outlined: false, text(font: data.meta.headingFonts, size: name-size, weight: "extrabold", fill: tc, tracking: -0.025em)[#c.fullName])
        }
        v(5pt)
        line(length: 52pt, stroke: 4pt + ac)
        if c.headline != "" {
          v(5pt)
          text(size: 1.08em, weight: "medium", fill: mc)[#c.headline]
        }
      },
      ..(if data.meta.hasPhoto { (render-photo(data, size: 58pt, radius: 4pt, stroke-color: tc),) } else { () }),
    )
    if not is-two-col {
      let cl = render-contact-inline(data, sep: "   •   ", color: tc, size: 0.86em)
      if cl != none {
        v(8pt)
        block(
          width: 100%,
          stroke: (top: 0.75pt + bd, bottom: 0.75pt + bd),
          inset: (y: 5pt),
          cl,
        )
      }
    }
  })
}

#if cfg.columns == "two-left" {
  render-two-col-body(data, left-rail: true, heading-fn: sec-heading, rail-width: 30%, divider: true, skills-style: "pills")
} else if cfg.columns == "two-right" {
  render-two-col-body(data, left-rail: false, heading-fn: sec-heading, rail-width: 30%, divider: true, skills-style: "pills")
} else {
  for sec in non-contact-sections(data) {
    block(above: 0pt, below: cfg.sectionGapPt * 1.05 * 1pt, width: 100%, {
      sec-heading(sec.title)
      render-section-body(sec, data, skills-style: "pills")
    })
  }
}
"#;
