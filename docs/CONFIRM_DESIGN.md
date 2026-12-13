# Confirm a stored suggestion

Confirm records what the scan owner acknowledges. It never reruns OCR, Gemini
or rules. It never changes the extracted value, evidence, status, exemptions,
violations, review flags or overall verdict.

## API and storage

- Authenticate POST /api/scans/:id/confirm. Accept only JSON `{"fieldName":"netQuantity"}`.
  Reject corrections, extra properties, invalid IDs or unsupported names (400).
- Require the authenticated user ID to equal scannedBy (403). Read access alone
  gives no permission to confirm. Missing scans return 404.
- Find the stored contract row and require a nonempty aiSuggestion and evidence
  quote (409 otherwise). Copy them verbatim. Store fieldName, confirmedBy,
  confirmedAt (server UTC), value and quote in the scan's confirmations array.
- Append only if this field has no confirmation. Repeating returns 200 and
  preserves the original timestamp. No revisions or edits.
- Return the scan detail contract on success. Create, detail and confirm expose
  confirmations (empty for old rows) and isOwner for the current caller.

## Result and exports

Show Confirm on the owner's suggestion only. Show no editable value. Keep the
stored reading, quote and rule status visible. After success replace the button
with “Confirmed by you · not independently verified”. Other authorized viewers
see “Confirmed by scan owner · not independently verified”. Show errors inline.
PDF and DOCX use the same wording. After confirmation avoid exports cached
before acknowledgement or for a different viewer.

## Offline checks

Mock persistence and verify owner success, denial, duplicates, absent suggestions,
tampering and unchanged evidence and verdict. Render owner and viewer states
and inspect generated PDF and DOCX text. Browser and live checks remain UNTESTED.
