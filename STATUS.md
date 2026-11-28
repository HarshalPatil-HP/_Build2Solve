## Done and verified

- Browser rehearsal on localhost: consumer signup and login opened /scan, test2.jpeg produced readable field labels and review reasons, History reopened the same result, a blank PNG showed the retake message, /xyz showed Page not found, admin login displayed 29 scans and 14% compliance before this scan, and a normal user saw Access denied.
- Live rehearsal reports: both stored file URLs returned HTTP 200. The three-page PDF rendered its Hindi heading; Word opened the DOCX and its rendered first page showed readable Latin and Hindi. Browser download-folder filenames were not independently verified.
- Admin provisioning: `node --env-file=.env scripts/create-admin.js --confirm` printed `Admin account created.` Browser admin login subsequently succeeded.

- Result, PDF and DOCX share readable field labels. `node scripts/verifyFieldLabels.mjs` (Frontend) and `node scripts/verifyReports.js` (Backend) passed offline.

- Added three team speaking notes for the first project discussion. Check headings with `rg "^## " docs/PROJECT_DISCUSSION.md`.
- The student ran `node scripts/gemini-live-smoke.js`. Results are recorded in the project conversation.

Commands below are recorded verification from the implementation commits.

- Backend offline: `npm run test:core` passed extraction, Rule 26, font and placement regression cases.
- Backend offline: `node scripts/verifyReports.js` generated mock PDFs and DOCX files, checked content, image-fetch failure handling and DOCX font settings. A rendered PDF header was visually checked.
- Backend offline: `node scripts/verifyGemini.js` passed mocked extraction, timeout and comparison cases.
- Frontend: `npm run lint` exited 0 with warnings; `npm run build` built all five pages.
- Frontend offline: `node scripts/verifyScanAdapter.mjs`, `node scripts/verifyScanRendering.mjs` and `node scripts/verifyReportDownload.mjs` passed result and report-request checks.
- Frontend offline: `node scripts/verifyHistory.mjs`, `node scripts/verifyAdminDashboard.mjs` and `node scripts/verifyFiveScreenRoles.mjs` passed API-shape, state and access tests.
- Student browser evidence (manual, earlier revisions): registration and a package scan reached Result. A blank image returned HTTP 422 with the readable-text message. The student downloaded and opened a DOCX and reported problems with PDF opening and DOCX glyphs.

## Known limits

- OCR missed the printed 94g and read 949g in the recorded offline sample. Untrusted quantity and font evidence require review.
- Rule 7 uses estimated scale; isLabel is unknown. The gate rejects unreadable text and can accept unrelated images with text.
- History search and status filter apply to the current page. Use PNG/JPEG for live scans; API WebP support is incomplete.
- Scan latency varies. The earlier browser Network Error was not reproduced; its cause remains unconfirmed.

## Not yet done


- Gemini integration and consent UI are pending.
- GitHub final-line promotion is pending approval.

## Next steps

1. Check all five screens with existing records and appropriate roles.
2. Verify PDF delivery and DOCX text in Word with the student.
3. Review the proposed GitHub promotion and rollback steps before release.

Demo scope — This branch shows Auth, Scan and Result only. History and Admin exist on `task/extraction-report-fix`. Set `DEMO_AUTH_SCAN_ONLY` to false in `Frontend/src/config/demoMode.js` to restore the five-screen UI.
