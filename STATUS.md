## Done and verified

- On `task/scan-brand-progress`, removed the “MCA semester project” header subtitle and moved the advisory sentence to the scan page only. Unresolved results use a green banner when at least three declarations pass; visible failures still take the red banner. `npm run lint` completed with existing warnings, `node scripts/verifyScanRendering.mjs` passed, and `npm run build` passed. Browser check UNTESTED.
- On `task/result-banner-progress`, a partial read now shows a green “N declarations passed” chip and an amber “M need attention” chip. The overall “Needs review” banner stays amber until all declarations are accounted for. Frontend `npm run lint` completed with existing warnings, `node scripts/verifyScanRendering.mjs` passed, and `npm run build` passed. Browser check UNTESTED.

- History now shows a separate green “Declarations read” indicator when the
  response says all Rule 6 declarations have been read. The stored overall
  verdict remains alongside it. Frontend offline history verification passed.

- Local OCR with seeded patterns and no cloud readers recovered 24 g, MRP 5.00
  and PKD 11DEC26 on the four Balaji panels in 28.6 s including panel OCR and
  recovery. This is a regression sample used during development. It does not
  measure general accuracy or end-to-end website latency. Samrat reads 10 kg.
  Backend npm run test:core and node scripts/verifyRecovery.js passed.
- Production build in local Edge showed zero horizontal page overflow on /,
  /try and /auth at 320, 360, 390, 768 and 1366 px. Live services, Docker and
  hosted performance for this change remain UNTESTED.

- Deployment checks on Node 22. Frontend lint, temporary production build and eight
  verify scripts passed. Backend test:core, verifyDeployment, verifyGuest, verifyReports,
  verifyGeminiPipeline, verifyWorkflow and verifyOcrSession passed offline.
  npm audit --omit=dev reported zero findings in both folders. Login and registration
  limits are process-local. See docs/SELF_HOST.md for readiness and proxy settings.
  Docker, live provider scans and public hosting remain UNTESTED for this revision.

- Four local Balaji panels via readPanels, sequential vs automatic parallel OCR
  took 36.498 s vs 26.363 s with identical output. End-to-end latency UNTESTED.
  Backend node scripts/verifyOcrSession.js passed ordering, concurrency and cleanup.
  node scripts/verifyGeminiPipeline.js passed the upload gate and original image checks.

- Backend npm run test:core and node scripts/verifyConfirm.js passed Net Qt.,
  MKT. BY and proprietary food fixtures. A bare 9258 still requires review.
  Fresh provider scans after this change are UNTESTED.
- Vite with localhost:3000 occupied selected localhost:3001. A local mock API
  received /api/health through the proxy. Frontend npm run build passed.

- [Friend's code map](docs/CODE_MAP.md). Removed unused Vite assets, starter README
  and two generators that overwrite active pages and routing. Photo fixtures stay local.
- Six fresh guest scans via the local website API and React adapter on 992e055.
  All six returned identical fields on reopen. Balaji read 6/6 then 5/6 (contact
  missing). Kurkure test2 + test3 read 2/6. Gits read 3/6. Browser clicks UNTESTED.
- Frontend npm run build and all eight verify scripts passed after cleanup.
  Backend npm run test:core and verifyRecovery, verifyConfirm, verifyGuest,
  verifyWorkflow, verifyGeminiPipeline and verifyReports passed offline.

- Replayed the saved four-panel Balaji scan through projectReadings and the React
  Result card in memory. Six declarations read, zero needing attention, six pass
  labels and all six values visible. Officer sign-off and physical checks remain.
- Backend node scripts/verifyConfirm.js checked same-panel phone context, standalone
  commodity names and compact PKD dates. node scripts/verifyReports.js passed the
  all-read PDF/DOCX case. Frontend node scripts/verifyScanRendering.mjs and build
  passed. Fresh Gemini output and browser rehearsal after this change are UNTESTED.

- [Short classroom demo guide](docs/DEMO_QUICKSTART.md). Stay on task/adaptive-ocr.
- Seven standalone Gemini sample requests returned HTTP 200 (5.31–9.30 s each).
  The first three returned 100g, 94g and 10 kg. Sideways test2 returned 118 g,
  35/- and 09/08/26. These are reader outputs, not full scan verdicts.
  No Atlas or Cloudinary writes. Updated browser flow and admin credentials UNTESTED.
- Backend npm run test:core and node scripts/verifyConfirm.js passed date and expiry
  checks. verifyGemini, verifyGeminiPipeline, verifyRecovery, verifyReports,
  verifyGuest and verifyWorkflow passed offline. The new contrast view is bounded
  to one single-panel request when resizing is enabled at 800 px or above.

- task/adaptive-ocr adds a local second pass after the readability gate. Original
  images still go to the primary readers. The retry enlarges high-contrast text
  lines and requires two crop readings to agree before filling a missing field.
- Backend `node scripts/compareOcr.js` ran seven local images with built-in patterns
  and a quantity rule fixture. Previously all seven quantities were missing.
  5ged returned 10 Kg, e9sd 94g and w1ip 100g. These three passed the quantity
  check. The remaining four stayed unresolved. Extra processing took 817–4809 ms
  per panel in this single run. Live API performance and accuracy are UNTESTED.
- `node scripts/verifyRecovery.js` passed blank, conflict and original-value tests.
  `npm run test:core` and the OCR session, Gemini pipeline, confirm and report checks passed.

- Local candidate task/inspection-workflow. [Checklist and public photo audit](docs/INSPECTION_WORKFLOW.md).
- Three live guest POSTs returned 201. Cookie GETs returned 200 and requests without cookies returned 403.
  One incorrect company fragment passed. Saved-text replay rejected it after the fix.
- Offline Backend npm run test:core, verifyGuest, verifyWorkflow, verifyConfirm and verifyReports passed.
  Frontend lint, temporary build and all eight verify scripts passed, including verifyWorkflowUI.
- Browser complaint, inspector approval, visit and admin download flows are UNTESTED.

Earlier revisions

- Private server preparation on task/result-summary. See [self-hosting](docs/SELF_HOST.md).
  Production serves the React build and /api from Express. A temporary build passed
  `node scripts/verifyDeployment.js <dist>` on loopback including deep links and JSON 404s.
- `npm run test:core` passed joined NET QTY tokens without borrowing a numeral box.
  `node scripts/verifyOcrSession.js` verified worker reuse within one scan with mocks.
  `node scripts/verifyGemini.js` checked JPEG resizing with a mock client.
  Pipeline, confirmation, reports and all seven frontend scripts passed offline.

- Cloudinary copies use JPEG quality 85 with a 1600 px longest-edge cap.
  Local preparation overlaps OCR. Upload waits for every gate and overlaps extraction.
  Original reader buffers are unchanged. Result and exports show OCR fallback for timeout/error.
- Offline checks passed with `npm run test:core`, `node scripts/verifyGeminiPipeline.js`,
  `node scripts/verifyReports.js` (15 fixtures), frontend lint (nine warnings),
  temporary build and all seven frontend verification scripts. Live checks UNTESTED.
- Local Sharp byte comparison reduced Gits by 90% and e9sd by 87%.
  Re-encoding increased test2.jpeg by 13% and test3.jpeg by 19%.

- Result and export verdicts follow visible failures. Stored status stays in collapsed details.
  Offline `node scripts/verifyReports.js` passed 12 PDF/DOCX cases, including hidden
  font failure and visible MRP failure. All seven frontend checks, temporary build
  and lint (nine warnings) passed. Live rehearsal pending at commit time.

- Result uses one inspection sheet with separate missing and disputed readings.
  Imported product defaults to No. The display follows the engine origin exemption.
  Offline core, verifyConfirm, verifyGeminiPipeline and verifyReports passed.
  The ten report fixtures check PDF and DOCX for omitted numeral height.
  Browser and live checks UNTESTED.

- `task/result-summary` groups Result readings, attention items and manual checks.
  Domestic origin is excluded. A read exempt value counts as a reading only. Technical evidence starts collapsed.
  `npm run lint` (nine warnings), temporary `npm run build` and all seven frontend
  verification scripts passed, including `node scripts/verifyScanRendering.mjs`.
  Browser checks UNTESTED.

`task/gemini-integration` is the final candidate. It has not merged into `main`.
The three-screen demo (Auth, Scan and Result) lives on `demo/auth-scan`.

- OCR-only passes survive Gemini outages. Missing readings stay under review.
  Offline checks passed with `node scripts/verifyGeminiPipeline.js` (timeout),
  `node scripts/verifyConfirm.js` (manufacturer cues), `npm run test:core`,
  `node scripts/verifyReports.js`, seven frontend scripts and a temporary build.
  Live and browser checks for this change are UNTESTED.

**Officer review on `task/officer-signoff` — offline only**

- `node scripts/verifyConfirm.js` checked readings, missing cues, disagreement,
  owner-only mismatch, idempotence and unchanged verdicts.
- `npm run test:core`, `node scripts/verifyGeminiPipeline.js` and
  `node scripts/verifyReports.js` passed with offline fixtures.
- Frontend lint (warnings), temporary build and all seven verify scripts passed.
- A reading pass is evidence of extraction only. Officer approval remains pending.

**Checked by the student live on earlier revisions**

- On 16 Dec, the single-button Gits scan returned HTTP 201 in about 17 s.
  The backend logged `geminiStatus=ok`, 3 accepted fields and 3 suggestions.
  OCR took 11.5 s, Cloudinary 4.9 s and rules plus save 0.4 s. Gemini ran in parallel for 7.3 s.
  Confirm returned HTTP 200. These logs establish API results only.
- On 28 Nov, the student passed 9 of 9 browser rehearsal steps on an earlier revision.
  These covered signup and login, scanning and readable labels, review reasons, PDF and DOCX opening,
  History, blank-image rejection (422), the not-found page, admin access and normal-user denial.
- On the checkbox version, the Gits scan showed three Gemini suggestions for net quantity (100g),
  manufacturer and consumer care. This test predates the single-button flow and Confirm.

**Checked offline with mocks**

- G2. Backend `node scripts/verifyGeminiPipeline.js` checked fallback, timing, evidence and API response consistency.
- G3. Frontend `node scripts/verifyScanAdapter.mjs` and `node scripts/verifyScanRendering.mjs` checked the scan button, reader agreement, disagreements and review banners.
- Confirm. Backend `node scripts/verifyConfirm.js` checked ownership, repeat requests and unchanged verdicts. Frontend `node scripts/verifyReportDownload.mjs` checked the field-only request.
- Reports. Backend `node scripts/verifyReports.js` checked generated PDF and DOCX text for suggestions and owner or viewer acknowledgements.

## Known limits

- Two public Whole Truth 925 g labels returned zero accepted declarations.
  Gemini reported error on both. Local OCR read 9258 and missed MKT. BY.
  No price or date was printed in either blank stamp area. No evidence of why
  the provider failed. Six live guest scans used, no additional requests.

- On a slow hotspot, one Gits scan took 48 s. Cloudinary took 38 s and Gemini hit its 20 s timeout in parallel.
  Raising `GEMINI_TIMEOUT_MS` in the local `Backend/.env` allows more time for Gemini. It does not speed up Cloudinary.
- The fallback notice covers timeout and error. Check stored `geminiStatus` for the distinction. Older scans lack this field.
- When configured, the app sends images to Google Gemini. The Scan button has a privacy notice.
- Report mismatch replaces Confirm. Old acknowledgements remain readable. Neither changes a verdict.
- Signup fails on `127.0.0.1`. Use `http://localhost:3000`.
- Atlas contains test scans and one older scan incorrectly marked compliant.
- OCR misses the consumer care details in `test1.jpg`. Generic names often go undetected.
- The first OCR pass can still read 94g as 949g. Two crops from one reader can
  repeat a mistake. No extra price, date or contact was recovered on the seven photos.
- Numeral height (Rule 7) is not assessed; it needs physical measurement.
  New scans omit the font check. Historical verdicts are unchanged.
- isLabel is unknown. The gate rejects unreadable text and can accept unrelated images with text.
- History search and status filter apply to the current page. The API supports JPEG and PNG, not WebP.
- The first PDF export can fail. The cause is unconfirmed.
- Scan latency varies. The earlier browser Network Error was not reproduced; its cause remains unconfirmed.

## Not yet done

- Docker build, clean Linux installation, live accuracy and latency after these changes are UNTESTED.
  No public deployment.

- UNTESTED on this revision: Gits suggestion display, mismatch after refresh and History, unchanged verdict, updated PDF/DOCX wording and the e9sd result.
- Merge into `main` and GitHub promotion are pending approval.

## Next steps

1. Rehearse guest claim, complaint tracking and admin resolution with separate accounts.
2. Check inspector approval, a multi-product visit, GPS refusal and both document downloads.
3. Test more brands after the fragment fix and set a retention policy before public release.
