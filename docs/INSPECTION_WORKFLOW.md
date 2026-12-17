# SahiScan inspection workflow

Local demo candidate on task/inspection-workflow. A pass means a field was read.
Inspect the image before acting. A missing OCR result cannot establish a violation.

## Requirements and demo order

- [x] Open / and choose Scan without signing in. /try accepts up to four panels.
  Only the same browser can reopen the guest result using its one-hour cookie.
- [x] Choose File complaint, sign in or register, then save the scan to your account.
  The server checks the cookie and rejects a second account claiming it.
- [x] Submit the concern with product and shop details. GPS is optional and requested
  on demand. Enter the location manually if permission is refused.
- [x] Track your own complaint under /complaints. Consumers have no document buttons.
- [x] Apply as an inspector. Admin reviews the application at /admin/inspectors.
  Pending applicants cannot start a visit.
- [x] Approved inspectors can scan individually or open /inspections, create a visit,
  add multiple product scans, review the visit list and close it. File a complaint
  from a product result if required.
- [x] Admin uses /admin/dashboard and /admin/complaints. Inspect the linked scan
  and request PDF or DOCX on demand. No email delivery. Move from submitted
  to under-review to resolved. No admin scanning.
- [x] Remove the font measurement from new analysis, Result and exports. Historical
  records are unchanged. Suppress empty exempt rows and domestic origin.
  Keep conflicting readings under review. Never complete a name by guessing.
- [ ] Rehearse the entire workflow with three accounts in separate browsers.
  Verify denied GPS, denied cross-account access, reloads and downloaded documents.
- [ ] Before public release, decide guest record and photo retention, shared rate
  limits across servers, and how admins check inspector identity.

## Public photo audit before fragment fixes

Three guest submissions through the local API used hosted storage and the configured readers.
All three returned POST 201, same-browser GET 200 and cookieless GET 403.
All stored verdicts were needs-review. Only four green readings appeared.

|Photo|Time|Checked against the image|
|---|---:|---|
|[Oats back](https://www.yogabars.in/products/26g-high-protein-oats-dark-chocolate)|39.45 s|Manufacturer and support email matched. OCR lost the g in 1 kg. Gemini returned HTTP 503. Empty price area yielded a stray 2 under review.|
|[Protein back](https://www.yogabars.in/products/fermented-yeast-protein-chocolate)|37.75 s|AI read 500 g correctly. No price or date detected in the blank spaces.|
|Oats manufacturer close-up|16.33 s|False pass. OCR returned LTD-, Plot No.6 and 7, Indi instead of the printed SPROUTLIFE FOODS PVT. LTD.|

These are two products from one brand. Three matching readings out of four
do not establish accuracy. The close-up and price fragments now have regression tests.
Replaying the three saved texts through extractFields with synthetic word geometry
and confidence retained the complete oats manufacturer and rejected both fragments.
This replay cannot measure real bounding boxes or AI accuracy. No second live run.

## Evidence

Backend npm run test:core printed Offline core verification PASSED.
Backend node scripts/verifyGuest.js passed expiry, claim, retry and second-account rejection.
Backend node scripts/verifyWorkflow.js passed complaint ownership, stages and scoped lists.
Frontend node scripts/verifyWorkflowUI.mjs passed mocked visit, GPS and approval checks.
Frontend npm run lint and temporary npm run build exited 0.
Live role transitions, GPS and download opening remain UNTESTED.
