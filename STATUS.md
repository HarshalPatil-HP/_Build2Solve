## Done and verified

- `task/extraction-report-fix` has Auth, Scan, Result, History and Admin. See `Frontend/src/routes/AppRouter.jsx`. The three-screen demo lives on `demo/auth-scan`.

- Result, PDF and DOCX share readable field labels. `node scripts/verifyFieldLabels.mjs` (Frontend) and `node scripts/verifyReports.js` (Backend) passed offline.

- Added three team speaking notes for the first project discussion. Check headings with `rg "^## " docs/PROJECT_DISCUSSION.md`.
- The student ran `node scripts/gemini-live-smoke.js`. Results are recorded in the project conversation.

Commands below are recorded verification from the implementation commits.

- Backend offline: `npm run test:core` passed extraction (including joined CALL US AT), Rule 26, font and placement cases. Missing declarations and poor readability alone no longer cause failure.
- Backend offline: `node scripts/verifyReports.js` generated mock PDFs and DOCX files, checked content, image-fetch failure handling and DOCX font settings. A rendered PDF header was visually checked.
- Backend offline: `node scripts/verifyGemini.js` passed mocked extraction, timeout and comparison cases.
- Frontend: `npm run lint` exited 0 with warnings; `npm run build` built all five pages.
- Frontend offline: `node scripts/verifyScanAdapter.mjs`, `node scripts/verifyScanRendering.mjs` and `node scripts/verifyReportDownload.mjs` passed result and report-request checks.
- Frontend offline: `node scripts/verifyHistory.mjs`, `node scripts/verifyAdminDashboard.mjs` and `node scripts/verifyFiveScreenRoles.mjs` passed API-shape, state and access tests.
- Student browser evidence (manual, earlier revisions): registration and a package scan reached Result. A blank image returned HTTP 422 with the readable-text message. The student downloaded and opened a DOCX and reported problems with PDF opening and DOCX glyphs.

## Known limits

- OCR missed the printed 94g and read 949g in the recorded offline sample. Untrusted quantity and font evidence require review.
- Rule 7 uses estimated scale; isLabel is unknown. The gate rejects unreadable text and can accept unrelated images with text.
- History search and status filter apply to the current page. The API supports JPEG and PNG, not WebP.
- The first PDF export can fail. The cause is unconfirmed.
- Scan latency varies. The earlier browser Network Error was not reproduced; its cause remains unconfirmed.

## Not yet done

- Student verification on this branch is pending. Authenticated user and admin flows, live PDF opening and Word rendering after the font change remain UNTESTED on this revision.
- Gemini is standalone only. Scans use Tesseract. Integration and consent UI are deferred.
- GitHub final-line promotion is pending approval.

## Next steps

1. Check all five screens with existing records and appropriate roles.
2. Verify PDF delivery and DOCX text in Word with the student.
3. Review the proposed GitHub promotion and rollback steps before release.
