<p align="center">
  <img src="assets/duck.png" width="120" alt="DuckCV's yellow duck wearing sunglasses">
</p>

<h1 align="center">DuckCV</h1>

<p align="center">Design your own CV. Completely free.</p>
<p align="center"><a href="https://shrek696.github.io/DuckCV-2/"><strong>Open DuckCV</strong></a></p>

![The start page with 12 CV templates](docs/screenshots/start.png)

DuckCV is a CV editor that runs in your browser. You see the real pages while you write, and you download a PDF with text that can be selected and searched. There is no account and no watermark, and your text never leaves your device.

## How to use it

1. **Choose a template.** Start with example text or an empty CV.
2. **Write your CV.** Add, hide, rename and move sections.
3. **Change the design.** Pick fonts, colors, columns, margins and spacing. Your text stays the same.
4. **Download the PDF.** You can also save a file and continue later on another device.

![The editor: text on the left, the page in the middle, design on the right](docs/screenshots/editor.png)

## What you get

|                        |                                                                                  |
| ---------------------- | -------------------------------------------------------------------------------- |
| **12 templates**       | Single column, side column, timeline, grid and more. You can switch at any time. |
| **30 fonts included**  | Search about 2,200 more open fonts, or use your own TTF or OTF file.             |
| **A4 and US Letter**   | You get a warning when a new page starts.                                        |
| **Undo and redo**      | For everything you do, up to 100 steps.                                          |
| **Readability checks** | Warnings for weak contrast and very small text.                                  |
| **Keyboard support**   | The whole editor works without a mouse.                                          |

<p align="center">
  <img src="docs/screenshots/fonts.png" width="70%" alt="Choosing a font for headings">
  <img src="docs/screenshots/phone.png" width="20%" alt="The preview on a phone">
</p>

## The design agent

Write a wish such as _"airy and classic, dark green"_ or _"luftig och klassisk, mörkgrön"_, and get three designs of your own CV to choose from.

![Three suggested designs in the right panel](docs/screenshots/agent.png)

The agent is a small AI model, [Qwen3.5 0.8B](https://huggingface.co/onnx-community/Qwen3.5-0.8B-ONNX-OPT), that runs on your own graphics card. It is optional:

- Nothing is downloaded until you press **Download model**. It is about 600 MB, from huggingface.co.
- The model sees your wish and the list of design choices. It never sees your CV.
- It can only choose between fixed design options, so it cannot write or change your text.
- It needs a browser with WebGPU, such as Chrome or Edge on a computer. Without it, everything else still works.

## Privacy

Your CV and photo are never sent anywhere. There are no accounts, ads, cookies or analytics. Your browser only contacts other servers in these cases:

| What          | From                          | When                                   |
| ------------- | ----------------------------- | -------------------------------------- |
| The website   | GitHub Pages                  | When you open DuckCV                   |
| An extra font | cdn.jsdelivr.net (Fontsource) | When you press Download next to a font |
| The AI model  | huggingface.co                | When you press Download model          |

These servers see your IP address and which file you asked for, as with any website. They never get your CV.

Your work is saved in your browser. **Delete everything** removes the CV, photo, fonts and AI model from it. Use it when you are done on a shared computer.

## Good to know

- The first visit downloads about 10 MB for the layout engine.
- DuckCV is made for computers. It works on phones, but the screen is small.
- Clearing your browser data also clears your CV. Use **Save file** for a backup.
- If you edit in two tabs at once, the last change wins.
- PDFs are marked as English, also when the CV is in another language. Screen readers may use the wrong voice.
- The agent is a very small model. It sometimes misunderstands a wish, so look at all three designs.
- Only upload fonts you have the right to use.
- A good-looking CV helps people read it. It does not promise you a job.

## Run it on your computer

You need [Node.js](https://nodejs.org/) 24 or later, [Rust](https://rustup.rs/) 1.100.1 with the `wasm32-unknown-unknown` target, and [wasm-bindgen](https://github.com/wasm-bindgen/wasm-bindgen/releases/tag/0.2.130) 0.2.130.

```sh
git clone https://github.com/Shrek696/DuckCV-2.git
cd DuckCV-2
npm ci --ignore-scripts
npm run build
npm start -- dist
```

Then open the address shown in the terminal.

To run the tests:

```sh
npx playwright install chromium
cargo test --locked
npm test
```

`node tests/browser/real-model.js` tests the agent with the real model. It needs WebGPU and downloads about 600 MB.

## How it is built

The pages are laid out by [Typst](https://github.com/typst/typst), compiled from Rust to WebAssembly. The preview and the PDF come from the same layout, so they always match. The interface is plain HTML, CSS and JavaScript without a framework.

| Folder     | What is in it                                                               |
| ---------- | --------------------------------------------------------------------------- |
| `src/`     | Layout engine, file checks and the 12 templates (Rust and Typst)            |
| `web/`     | The website: editor, storage, fonts and the design agent                    |
| `tests/`   | Tests for the engine, the license rules and the full site in a real browser |
| `scripts/` | Build, license list, template pictures and a local server                   |

DuckCV was built with AI tools, including Claude and Gemini. The person in the example CV is invented.

## Security

Found a security or privacy problem? Please [report it privately](SECURITY.md).

## License

DuckCV's own code and templates use the [MIT License](LICENSE). Fonts, libraries and the AI model have their own open licenses, all listed in [THIRD_PARTY.md](THIRD_PARTY.md). The CVs you make are yours.

There is also [another version of DuckCV](https://github.com/Shrek696/DuckCV), built separately from the same idea. The two do not share saved CVs. DuckCV is a sibling of [DuckPDF](https://github.com/Shrek696/DuckPDF), free PDF tools that also run in your browser.
