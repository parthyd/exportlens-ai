# ExportLens AI
Local shipment document review for Indian exporters. Compare up to 50 product lines per supported document. Use fictional data only.

![Review of the fictional shipment](docs/review.png)

## Start on this Mac

From the project directory, run the following if the development server is stopped.

```sh
export PATH="$PWD/.tools/node_modules/.bin:$PATH"
npm run dev
```

Open http://127.0.0.1:3000 using that exact host. For the generated demo, run `cat .data/demo.txt` locally and sign in using the two space-separated values. The browser test ends with the corrected shipment. Open activity and report history to download earlier reviews. To review the originals again create a shipment with a fresh reference and a new account to avoid the duplicate invoice check.

Alternatively choose Create workspace, register with a disposable address and password, then open your verification URL from `.data/mail.txt`. This local mailbox holds sensitive, short-lived verification and reset links. No mail is sent. Create your exporter organization, then a shipment.

## Clean install
Use Node 24, pnpm 10.34.10 and Python 3.13. Tested on macOS with Chrome. No external credentials required.

```sh
pnpm install --frozen-lockfile
python3 -m venv .venv
.venv/bin/python -m pip install -r apps/document-service/requirements.txt
pnpm dev
```

Use Chrome with the running server and run `pnpm browser` in another terminal to exercise the workflow. It adds two fictional users, saves screenshots and creates .data/demo.txt only if absent. Run `pnpm check`, `pnpm test` and `.venv/bin/python -m pytest -q tests/test_extract.py` for type and logic checks.

## Review a shipment
1. Use EXP-2026-001, Northstar Home Retail Ltd and United Kingdom. All sample names are fictional.
2. Upload the matching files from fixtures/documents/original into the three slots. Open Review fields, check against Preview and confirm each version. Enter weights in kg and use ungrouped decimal numbers.
3. Expect 33 completed checks, score 40 and four findings. Choose a finding to assign a reviewer, record a note or accept a documented exception. All deductions remain visible.
4. Replace just the invoice and packing list using fixtures/documents/corrected. The order did not change. Confirm both. Expect 100 and no findings for a fresh organization. Download PDF or CSV. Previous files remain linked under each slot.
5. Regenerate the fictional sample PDFs with `.venv/bin/python fixtures/generate.py`.

## Architecture
- apps/web uses Next App Router, React, Inter and Lucide. Same-origin requests proxy to Fastify. The browser creates reports with pdf-lib.
- apps/api uses Better Auth, Zod and Node SQLite. One verified owner per organization. Private files use random identifiers under .data. A single polling worker processes queued rows and resets interrupted reads at startup.
- apps/document-service runs FastAPI on loopback port 8010. Native PDF text, optional Tesseract, CSV and XLSX feed the label and line-item parser. Supported labels are defined in service.py. Use one Label: value per line or one label and value per spreadsheet row.
- packages/compliance-engine contains decimal comparisons and internal scoring. Tests and docs cover the implemented subset. SPEC.md is the full brief. See TASKS.md for gaps.
- External AI defaults off. To opt in, export the variables from .env.example in the server shell with AI_PROVIDER=openai, ENABLE_EXTERNAL_AI=true, a key and a structured-output model. Restart, then opt into document processing under Notification and privacy settings. This allows up to 12,000 text characters from unmatched documents to be sent to OpenAI. Question routing is a separate, per-question choice. The page and value validation has offline tests. The live provider has not been tested. No budget enforcement. Keep off for confidential data.

## Troubleshooting
Node SQLite requires a modern runtime. Check node -v if authentication startup fails. Keep ports 3000, 4000 and 8010 available. Check http://127.0.0.1:8010/docs for extraction service health. If extraction fails, edit fields manually. For English OCR run `sh scripts/setup-ocr.sh` from the project root and restart the services. The script installs an optional Python Tesseract binding and checks the English model checksum. A system tesseract executable on PATH can also serve as a fallback. Use one server instance per data directory. Never publish the development server or .data.

## Manage shipments and directories
Open Buyers or Products to create, edit, filter or remove reusable records. Import CSV accepts UTF-8 files up to 500 KB with a header and up to 500 data rows. Expand Import CSV for all supported column names. A duplicate buyer name or SKU within your workspace cancels the batch. Example fictional files follow.

```csv
buyer,destination,currency,incoterm
Northstar Home Retail Ltd,United Kingdom,USD,FOB
```

```csv
product,sku,unit,origin
Cotton Bedsheet Set,CBS-001,sets,India
```

Choose a saved record in the shipment editor to copy its details. Shipments retain their own values after directory changes. Duplicate creates a fresh draft with a new reference and no documents. Edit shipment records a fresh review and preserves earlier report headers. Archive moves a shipment into the Archived scope, where it remains readable and downloadable. Restore it to resume editing. Archive is unavailable while files are processing.

Use the dashboard filters to narrow by creation date (UTC), reviewer, destination, status or review outcome. Export CSV includes all matching rows across pages. Reviewer is a free-text assignment. It grants no access. The local dashboard loads the full workspace in memory. Entered metadata does not contribute to document comparison scores.

The Chrome test edits the sample reference to EXP-2026-002, changes its origin to a fictional value and leaves one archived duplicate. Its previous reports keep the initial reference.

## Multi-product review
Create a shipment for Fictional Home Retail in the United Kingdom. Use the following files from `fixtures/documents/multiple/` and confirm each document after checking its fields.

|Slot|File|
|---|---|
|Purchase order|Purchase order.csv|
|Commercial invoice|Commercial invoice.pdf|
|Packing list|Packing list.xlsx|

The two invoice products appear in reverse order. The packing list splits CBS-001 into six and four sets, matching the ten ordered. TWL-002 has four pieces packed against five invoiced. The review scores 85. In this fictional exercise, change the second packing row quantity to five and confirm again. The score becomes 100 and the original extracted quantity remains available. For actual shipments only change extracted values to match the document. Replace a wrong source document with a corrected file.

To test OCR, use Scan.png in place of the invoice. Verify all highlighted fields and compare line counts against the original. Regenerate this example with `.venv/bin/python fixtures/multi.py`.

### Supported tables
Use label/value rows for document metadata, followed by a header and up to 50 item rows. Put each value in its own spreadsheet cell or delimit PDF text columns with vertical bars. Use the active XLSX sheet. Store SKUs and HS codes as text to preserve leading zeroes. Example invoice table follows.

```text
SKU | Product | Quantity | Unit | HS | Price | Line
TWL-002 | Hand towel | 5 | pcs | 004321 | 4.00 | 20.00
CBS-001 | Cotton sheet | 10 | sets | 001234 | 12.50 | 125.00
```

SKU and Quantity identify the header. Packing lists can omit Price and Line. Use one currency per document. Unmatched SKUs, missing fields, mixed units or conflicting prices require manual review. Confirming does not alter the original file or the extracted source values.

![Fictional multi-product review](docs/multiple.png)


## Review original documents and save corrections

Choose **Review fields** on a processed document. Select an input to check its original value alongside the editable data. The PDF.js viewer supports zoom and page navigation. A yellow highlight indicates a unique matching phrase on that PDF page. Repeated amounts, rotated pages and scans may show only a page reference. CSV and XLSX previews show the parsed data, with the source cell highlighted when available. The XLSX preview uses cached values from the active sheet. Download the original for formulas and formatting.

**Save draft** records changes and marks that document as awaiting review. The score remains provisional until you confirm all current documents. Use **Previous** and **Next** to switch between processed documents. **Saved versions** lists field changes for the current file version. Confirming fields saves another revision and reruns comparisons. Original uploads and extraction results stay unchanged.

Older uploads keep their original metadata. To try the new cell and PDF highlights, use a new shipment. In the multi-product example you can substitute `fixtures/documents/multiple/Ruled invoice.pdf` for the pipe-delimited invoice. This fictional invoice uses alternate labels and a bordered item table. Regenerate it with `.venv/bin/python fixtures/ruled.py`.

![Side-by-side review of a fictional purchase order](docs/evidence.png)

## Investigate discrepancies
From Shipments, open **Discrepancies** to review the latest findings across active shipments. Filter by shipment, severity, status, category, document or reviewer. Select a row for evidence, the suggested correction, related document links and decision history. Pending checks remain separate in the shipment view.

Confirm all three documents to save a decision. Choose Open or In review to add an internal note or assign a reviewer. Every update requires a reason. Accepted exceptions retain their underlying result and deduction. False positive is available for review suggestions only. To correct a measured mismatch, verify the source, replace the affected file or correct its extraction and confirm again.

The latest decision carries over to an identical rerun when versions, field values, document states, ruleset and finding evidence still match. Changing any document or saving a draft starts a fresh review. Earlier notes remain in prior reports. Finding history shows Resolved when the corresponding check passes on a confirmed recheck. A changed or unmatchable finding is Superseded. Product checks conservatively require matching SKU sequences. These states are internal review decisions.

![Decision history on a fictional shipment](docs/decision.png)

## Dashboard metrics
Dashboard filters apply to all matching shipments across pages. Full coverage means every emitted check completed, even if some failed. The average includes only full-coverage latest scores. Need review counts shipments with outstanding findings, extraction awaiting review, a failed extraction or incomplete checks with three files present. Open critical counts unresolved 30-point findings. Processed files counts all versions currently in Review or Confirmed state.

The Activity selector switches between volume, score, document activity, destinations and outstanding finding categories. Monthly views show up to six populated UTC months. Review scores are grouped by shipment creation month, and processed files by upload month. The dashboard shows links to critical items when present, otherwise recent uploads.

![Filtered shipment dashboard](docs/analytics.png)

## Trade intelligence
Open a shipment and choose **Trade intelligence** for classification research, US, UK and EU destination references, authorized JSON imports and the manual duty calculator. No API keys are needed. See [coverage, official sources and worked examples](docs/product/trade-intelligence.md).

![Manual estimate using fictional figures](docs/duty.png)

## Shipment copilot

Open a shipment and select **Copilot**. Try “Why is the shipment score low?”, “What is the invoice number?” or “Compare the invoice with the packing list.” Use the scope dropdown to narrow document questions. Score and missing-document questions apply to the shipment. Follow the filename links to compare the cited PDF page or spreadsheet row against the original. An older answer is a snapshot and may no longer match current findings.

![Shipment copilot with fictional document evidence](docs/copilot.png)

The local assistant matches supported question patterns and retrieves saved fields, report checks and review decisions. Answers stream as structured sections. No model is required. A configured OpenAI provider can optionally classify the next question. This sends the question text, including anything you paste, without the shipment files or prior conversation. The server selects the answer from local data. Live AI routing has not been tested. Do not send confidential material.

## Notification center

Use the bell to see document results, critical findings, completed analyses and reviewer assignments. Choose **Notification and privacy settings** to change future alerts. The inbox starts with new activity. Authentication links continue to use the private file at `.data/mail.txt`.

![Local notification center](docs/inbox.png)

Email copies are off by default. On Apple Silicon macOS, run `sh scripts/setup-mailpit.sh` once before starting the app. This installs the checksum-checked Mailpit binary inside the ignored .tools directory. The development command starts Mailpit if installed there. On other platforms run a local Mailpit instance bound to 127.0.0.1 on SMTP port 1025 and HTTP port 8025. Only enable email copies when that SMTP port is a local capture service with forwarding disabled. View test mail at http://127.0.0.1:8025. Nothing is sent to an external mailbox in this setup. Delivery is retried up to three times after the first failure. Local mail is shared across test accounts on this computer. Keep it private.
