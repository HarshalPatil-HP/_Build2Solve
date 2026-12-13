## Done and verified

`task/gemini-integration` is the final candidate pending live checks. It has not merged into `main`.
The three-screen demo (Auth, Scan and Result) lives on `demo/auth-scan`.

**Checked by the student live**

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

- Gemini failure or timeout silently falls back to Tesseract-only. The `[scan timing]` log includes status, error class, HTTP status and accepted field and suggestion counts. `node scripts/verifyGeminiPipeline.js` checked these with mocks. The cause of the 35-second Gits scan remains unconfirmed.
- When configured, the app sends images to Google Gemini. The Scan button has a privacy notice.
- Confirm only records an acknowledgement. It never changes a verdict.
- Signup fails on `127.0.0.1`. Use `http://localhost:3000`.
- Atlas contains test scans and one older scan incorrectly marked compliant.
- OCR misses the consumer care details in `test1.jpg`. Generic names often go undetected.
- OCR missed the printed 94g and read 949g in the recorded offline sample. Untrusted quantity and font evidence require review.
- Rule 7 uses estimated scale; isLabel is unknown. The gate rejects unreadable text and can accept unrelated images with text.
- History search and status filter apply to the current page. The API supports JPEG and PNG, not WebP.
- The first PDF export can fail. The cause is unconfirmed.
- Scan latency varies. The earlier browser Network Error was not reproduced; its cause remains unconfirmed.

## Not yet done

- UNTESTED live on this revision: single-button scans, Confirm, persistence after refresh and History, updated PDF/DOCX downloads and latency.
- The candidate branch still needs a merge decision. GitHub promotion is pending approval.

## Next steps

1. Scan Gits and e9sd at `http://localhost:3000`. Compare readings with the labels and capture screenshots and `[scan timing]`.
2. Confirm a suggestion, refresh, reopen it from History and check the unchanged verdict and wording in both downloads.
3. Review live evidence before promotion. If checks fail, use `task/extraction-report-fix` as the fallback and retain the Gemini branch for testing.
