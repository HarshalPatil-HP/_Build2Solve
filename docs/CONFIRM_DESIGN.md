# Officer sign-off and reader evidence

A reading pass means a declaration was read with supporting evidence. It grants
no legal approval. No request reruns rules on an existing scan. The database
keeps its OCR values, engine analysis, verdict, exemptions and violations.

## Response projection

Use the same pure projection for create, detail, mismatch and exports.
For each of the seven declarations require a positive unit quantity, an amount,
a parseable date, a usable phone/email or a nonempty name as appropriate.
An OCR-only engine pass keeps its reading pass without a quote, including
when Gemini is skipped, unavailable, fails or times out. A missing value,
zero quantity, disagreement or owner mismatch cannot pass.
AI-only and two-reader results require a stored quote with the normalized
value and field cue. Manufacturer cues are Manufactured by, Marketed by
or Packed by. MFD. BY alone does not qualify. Generic name and country
use explicit name and origin headings (including “Made in”).

With neither reading available, show “Not found by OCR or AI. Check the label.”
and needs-review for the reading. Preserve the separate engine result,
including any exemption. No change to the stored verdict.

All seven must be accounted for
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
