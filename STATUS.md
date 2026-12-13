## Done and verified

- Frontend `node scripts/verifyScanRendering.mjs` and `node scripts/verifyReportDownload.mjs` checked owner and viewer displays and the field-only request. Backend `node scripts/verifyReports.js` checked acknowledgement text in mocked PDF and DOCX files.

- Backend `node scripts/verifyConfirm.js` (mocked) checked owner-only, record-only confirmation, repeat requests and unchanged engine evidence. No rule replay.

- Student Gits test on the checkbox version showed three Gemini suggestions, including 100g. OCR alone missed the quantity.
- Frontend `node scripts/verifyScanRendering.mjs` and Backend `node scripts/verifyReports.js` check “Confirmed by 2 readers” for passing OCR/Gemini matches in Result, PDF and DOCX. The scan button requests AI on submit. The API defaults to OCR alone without explicit useAi.

- G3 offline on `task/gemini-integration`: Frontend `node scripts/verifyScanAdapter.mjs` and `node scripts/verifyScanRendering.mjs` checked consent, quoted suggestions and review banners. Backend `node scripts/verifyReports.js` checked mocked PDF/DOCX advice and disagreements.

- G2 backend on `task/gemini-integration`: `node scripts/verifyGeminiPipeline.js` (Backend, mocked) checked opt-in, OCR fallback, advisory evidence, aborts, POST/GET service results and legacy records.

- `task/extraction-report-fix` has Auth, Scan, Result, History and Admin. See `Frontend/src/routes/AppRouter.jsx`. The three-screen demo lives on `demo/auth-scan`.

- Result, PDF and DOCX share readable field labels. `node scripts/verifyFieldLabels.mjs` (Frontend) and `node scripts/verifyReports.js` (Backend) passed offline.

Commands below are recorded verification from the implementation commits.

- Backend offline: `npm run test:core` passed extraction (including joined CALL US AT), Rule 26, font and placement cases. Missing declarations and poor readability alone no longer cause failure.
- Backend offline: `node scripts/verifyReports.js` generated mock PDFs and DOCX files, checked content, image-fetch failure handling and DOCX font settings. A rendered PDF header was visually checked.
- Backend offline: `node scripts/verifyGemini.js` passed mocked extraction, timeout and comparison cases.
- Frontend: `npm run lint` exited 0 with warnings; `npm run build` built all five pages.
- Frontend offline: `node scripts/verifyScanAdapter.mjs`, `node scripts/verifyScanRendering.mjs` and `node scripts/verifyReportDownload.mjs` passed result and report-request checks.
- Frontend offline: `node scripts/verifyHistory.mjs`, `node scripts/verifyAdminDashboard.mjs` and `node scripts/verifyFiveScreenRoles.mjs` passed API-shape, state and access tests.
- On 28 Nov, the student's browser rehearsal passed 9 of 9 steps on an earlier revision. Signup and login worked. A scan showed readable labels and review reasons. PDF and DOCX files opened. History showed the scan. A blank image returned HTTP 422. `/xyz` showed “Page not found”. The admin dashboard opened for an admin and denied access to a normal user. Repeat all nine steps on this revision.

## Known limits

- Signup fails on `127.0.0.1`. Use `http://localhost:3000`.
- Atlas contains test scans and one older scan incorrectly marked compliant.
- OCR misses the consumer care details in `test1.jpg`. Generic names often go undetected.
- OCR missed the printed 94g and read 949g in the recorded offline sample. Untrusted quantity and font evidence require review.
- Rule 7 uses estimated scale; isLabel is unknown. The gate rejects unreadable text and can accept unrelated images with text.
- History search and status filter apply to the current page. The API supports JPEG and PNG, not WebP.
- The first PDF export can fail. The cause is unconfirmed.
- Scan latency varies. The earlier browser Network Error was not reproduced; its cause remains unconfirmed.

## Not yet done

- Student verification on this branch is pending. Authenticated user and admin flows, live PDF opening and Word rendering after the font change remain UNTESTED on this revision.
- The single-button scan flow, live agreement badge, Confirm, persistence, updated downloads and latency are UNTESTED in the browser.
- GitHub final-line promotion is pending approval.

## Next steps

1. Check all five screens with existing records and appropriate roles.
2. Verify PDF delivery and DOCX text in Word with the student.
3. Review the proposed GitHub promotion and rollback steps before release.
