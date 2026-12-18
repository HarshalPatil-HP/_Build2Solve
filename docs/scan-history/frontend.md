# From a scan to a history row

[HistoryPage](../../Frontend/src/pages/shared/HistoryPage.jsx) calls [loadHistoryPage](../../Frontend/src/services/history.js) for the selected page. The [scan service](../../Frontend/src/services/scanService.js) sends `GET /scans` with the page number and a limit of 10.

## Response contract

The response body must contain a `data` array and integer values for `totalPages` and `totalCount`. An empty array is valid. Missing pagination counts trigger the error view even if the array contains scans.

The [adapter](../../Frontend/src/services/scanAdapter.js) normalizes each scan. The history service builds the row as follows.

| Row value | Source |
| --- | --- |
| Name | Populated `productId.name`, then the extracted `genericName`, then “Product unavailable” |
| Thumbnail | URL of the first adapted image, if present |
| Timestamp | Original `createdAt` |
| ID, category and status | Adapted `scanId`, `category` and `overallStatus` |

For example, if the product name is “Rice” and the extracted generic name is “Grain”, the row displays “Rice”. If the product reference contains only an ID, the row falls back to “Grain”.

## Why a search can miss a scan

The page filters the loaded rows by status and searches their names and scan IDs. A matching product on page 2 will not appear in a search on page 1. Check the page number and clear the status filter before investigating the [database references](references.md).
