# Officer sign-off and reader evidence

A reading pass means a declaration was read with supporting evidence. It grants
no legal approval. No request reruns rules on an existing scan. The database
keeps its OCR values, engine analysis, verdict, exemptions and violations.

## Response projection

Use the same pure projection for create, detail, mismatch and exports.
For each of the seven declarations require a positive unit quantity, an amount,
a parseable date, a usable phone/email or a nonempty name as appropriate.
Require a stored quote containing the normalized value and its field cue even
for an existing engine pass. Generic name and country use explicit name and
origin headings (including “Made in”). Missing quotes, disagreement, missing
rows and owner mismatches require review. Only OCR passes and AI-only or
matching readings qualify. Never override engine failures or create exemptions.

Keep existing exempt declarations exempt. All seven must be accounted for
as passed or exempt with at least one actual pass to show “All Rule 6
declarations read. Pending officer sign-off.” List remaining checks separately.
Non-declaration checks never gain a reading pass. Show the original verdict
as “Automated checks passed”, “Violations flagged” or “Needs review”.

## Report mismatch

Only the authenticated scan owner may POST a declaration fieldName to
/api/scans/:id/mismatch. Store one mismatch per field in confirmations with
the original reading, quote if present, actor and server time. No edits to
readings. Repeats preserve the first timestamp. Prior confirmations without
a type remain readable as historical acknowledgements. Keep the legacy API
for compatibility. Remove its action from the UI.

## Result and reports

Display “AI-read” or “Confirmed by 2 readers” with the quote. Show conflicting
values together. Preserve the original engine result alongside the reading.
A reported mismatch stays under review. Invalidate old cached exports when
the format or mismatch record changes. No final approval action is included.

Test the projection, authorization, repeated reports, legacy acknowledgements,
unchanged verdicts and consistent Result/PDF/DOCX wording with offline fixtures.
Browser and live verification remain UNTESTED.
