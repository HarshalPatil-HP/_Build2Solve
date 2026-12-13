# Scan API contract

Status: proposed compatibility contract for `POST /api/scans` and
`GET /api/scans/:id`. This document does not change the rule engine.

## Canonical response

Both endpoints should return the same scan-result object inside the existing API
envelope (`{ statusCode, data, message, success }`). `data` should contain:

```json
{
  "scanId": "MongoDB ObjectId string",
  "isLabel": null,
  "unreadable": false,
  "overallStatus": "compliant | non-compliant | needs-review",
  "reviewRequired": false,
  "isOwner": true,
  "confirmations": [],
  "images": [
    {
      "url": "https://...",
      "imageIndex": 0,
      "width": 460,
      "height": 1024
    }
  ],
  "fields": [
    {
      "fieldName": "mrp",
      "value": "Rs 36.00",
      "source": "tesseract",
      "aiSuggestion": null,
      "evidence": null,
      "reviewRequired": false,
      "status": "pass | fail | needs-review",
      "ruleStatus": "pass | fail | needs-review | exempt | warning | requires-visual-verification",
      "confidence": 62.5,
      "box": { "x": 144, "y": 104, "width": 27, "height": 10 },
      "imageIndex": 0,
      "ruleRef": "Rule 6(e)"
    }
  ]
}
```

`url` may be `null` while an upload has not produced a public URL. `box` is
`null` when there is no reliable field location. `imageIndex` is zero-based.
`status` must use the exact hyphenated values shown above.
`isLabel` is null (unknown): OCR readability cannot determine whether an image
is a product label. Non-label detection is deferred to the vision-model step.
For scans created before the gate, `unreadable` is null and unavailable image
dimensions, field confidence and boxes are null. Legacy rule statuses other than
pass or fail map to needs-review in the contract; the original status is kept
in `scan.analysis.fields` and `fields[].ruleStatus`. For older records,
ruleStatus is recovered from saved engine evidence, or null if unavailable.
The frontend displays exempt as Exempt with its reason; warning and
requires-visual-verification remain needs-review. Unknown or absent ruleStatus
must never display pass. The three-valued status is unchanged.

## Optional second opinion (G2)

POST accepts multipart `useAi` (boolean, default false). With explicit consent,
`GEMINI_API_KEY` and `GEMINI_MODEL`, one request sends all indexed panels
to Google Gemini in parallel with OCR. A photo may already have been sent
when the OCR gate rejects it. Rejection cancels outstanding work.
`GEMINI_TIMEOUT_MS` defaults to 20000 including preparation. `GEMINI_MAX_EDGE`
defaults to 1600 pixels (0 keeps original bytes). No retries. Missing configuration,
timeout or provider failure leaves the OCR flow unchanged.

POST and GET return the same advisory fields. Only Tesseract feeds the engine.

| Evidence | source | aiSuggestion | reviewRequired |
|---|---|---|---|
| No declaration evidence or derived check | null | null | false |
| OCR alone | tesseract | null | false |
| Same panel and equivalent values | both | null | false |
| Different values or panels | tesseract | alternative | true |
| Gemini alone | gemini | suggested value | true |

`evidence` is null or `{quote, imageIndex}` with the model's verbatim quote and
zero-based panel. A quote is unverified. A suggestion never replaces `value`,
creates a measurement or changes the saved engine analysis. Pending suggestions
set contract `status` to `needs-review` and preserve `ruleStatus` (null without
an engine row). Top-level `reviewRequired` flags any advisory review separately
from `overallStatus`. Older records infer source from existing declaration values
and default suggestion/evidence to null and advisory review to false.

## Record-only confirmation

Authenticated `POST /api/scans/:id/confirm` accepts only `{"fieldName":"netQuantity"}`
or another declaration name. Only the scan owner may acknowledge a stored
suggestion with a quote. Repeats preserve the first entry. HTTP 200 returns
the detail response. Both scan POST endpoints and GET by ID include `isOwner`
and `confirmations[]` with fieldName, confirmedBy, confirmedAt, value and quote.
Older scans default to an empty list. Confirmation leaves every original
reading, ruleStatus, status, reviewRequired and overallStatus unchanged.

## Current-to-contract mapping

| Contract field | Current backend source | Mapping / compatibility note |
|---|---|---|
| `scanId` | `scan._id` | Add `scanId: scan._id.toString()`; retain `_id` and `id`. |
| `isLabel` | none | Null: label identity is not determined by OCR. |
| `unreadable` | none | False for newly accepted scans; low OCR word or character counts are rejected. |
| `overallStatus` | `scan.overallStatus` | Keep current enum spelling; do not convert to UI-only aliases. |
| `images[]` | `scan.imageUrls` | Map each URL to `{url, imageIndex, width, height}`. Keep `imageUrls`. |
| `fields[].fieldName` | `scan.analysis.fields[].fieldName` | Copy unchanged. |
| `fields[].value` | `scan.analysis.fields[].value` | Copy unchanged; may be null. |
| `fields[].status` | `scan.analysis.fields[].status` | Keep pass/fail unless advisory review is pending. Otherwise needs-review. |
| `fields[].confidence` | `extracted.fieldConfidence[fieldName]` | Add at response construction; Rule Engine does not currently attach it to each result. |
| `fields[].box` | `extracted.matchedBlocks[fieldName]` | Map word box to `{x,y,width,height}` or null. |
| `fields[].imageIndex` | matched block `imageIndex` | Use matched block index; null if no box. |
| `fields[].ruleRef` | `scan.analysis.fields[].ruleReference` | Rename only in the new top-level list; retain old nested field. |

The current persisted scan stores `analysis.fields`, `analysis.estimatedValues`,
`analysis.exemptionsApplied`, `extractedFields`, `imageUrls`,
`supplementaryMetadata`, `ocrRawText`, and `overallStatus`. These old fields
should remain during migration so existing pages and reports do not break.

## Frontend readers of the old shape

| File:line | Current read | Contract migration impact |
|---|---|---|
| `Frontend/src/pages/scan/ScanResultPage.jsx:15-31` | receives/loads old scan object | Can pass `data` directly once the API keeps compatibility fields. |
| `Frontend/src/components/scan/ScanResultCard.jsx:14-26` | `_id`, `overallStatus`, `images`, `analysis.fields`, `supplementaryMetadata` | Must eventually read `scanId`, `images`, and contract `fields[]`; currently treats old fields array as an object. |
| `Frontend/src/components/scan/ScanResultCard.jsx:219-223` | nonexistent `analysis.pdpAreaCm2`, `requiredFontMm`, `measuredFontMm`, `fontIsEstimated` | Must derive the Rule 7 row from contract `fields[]`; no fallback measurement. |
| `Frontend/src/components/scan/ScanResultCard.jsx:254` | `overallStatus === 'non_compliant'` | Backend uses `non-compliant`; normalize in one client adapter later. |
| `Frontend/src/pages/shared/HistoryPage.jsx:147,166` | `imageUrls`, `overallStatus` | Old fields remain during migration. |
| `Frontend/src/pages/company/CompanyDashboardPage.jsx:25,116-127` | `overallStatus`, `imageUrls` | Old fields remain during migration. |
| `Frontend/src/pages/user/UserDashboardPage.jsx:109` | `overallStatus` | Old field remains during migration. |

## Gate response

For a rejected input, return HTTP 422 with an API error code such as
`UNREADABLE_OR_NON_LABEL_IMAGE`. The success contract above does not apply
because no scan should be persisted. The error should identify the image index
and say that a clear packaged-product label is required; it must not claim a
legal compliance result.

The gate requires at least 20 OCR words and 60 trimmed characters per image;
confidence is not used. Text-bearing unrelated images may pass.

## Design notes

OPINION: add a client-side adapter only after the backend emits this contract,
then remove old-shape reads in one focused frontend task. Keeping both response
shapes temporarily is safer for the viva than changing the frontend and backend
at once.
