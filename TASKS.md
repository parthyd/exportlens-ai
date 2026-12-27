# ExportLens AI delivery
The full scope is tracked in SPEC.md. This is a local vertical slice.

|Phase|Status|Delivered and remaining work|
|---|---|---|
|1 Foundation|Tested|Next, Fastify, strict TypeScript, Better Auth, local verification and cross-owner denial. Pending PostgreSQL/Prisma, Redis/BullMQ, MinIO, Mailpit, Docker, shared UI packages and multi-member roles. Password reset implemented but untested.|
|2 Shipments|Tested|Create, read, search, private uploads, version history and queue. Preview implemented with native browser support. Implemented editable shipment metadata, duplicate, archive/restore, processing status, list filters and CSV export. Buyer and product directories support CRUD, CSV import and copying into shipments. Pending batch uploads, role-based reviewer selection and server-side pagination.|
|3 Extraction|Tested|Fictional PDFs, CSV duplicate rejection, XLSX, correction UI. Multi-line CSV, XLSX and pipe-delimited PDF templates, editable rows, source row/page markers and English Tesseract OCR tested. Side-by-side PDF.js and spreadsheet evidence, correction drafts, revision history and a single ruled item table tested. Pending general layouts, calibrated confidence, OCR coordinates and AI budgets. AI source validation tested offline only.|
|4 Comparison|Tested|Sample discrepancies, derived evidence, corrections, incomplete checks, coverage, SKU matching, split quantities, partial fulfilment flags and line calculations. Added a cross-shipment queue, reviewer notes, exceptions, automatic rechecks and links to source fields. Pending full rule catalog, configurable tolerances and identity matching across reordered versions.|
|5 Reporting|In progress|PDF download tested. CSV, dashboard counts, events and earlier reports implemented. Added decision exports, filter-aware metrics, monthly activity, scores, destination and discrepancy charts. Pending notifications and report localization.|
|6 Trade intelligence|Pending|No sourced regulatory checks, HS assistant, duties, updates or copilot.|
|7 Commercial|In progress|Marketing entry and signup. Pricing, billing, limits, invites and settings pending.|
|8 Quality|In progress|Type check, 16 Vitest and 10 Pytest cases, Chrome workflow, mobile landing width and screenshot inspection. Pending lint configuration, broader API contract, accessibility, load and abuse tests, additional sample scenarios and clean production build.|
