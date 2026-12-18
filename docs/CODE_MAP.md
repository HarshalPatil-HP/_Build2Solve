# SahiScan | Viva ke liye short code map

**Ek scan ka flow** — React form → Express route → controller → scan service → readers → rules → MongoDB → Result.

## Frontend/src

| File | Kya karta hai |
|---|---|
| `main.jsx`, `routes/AppRouter.jsx` | App start aur URL ke hisaab se page load. |
| `context/AuthContext.jsx`, `routes/RequireRole.jsx` | Login state aur role ke hisaab se screen access. Backend bhi permission check karta hai. |
| `pages/scan/ScanPage.jsx` | Photos aur product details ko FormData mein pack karta hai. |
| `services/scanService.js`, `services/apiClient.js` | Axios se API request. Guest ke liye /api/scans/guest, login ke baad /api/scans. |
| `services/scanAdapter.js`, `components/scan/ScanResultCard.jsx` | Readings ko group karke value, evidence aur review reason dikhate hain. |
| `pages/shared/`, `pages/inspector/`, `pages/admin/` | History, complaints, inspection visits aur approvals. |

## Backend/src

| File | Kya karta hai |
|---|---|
| `server.js`, `app.js`, `config/db.js` | MongoDB connect, Express setup aur server start. |
| `routes/scan.route.js`, `middleware/`, `validators/` | Route select, permissions, Multer se image receive aur Joi se input check. |
| `controllers/scan.controller.js` | Request service ko deta hai aur response bhejta hai. |
| `services/scan.service.js` | OCR aur Gemini coordinate karta hai. Readability gate ke baad upload, analysis aur save. |
| `services/ocr.service.js`, `extraction.service.js`, `ocrRecovery.js` | Tesseract text padhta hai, regex fields nikalta hai, enhanced crops missing values dobara padhte hain. |
| `services/geminiExtractor.js`, `fieldCompare.js` | Gemini value aur printed quote deta hai. Comparison mein 94g aur 0.094 kg equal hain, 949g alag hai. |
| `services/ruleEngine.service.js`, `officerSignoff.js` | Engine OCR par rules lagata hai. Sign-off code evidence se display status nikalta hai. Green reading legal approval nahi hai. |
| `models/`, `config/cloudinary.js` | Mongoose schemas MongoDB records define karte hain. Photos Cloudinary mein, links aur findings Scan mein. |
| `services/auth.service.js`, `guestScan.js` | Password hash, login token, guest cookie aur scan claim. |
| `services/inspection.service.js`, `complaint.service.js`, `report.service.js` | Ek visit mein multiple scans, complaint tracking aur PDFKit / docx exports. |

**Example** — Packet par 24g printed hai. Agar OCR 24g aur Gemini 249g padhe, system disagreement dikhata hai. Inspector original photo check karta hai.
