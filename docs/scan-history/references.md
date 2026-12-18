# How scans connect to other records

Arrows point from the document that stores the ObjectId to the referenced model. The labels are field names in the [Mongoose models](../../Backend/src/models).

```mermaid
flowchart LR
  Inspection -->|scans array| Scan
  Scan -->|scannedBy| User
  Scan -->|confirmations.confirmedBy| User
  Scan -->|productId| Product
  Scan -->|companyId| Company
  Violation -->|scanId| Scan
  Violation -->|ruleId| Rule
  Violation -->|companyId| Company
```

## Trace a finding

1. Start with a [violation](../../Backend/src/models/violation.model.js). Follow `ruleId` to the rule and `scanId` to the [scan](scan-record.md) that supplied the evidence.
2. Follow `Scan.productId` to identify the product. A missing `Scan.companyId` is allowed because it defaults to null.
3. Distinguish the person who scanned the label from the person who reviewed a field. Guest scans can omit `scannedBy`. Each confirmation still requires `confirmedBy`.

To find inspections containing a scan, match its ObjectId against the [inspection](../../Backend/src/models/inspection.model.js) document's `scans` array.
