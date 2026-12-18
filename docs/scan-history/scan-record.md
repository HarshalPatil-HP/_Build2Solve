# Reading a SahiScan record

The [Scan schema](../../Backend/src/models/scan.model.js) keeps the captured evidence and the compliance decision together. When investigating a result, read them in this order.

| Question | Fields | What to check |
| --- | --- | --- |
| What was scanned? | `productId`, `imageUrls`, `ocrRawText` | The product reference is required. Raw OCR text can be an empty string. |
| What did the system extract? | `extractedFields`, `contractFields` | Missing values such as MRP can be null. Older records can lack contract fields. |
| How was the decision reached? | `analysis.fields`, `analysis.estimatedValues`, `analysis.exemptionsApplied` | Check which values were estimated and which exemptions applied before interpreting the result. |
| What was reviewed? | `confirmations[]` | Each entry identifies the reviewer, time, field and value. A mismatch can omit the quote required for a confirmation. |

## Interpreting status

Use `overallStatus` for the compliance result. Its allowed values are `compliant`, `non-compliant` and `needs-review`. The optional `geminiStatus` describes provider processing. For example, a timeout alone cannot tell you whether a label is compliant.
