# Proposed SahiScan report layout

OPINION. Design proposal awaiting approval. PDF and DOCX generation has not been changed.

## Structure reference

The public FDA inspection observations form groups inspection identifiers, an observations area, and dated sign-off fields. Use that general organization for readability. All text, identity and findings in this proposal belong to the student project. Source: https://www.fda.gov/media/166525/download

## Proposed shared layout

Use A4 portrait, 18 mm margins and numbered sections. Use readable 10–11 pt body text, restrained indigo headings and repeating table headers across page breaks. Embed a font with Devanagari support in the PDF and verify the Hindi header after rendering. DOCX uses editable headings, tables and paragraphs.

Header: SahiScan | सही स्कैन - Label Compliance Inspection Report.
Report number is the scan ID. Show scan date and report generation date separately.
Subject: Compliance check under Legal Metrology (Packaged Commodities) Rules, 2011.

1. Product details. Table with product name, category, scan ID and scan date. Missing values show Unavailable.
2. Automated summary. Overall status and counts of pass, needs-review, exempt and fail. Preserve original rule statuses. Warning and visual-verification rows count as needs-review. Display the count policy.
3. Rule 6 declarations. Table columns Field, Extracted, Result, Rule, Remarks. Use readable field names and wrap text. Missing extraction shows Not detected. Preserve exemption reasons.
4. Rules 7, 8 and 9 and other checks. Include estimated measurement labels and limitations. Unavailable measurements remain unavailable.
5. Findings requiring review. Include unresolved, warning and visual-verification findings with reasons.
6. Violations. Show stored violations separately. If none exist, say No recorded violations.
7. Exemptions. One line per exemption with its reason.
8. Evidence. Include source images at preserved aspect ratio with panel captions. Omit overlays and boxes. If evidence cannot be loaded, display Evidence unavailable.
9. Verification. Disclaimer: AI findings are advisory and must be verified by an inspector. Provide blank Verified by, Date and Signature fields.

Footer: scan ID and page number. Avoid government emblems, logos and Government of India wording. Do not imply that an unsigned automated report is an official inspection certificate.

## PDF delivery diagnosis from source

Backend/src/config/cloudinary.js uploads both formats with resource_type raw and uses filename as public_id. Backend/src/services/report.service.js now supplies .pdf or .docx extensions and stores secure_url. The current PDF and DOCX layouts are sequential text, without the proposed tables or embedded evidence images.

Cloudinary documents that PDF delivery is blocked by default for free accounts and can be enabled in product environment Security settings. This can explain PDF delivery failing while DOCX succeeds. The project's actual plan, setting, failing URL response and cached response are UNVERIFIED. No Cloudinary request or dashboard change was made. Source: https://cloudinary.com/documentation/image_delivery_options

The report endpoint returns JSON metadata containing the file URL. It does not stream a PDF attachment with Content-Disposition itself. A successful metadata response therefore does not verify file delivery or browser opening. Live PDF/DOCX opening remains UNTESTED.
