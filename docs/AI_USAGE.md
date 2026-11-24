# AI usage in SahiScan

AI assistants helped diagnose bugs, draft changes and write verification scripts. The student supplied label examples, tested browser behavior and reviewed scope and results. The log records project changes. It cannot establish authorship of individual lines or the amount of AI assistance in earlier commits.

## Bug fixes

| Observed problem | Change | Commit |
|---|---|---|
| Result substituted 2.8 mm | Show measurement unavailable when there is no font evidence | ec971fc |
| Nutrition-row 0g passed as package quantity | Anchor quantity to declaration evidence; require review for zero or unresolved quantity | a1d0df7, 08b208c |
| Rule 26 marked a zero-quantity package compliant | Require positive quantity for the small-package exemption | 8674335 |
| Word displayed Latin text as boxes | Use Calibri by default and a Devanagari font for Hindi runs; verified in generated XML | 4c8d2df |
| History linked to a retired report screen | Open Result for report downloads | ff9b4fb |

## Commit history by phase

Reachable commits through the status rewrite, oldest first. Subjects below are historical commit messages, not verification claims.

### Initial application and repository

- `0c2c976` Project Initiated and Struture of project and basic server setup tested
- `9d732cf` handling correctly the api res and api error part
- `5e2028e` implemented the core boiler plate code and fixed some bugs
- `1cece6b` db design done
- `32c328a` file naming and structure modified
- `a0eca5f` a half section implemented
- `642a88b` many bugs fixed and seed authorities inserted
- `e726b4c` fixed all ocr problems now we can upload multiple image
- `4e9fef2` backend bugs resolved
- `c660b5e` backend bugs resolved
- `943296d` frontend structured and base is ready
- `80d4b64` frontend UI fixed
- `9e5276d` fixed UI and also working more on frontend side
- `a9e7aa8` Final cleanup, ignored node_modules and fixed folder structure
- `8f41628` Remove unnecessary comment from morgan logging setup in app.js

### Audit, OCR gate and scan contract

- `7f0ab54` docs: add project working rules and status
- `6c01f49` docs: define scan response contract
- `1885e0c` docs: add project context
- `dd040b6` test: measure OCR on supplied images
- `f4d5d0f` feat: gate unreadable scan images
- `c31b136` feat: expose compatible scan contract
- `91bc140` docs: record audit follow-up
- `b5aba9f` docs: explain OCR gate thresholds

### Result display and verification

- `4e43421` style: preserve SahiScan theme and reconcile project status
- `ec971fc` fix: render scan contract without fabricated results
- `5d8d6c4` test: verify result rendering and record browser blocker
- `9224761` docs: reconcile verification status and archive history
- `9e08e57` fix: enhance scan contract fields with ruleStatus and update documentation
- `8332a9b` fix: display original rule evidence and exemptions safely

### Reliability and five-screen navigation

- `f983c7a` fix: isolate scan timing and authenticated report downloads
- `fc4474d` docs: approve five-screen implementation plan
- `3b3df11` refactor: remove unused preview authentication
- `a269775` feat: route roles through five-screen navigation

### Quantity evidence and exemptions

- `8674335` fix: reject zero and missing Rule 26 quantities
- `a1d0df7` Bind field evidence to OCR offsets and anchor net quantity
- `08b208c` Require review for unresolved net quantity
- `c01610f` fix: add .pdf extension to report filename
- `1877ba0` Prune router to five guarded screens and inline fallback
- `de5e728` Remove 44 unreferenced pages from the approved inventory

### Navigation, loading and History

- `ff9b4fb` Fix History report navigation and Result breadcrumbs
- `5993652` Lazy-load the five page routes with Suspense
- `f03ae2e` Align scan history with the paginated API response

### Extraction and reports

- `0478f7f` Recognize quantity headings and reject unrelated price and date matches
- `4c8ecea` Require verified declarations for placement and propose report layout
- `30815ff` Build structured PDF and DOCX inspection reports with offline verification
- `4c8d2df` Use Calibri for Latin and a complex-script font for Hindi in DOCX

### Standalone Gemini work

- `1c814c2` Add standalone Gemini extraction and conservative field comparison

### Admin dashboard

- `236dd6e` Use dashboard summary data for admin metrics and charts

### Documentation and archive

- `826cf31` Document SahiScan setup, screens and review limits
- `d04c55f` Archive superseded project requirements and frontend progress
- `5452d5a` Separate current verification from historical status

## Student notes (in my own words)
