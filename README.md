# PaperKit — PDF Studio

Complete local project for PaperKit, including all 15 PDF tools, including Unlock PDF and the Visual PDF Editor. All processing libraries are included in the folder. No API keys, database, backend processing service, CDN, or dependency download is required.

## Run on Windows using Node.js (recommended)

1. Extract the ZIP archive.
2. Open the extracted **PaperKit** folder in VS Code.
3. Open a terminal in that folder. Node.js 20+ is recommended.
4. Run:

```bash
npm start
```

5. Open **http://localhost:8000** in Chrome, Edge or Firefox.

If PowerShell blocks npm.ps1, run `npm.cmd start` or `node server.cjs` instead. You can also double-click `start.bat`. Press Ctrl+C in the terminal to stop the server.

## Run using Python instead

If you have Python 3 but not Node.js:

```bash
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open http://localhost:8000. On Windows, `py -m http.server 8000 --bind 127.0.0.1 --directory dist` works as well.

Do not open index.html by double-clicking it; the app uses JavaScript modules, web workers and WebAssembly that are intended to run through a local HTTP server.

## Project structure

```text
PaperKit/
├── package.json
├── server.cjs             Local static web server
├── start.bat              Windows launcher
├── README.md
├── dist/
│   ├── index.html         HTML user interface
│   ├── styles.css          Responsive design
│   ├── app.js              UI logic and file workflow
│   ├── toolkit.mjs         PDF processing functions
│   ├── editor.mjs          Interactive visual PDF editor
│   ├── editor-engine.mjs   Vector PDF edit export
│   ├── editor.css          Editor interface styles
│   ├── unlock-worker.js    Password decryption worker
│   ├── favicon.svg
│   └── vendor/             Bundled PDF-lib, PDF.js, JSZip and QPDF/WASM
└── tests/
    ├── engine.mjs          PDF operation tests
    ├── unlock.mjs          Encrypted PDF integration tests
    └── editor.mjs          Visual PDF editor export tests
```

## Tools

Merge, split, compress, images to PDF, PDF to images, remove pages, reorder pages, rotate, watermark, page numbers, extract text, text to PDF, unlock PDF, edit metadata, and edit PDF visually. Unlock PDF requires the existing password; it is not a password cracker. Use it only for files you are authorized to modify.

PDF compression rasterizes pages and may lose text, links, forms or accessibility information. OCR and Microsoft Office conversion are not included. The site allows up to 100 MB of input files per task and works best in current desktop browsers.

## Visual PDF Editor

Choose **Edit PDF** from the tool catalog, then open a PDF. Use the page controls to navigate.

- Add text with a click; enter or revise it in the properties panel.
- Replace text by clicking an existing selectable text run or dragging a region, then entering its replacement. Adjust the cover color and font size.
- Insert JPG/PNG images; click to place or drag to size. Select an inserted image and adjust its width and height.
- Draw, highlight, outline, or visually cover regions. Select added objects to move them or change their style; delete an added object using the properties panel.
- Undo or redo actions and select **Download PDF** to export a new document.

The editor adds vector annotations to the original PDF. Replacement and cover tools do **not** securely remove underlying content; covered text can remain extractable. It does not directly edit arbitrary original PDF objects, provide OCR or reflow original paragraphs. Editing may invalidate digital signatures. The built-in fonts support Latin-alphabet text; use images for characters outside those fonts.

## Test

With Node.js 20+ run `npm test` from the project root. The tests use synthetic documents, cover core PDF tools, verify correct and incorrect passwords against encrypted sample PDFs, and check editor output including rotated pages.

## Privacy

The server only serves static files to localhost. Files and password input are processed in the browser; recent activity stores filenames, tool names and timestamps locally. No remote processing service is used. Third-party libraries and their respective license notices are bundled in `dist/vendor/`.
