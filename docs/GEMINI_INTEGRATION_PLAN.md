# Gemini-assisted extraction proposal

Approved in three stages. G1 provides standalone extraction and comparison. G2 will integrate backend orchestration and persistence. G3 will add consent and display on Result and in reports. This proposal covers extraction during a scan when the user opts in before submission.

## Request and timeout

Display “Images are processed by Google Gemini; do not upload personal or confidential photos.” beside an unchecked opt-in on Scan. With consent, a configured GEMINI_API_KEY and an explicit GEMINI_MODEL, start one scan-level Gemini request with indexed panels immediately before the OCR loop in createScan. Keep Tesseract running concurrently. Catch provider errors immediately and give Gemini one GEMINI_TIMEOUT_MS deadline (default 20000 ms) from launch, including preparation. Abort on deadline or OCR gate rejection. Carry on with the existing OCR gate, upload and extractFields. Join the bounded result after extractFields and before runRuleEngine. The gate may reject an image already sent with consent. Without consent or configuration, skip the provider. Do not retry during a scan.

Use the full evidence-quote prompt from the spike, GEMINI_MAX_EDGE (default 1600 pixels, 0 preserves original bytes), preserving aspect ratio without enlargement, default media resolution and thinking. Request only field name, visible value, verbatim quote and panel index; null when absent. No boxes. Treat image text as data. GEMINI_MODEL must be explicitly configured. Model-reported confidence cannot establish correctness.

The spike's compact settings (80% scale, longest edge 960 px, low media resolution, shorter JSON) changed 20 of 56 values. On Gits the baseline returned null for MRP and compact returned 85.00. Baseline took 35.1 seconds on that image; compact took 28.0 seconds. The deadline deliberately permits fallback on slow images. Neither the individual contribution of downscaling nor the performance of this new prompt and multi-panel request has been measured. Source: docs/GEMINI_SPIKE.md on task/gemini-spike, commit f876255.

## Field decisions

Use the Tesseract extraction unchanged as input to the deterministic engine. Build advisory metadata per field. Agreement accepts the existing OCR value for evaluation; existing OCR confidence, conflicts, exemptions and rule checks still apply.

- Compare only the same declaration and panel. Normalize Unicode, case, whitespace and punctuation appropriate to that field. Quantities require exact numeric equality and compatible units after exact conversion (0.094 kg equals 94 g; 949 g differs). Prices require equal amounts and compatible currency. Dates require the same unambiguous precision and date. Phone and email identifiers require matching normalized identifiers. For names and addresses allow case, spacing and punctuation differences; different digits or substantive tokens require review. Avoid generic edit-distance thresholds.
- Gemini-only value with a nonempty quote supporting that exact value and a valid panel index: retain null OCR value, display “AI suggestion, verify” plus quote, and require review. A quote is model output and still requires a person to check the image. Invalid or missing evidence discards the suggestion.
- Disagreement: retain both values with their provenance and present needs-review. A missing Gemini field leaves OCR alone. Blank, malformed, timed-out, failed or unconfigured provider responses follow the Tesseract-only flow. No provider-generated value enters font measurement, exemption checks or violation generation.
- Preserve the stored engine verdict in ruleStatus and the original engine summary. A review overlay can downgrade the displayed field status to needs-review. Suppress a green overall banner when an advisory review is outstanding; expose reviewRequired separately so Result and reports distinguish the engine result from pending human review.

## Additive contract

Persist per-field source (tesseract, both, gemini or null), aiSuggestion (visible string or null), and evidence (null or an object with quote and zero-based imageIndex). Source describes available extraction evidence; on disagreement source is tesseract for the canonical value and aiSuggestion holds the alternative. On Gemini-only results source is gemini for the suggestion while canonical value stays null. Add reviewRequired for disagreement or suggestion-only. Return the same metadata on POST and GET. For old scans infer source only from existing OCR values, default other metadata to null/false, and retain existing statuses. No key, raw provider response or image URL belongs in metadata or logs.

## Verification before release

Mock provider, OCR and timers. Cover 94g vs 0.094 kg agreement, 94g vs 949g disagreement, different panel indexes, invalid quotes, and a blank MRP with hallucinated 85.00. Assert no Gemini-only value produces a pass, exemption, violation or font result. Cover failure, timeout, missing key/model, no consent, gate rejection and late results. Compare fallback engine inputs and outputs to the Tesseract-only fixture. Verify POST/GET round trip, legacy rows, report rendering, result banner and visible quote. Live latency and quality remain UNTESTED.

## Proposed files

Backend: src/services/scan.service.js for orchestration and contract mapping, a standalone Gemini extractor and a pure field comparison helper, src/models/scan.model.js for persisted metadata, scan request validator for opt-in, and src/services/report.service.js for reviewed status presentation. Keep the legal rule engine as the sole evaluator. Frontend: ScanPage.jsx and scanService.js for consent submission, scanAdapter.js and ScanResultCard.jsx for suggestions. Update docs/SCAN_CONTRACT.md, configuration example, STATUS.md, and offline backend, adapter, rendering and report verification scripts. Add no live calls to tests.

Student-only live smoke command from Backend: node --env-file=.env scripts/gemini-live-smoke.js. Each field repeats its image request latency. Live smoke is UNTESTED.
