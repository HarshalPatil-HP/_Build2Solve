# SahiScan | सही स्कैन

SahiScan is an MCA semester project that checks photographed package labels against implemented Legal Metrology rules. Tesseract reads the label, the extractor identifies declarations, and deterministic rules produce findings for an inspector to verify.

This branch shows Auth, Scan and Result only. History and Admin exist on `task/extraction-report-fix`. Set `DEMO_AUTH_SCAN_ONLY` to false in `Frontend/src/config/demoMode.js` to restore the five-screen UI. Use a consumer account for the demo.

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

## Stack and full-mode screens

React, Vite and Tailwind provide the UI. Express, Mongoose and MongoDB handle authentication, scan records and rule data. Tesseract.js provides English/Hindi OCR. PDFKit and docx generate reports.

| Screen | Route | Purpose |
|---|---|---|
| Auth | /auth | Register or sign in |
| Scan | /scan | Submit label panels and run the readability gate, extraction and rule checks |
| Result | /scan/:id/result | Inspect evidence, field statuses, reasons and report downloads |
| History | /history | Browse accessible scans; search and filter the current page |
| Admin dashboard | /admin/dashboard | View scan totals, compliance rate, violations by field and recent scan volume |

## Interpreting results

OCR can misread digits or miss a declaration. Unresolved findings need review. The readability gate checks readable text; `isLabel` remains unknown. Font height is an estimate that depends on the matched word and physical scale. Review the source image before relying on an automated result. Gemini extraction exists as a standalone module; the scan pipeline uses Tesseract. See [current verification and limits](STATUS.md).
