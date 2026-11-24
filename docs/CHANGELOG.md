# Implementation history

# SahiScan status

Last updated: 2026-11-16

## What works

- Backend offline core check: `cd Backend; npm run test:core` → `Offline core
  verification PASSED`.
- Backend boot and Atlas connection: `npm start` → `Connected to MongoDB Atlas
  ([REDACTED])` and server listening on port 5000.
- API smoke checks: health 200, signup 201, login 200, and a sample scan 201.
  Tokens were redacted.
- Scan ownership check: a second normal user received 403 when reading another
  user's scan.
- Tesseract returns word-level text, confidence, and bounding boxes.

## What is broken or incomplete

- The result adapter now reads contract fields as an array and defaults unknown
  or missing statuses to needs-review. Missing font data shows Measurement unavailable.
- The readability gate is implemented and verified: fewer than 20 words or
  60 trimmed characters returns 422 before upload or persistence. It does not
  identify unrelated images with text; `isLabel` remains unknown.
- Browser rendering and console testing are UNTESTED because the available
  browser could not reach the local Vite server.
- Several frontend routes remain placeholders, mock-data views, or alert-only
  workflows. See `docs/AUDIT.md`.

## Next steps

Theme work: added indigo/saffron tokens and bilingual branding to auth and scan
result views. `npm run lint` exited 0 with existing warnings; `npm run build`
reported `✓ built in 2.06s` with a large-chunk warning. Browser rendering is
UNTESTED.

The scan service now gates each image on at least 20 OCR words and 60 trimmed
characters. This is a readability check, not label detection. API verification
returned 422 `UNREADABLE_OR_NON_LABEL_IMAGE` for a blank PNG. Six supplied
JPG/PNG samples returned 201; WebP returned 400 `INVALID_FILE_TYPE`.
POST and GET contract comparison returned `same contract true legacy true`.
`npm run test:core` returned `Offline core verification PASSED`.

OCR measurements: `cd Backend; node scripts/measure-ocr.js` exited 0; all
seven supplied images and the generated blank loaded. See `docs/DUMMY_RUNS.md`.

1. Diagnose the blank-image browser Network Error recorded below before further implementation.
2. Repeat the browser 422 check after resolving the failure; adapter and rendering checks are implemented.
3. Complete WebP dimension support together with its upload-filter change.

## Approved implementation — step 1

Preserved pending theme work in its own frontend commit. The incomplete WebP
filter is saved in Git stash `Deferred WebP filter: pair with dimension support`.
No backend change is part of the theme commit. The seven test images remain untracked.
Viva: tokens centralize colors/fonts; the bilingual heading identifies the student
project; the advisory footer explains that a scan needs human verification.

## Approved implementation — step 2

Scan upload now uses scanId and exposes required product name/category outside
optional calibration. Results use fields by fieldName, normalize status aliases,
and load the current ID on refresh/navigation. Shared header/footer and auth copy
identify SahiScan rather than a government department.
Proof: `node scripts/verifyScanAdapter.mjs` printed `PASS: unknown/missing statuses
need review; contract ID, fields, font and 422 mapping`. `npm run build` printed
`built in 2.13s` (large-chunk warning remains). Browser verification is pending.
Viva: the adapter translates API data once; missing evidence remains unknown;
the result component displays server findings rather than calculating legal rules.

## Approved implementation — step 3 verification (stopped on failure)

`node scripts/verifyScanAdapter.mjs` exited 0: `PASS: unknown/missing statuses
need review; contract ID, fields, font and 422 mapping`.
`node scripts/verifyScanRendering.mjs` exited 0: `PASS: rendered unknown statuses
need review; missing font stays unavailable; real measurements render`.
`npm run lint` exited 0 with warnings (unused variables and React effect warnings).
`npm run build` exited 0: `2934 modules transformed`, `built in 1.27s`;
the bundle-size warning remains.

Browser observations: auth showed bilingual SahiScan branding and advisory text;
registration reached the dashboard. Uploading test1.jpg through the scan button
opened a saved result with extracted manufacturer, per-field statuses and rule
references, and `Measurement unavailable`. Navigating away and directly back to
the result URL loaded the same saved findings. Console warning/error collection
returned `[]` at the result page.

FAILURE: submitting a generated blank PNG displayed `Scan Request Error Network
Error`, not the intended unreadable-image message. Console collection returned
`[]`; HTTP status and root cause are UNTESTED. Implementation stopped as requested.
One real label scan and one blank attempt were submitted during final verification;
no more scans were attempted. Separate login and remaining API smoke checks are
UNTESTED in this step. No cleanup deletion was run. The WebP filter stays stashed;
ruleEngine and backend sources were not changed by these steps. No branch was merged.


## Historical status snapshot before 24 November 2026

Earlier checkpoints below include issues subsequently resolved. See the root STATUS.md for current verification.

# SahiScan status

## Done and verified
- Admin dashboard uses dashboard summary metrics. Frontend lint/build and all six verify scripts exited 0, including mocked errors, zero values and non-admin denial. Browser checks: UNTESTED.
- G1 standalone Gemini extractor and field comparison: node scripts/verifyGemini.js (mocked). Live smoke UNTESTED.
- DOCX uses Calibri for Latin and Noto Sans Devanagari for Hindi runs. Backend verifyReports.js checked generated XML for all three cases. Opening in Word: UNTESTED.
- Structured PDF/DOCX builders and bundled OFL Noto font: Backend npm run test:core and node scripts/verifyReports.js passed. PDF rendering checked. Live PDF/DOCX opening and DOCX visual rendering: UNTESTED.
- Extraction heading aliases and strict price/date validation: Backend npm run test:core passed. Placement requires three pass-status mandatory declarations.
- Offline e9sd replay with seed rules: MRP/date/quantity null, placement needs-review. OCR reads NETQTY: 949g; the printed 94g is not recovered.
- Proposed report layout and source-only PDF diagnosis are in docs/REPORT_DESIGN.md; implementation awaits approval.
- History consumes server pagination and populated products. Search and status apply to the current page. Frontend npm run lint/build and five verify scripts exited 0, including mocked verifyHistory. Browser checks: UNTESTED.
- Five lazy page chunks verified by Frontend npm run build (1.01s). Lint and all four verification scripts exited 0. Browser checks: UNTESTED.
- History report links open Result. Breadcrumbs link only to configured pages. Browser checks: UNTESTED.
- Removed 44 unreferenced pages from the approved inventory. Frontend lint/build and all four verification scripts exited 0.
- Router exposes Auth, Scan, Result, History and Admin. Root/login/signup redirect to Auth; unknown paths render inline.
- Backend `npm run test:core` passed for OCR word offsets, quantity selection and unresolved quantity/font checks.
- Offline Gits label replay with seed rules: netQuantity and fontSize both null, needs-review.
- Phase 2 Task 1: removed unused preview switcher/context after reverse-import checks.
- Task 1 lint exit 0 (warnings); build built in 1.53s; adapter/render/report scripts PASS.
- Task 1 browser checks: UNTESTED.
- Clean reliability task: timing logs record OCR, upload, rulesAndSaveMs and total.
- Failed stages keep null durations; rulesAndSaveMs includes rules plus saves.
- PDF/DOCX buttons use authenticated metadata requests and reject undefined IDs.
- Backend npm run test:core: Offline core verification PASSED.
- Frontend verifyScanAdapter.mjs and verifyScanRendering.mjs: PASS.
- Frontend verifyReportDownload.mjs: PASS (mocked; no network).
- Frontend npm run lint: exit 0 with existing warnings.
- Frontend npm run build: 2935 modules transformed; built in 1.45s.
- Blank browser 422: verified by user-provided screenshot.
- Backend ruleStatus committed in 9e08e57; ruleEngine unchanged.
- Adapter and rendering scripts: PASS, including Exempt and unknown rules.
- Current npm run lint: exit 0 with warnings.
- Current npm run build: built in 3.49s; bundle-size warning.
- Current Backend npm run test:core: Offline core verification PASSED.
- Readability gate implemented; prior `npm run test:core`: PASSED.
- Prior API verification: blank 422; six JPG/PNG samples 201.
- `node scripts/verifyScanAdapter.mjs`: PASS.
- `node scripts/verifyScanRendering.mjs`: PASS.
- `npm run lint`: exit 0 with warnings.
- `npm run build`: 2934 modules; built in 1.27s.
- Browser actions: registration, label upload and saved result rendered.
- Result showed field findings and Measurement unavailable.
- Browser console collection at result: [].

## Known broken
- Network Error: not reproduced, monitor; cause unconfirmed.
- WebP filter is stashed; API WebP support remains incomplete.
- Five-screen reduction is pending.
- Gemini phase has not started.
- Header/logo redesign requested; no redesign applied.

## Not yet tested
- Phase 2 Task 2 stopped: Python cp1252 decode error reading Header.jsx.
- Partial navigation edits are uncommitted and UNTESTED; no page files deleted.
- Task 2 role test, lint/build and regression scripts were not run.
- Task 2 browser checks: UNTESTED.
- report opening in a real browser and scan latency: UNTESTED
- Blank failure root cause: unconfirmed.
- Exact blank temp file is unavailable; curl failed with code 26.
- File bytes and dimensions cannot be reverified.
- No scan request reached the API in this diagnosis.
- Original request terminal logs are unavailable in this turn.
- CORS headers on that original error remain unverified.
- Separate login and remaining final smoke checks remain untested.

## Next 3 steps
1. Collect timing measurements; reported 37-second scan cause unknown.
2. Resolve WebP support or document PNG/JPEG-only scope.
3. Redesign the header/logo and reduce the frontend to five screens.

## Phase 2 Task 2 — navigation
- Active user/company/inspector login paths now open /scan; admin opens /admin/dashboard.
- Pending/rejected inspector accounts see a blocked state; unauthenticated returns to /auth.
- Sidebar and page metadata now describe the five kept screens; removed notification and result complaint/case actions.
- Role test: node scripts/verifyFiveScreenRoles.mjs PASS.
- Frontend npm run lint: exit 0 with existing warnings. npm run build: 2935 modules, built in 1.75s (large bundle warning).
- verifyScanAdapter.mjs, verifyScanRendering.mjs, verifyReportDownload.mjs: PASS.
- Browser checks: UNTESTED. Old page files retained. No scans or uploads.

## Rule 26 exemption fix
- Exemption now requires parsed quantity >0 and <=10 g/ml; 0 and missing proceed to review.
- Required declarations must be verified before a normal path can report compliant.
- Backend npm run test:core: Offline core verification PASSED; four Rule 26 quantity cases passed.
- No scan or upload run.
