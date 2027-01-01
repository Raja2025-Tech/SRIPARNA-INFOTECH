# Vendored libraries (Digital Tools)

All run in the visitor's browser; nothing is uploaded. Loaded only on the tool pages that need them.

| File | Library | Version | Licence | Used by |
|---|---|---|---|---|
| `qrcode.min.js` | qrcode-generator | 1.4.4 | MIT | QR generator, visiting card |
| `pdf-lib.min.js` | pdf-lib | 1.17.1 | MIT | PDF tools, Sign PDF, passport sheet, scanner |
| `pdfjs/` | pdf.js (pdfjs-dist) | 4.10.38 | Apache-2.0 | PDF tools, PDF to image / Word, Sign PDF |
| `qpdf/` | qpdf-wasm (qpdf compiled to WebAssembly) | 0.3.1 | wrapper ISC, qpdf Apache-2.0 | PDF Password Remover, Protect PDF |
| `heic2any.min.js` | heic2any (libheif) | 0.0.4 | MIT (libheif LGPL-3.0) | HEIC to JPG |
| `selfie/` | @mediapipe/selfie_segmentation | 0.1.1675465747 | Apache-2.0 | Passport photo, background remover |
| `jsbarcode.min.js` | JsBarcode | 3.11.6 | MIT | Barcode generator |
| `peerjs.min.js` | PeerJS | 1.5.5 | MIT | Phone to PC Transfer (the public PeerJS server only introduces the two devices; files go device to device over WebRTC) |
| `oui-lite.json` | MAC maker list built from oui-data (IEEE registry), trimmed to makers seen in homes and shops, with a device-type hint | oui-data 1.1 | BSD-2-Clause | IP Scanner |

| `ocr/` | Tesseract.js (engine, worker, LSTM cores) + language data eng, ben, hin (`4.0.0_best_int`) | tesseract.js 5.1.1, core 5.1.1 | Apache-2.0 (tessdata Apache-2.0) | Image to Text, PDF to Word (scanned pages) |
| `sigfonts/` | Great Vibes, Allura, Dancing Script, Alex Brush, Mr Dafoe, Sacramento (latin, 400) via @fontsource | — | SIL OFL 1.1 (`OFL.txt`) | Signature Maker, Sign PDF |
| `cardfonts/` | Noto Serif Bengali 700, Noto Serif Devanagari 700 via @fontsource | — | SIL OFL 1.1 (`OFL.txt`) | Greeting Card titles |
| `three/three-lite.min.js` | three.js, only the classes we use (entry and build command: `.github/scripts/3d/three-lite.js`) | 0.170.0 | MIT | Homepage repair story (not a tool; left out of the tools' offline cache) |

Update by downloading the same package version from npm and replacing the files; keep the file names, since the tool scripts load them by path.
