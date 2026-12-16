# SahiScan | सही स्कैन

SahiScan is an MCA semester project that checks photographed package labels against implemented Legal Metrology rules. Tesseract reads the label, the extractor identifies declarations, and deterministic rules produce findings for an inspector to verify.

## Run locally in PowerShell

Use a current Node.js 22 LTS installation, npm, a reachable MongoDB database and a Cloudinary account for live image storage and report delivery. Start both terminals at the repository root.

**Backend** — install dependencies and prepare the local configuration:

~~~powershell
Set-Location Backend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
~~~

Fill in the local file before starting. Required names for the full scan flow are `MONGODB_URI`, `JWT_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`. For optional settings see [the backend template](Backend/.env.example). The standalone Gemini experiment has separate settings.

~~~powershell
# On a fresh development database, populate the project's rule definitions once.
npm run seed:rules
npm run dev
~~~

**Frontend** — in the second terminal:

~~~powershell
Set-Location Frontend
npm ci
npm run dev
~~~

Open the local URL printed by Vite. The default backend health endpoint is `http://localhost:5000/api/health`.

## Stack and five screens

This branch (`task/extraction-report-fix`) includes all five screens. The separate `demo/auth-scan` build shows only Auth, Scan and Result.

React, Vite and Tailwind provide the UI. Express, Mongoose and MongoDB handle authentication, scan records and rule data. Tesseract.js provides English/Hindi OCR. PDFKit and docx generate reports.

| Screen | Route | Purpose |
|---|---|---|
| Auth | /auth | Register or sign in |
| Scan | /scan | Submit label panels and run the readability gate, extraction and rule checks |
| Result | /scan/:id/result | Inspect evidence, field statuses, reasons and report downloads |
| History | /history | Browse accessible scans; search and filter the current page |
| Admin dashboard | /admin/dashboard | View scan totals, compliance rate, violations by field and recent scan volume |

## Interpreting results

The scan pipeline uses Tesseract. Gemini is a standalone experiment and does not participate in scans.

- OCR can miss declarations or misread digits (for example, 94g as 949g). Check the photo even when a field passes.
- Missing declarations and low readability require review. Neither alone establishes a violation.
- The gate checks for readable text. `isLabel` remains unknown, and the result is advisory.
- Numeral height (Rule 7) is not assessed; it needs physical measurement.
  This applies to the displayed inspection and exports. The engine still computes an estimate that may affect the stored verdict.
- Use JPEG or PNG. The scan API does not support WebP.
- The first PDF export can fail. Retry once and record any recurring error.

See [current verification and limits](STATUS.md).
