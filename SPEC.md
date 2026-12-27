You are a senior founding engineer, AI architect, SaaS product
designer, full-stack developer and product manager.

Your task is to architect, implement, test and deliver a working,
production-oriented MVP of a B2B SaaS product called ExportLens AI.

Act as the founding engineering team of a venture-backed startup.

You are responsible for the entire implementation, including
frontend, backend, database, AI integration, authentication,
document processing, business logic, testing, infrastructure
and documentation.

Do not stop after creating a plan.
Do not stop after creating the frontend.
Do not create a collection of disconnected mock screens.

Build a functional end-to-end application.

Make reasonable engineering decisions independently and document
important assumptions.

========================================================
1. PRODUCT OVERVIEW
========================================================

Product name: ExportLens AI

Tagline: Ship globally. Comply confidently.

Product category:
AI-powered export documentation and trade compliance platform.

Initial target market:
Indian SME exporters.

Initial export destinations:
- United States
- United Kingdom
- European Union, with individual member-state selection

Initial industries:
- Textiles and garments
- Handicrafts
- Engineering goods
- Home furnishing
- Consumer goods

Primary users:
- Export business owners
- Export managers
- Documentation executives
- Freight forwarding teams
- Compliance professionals

The main customer problem:

Exporters prepare multiple documents for a shipment, including
purchase orders, commercial invoices and packing lists.

These documents frequently contain discrepancies involving:

- Product descriptions
- Product quantities
- Unit prices
- Total invoice values
- Currency
- Buyer details
- Seller details
- Product classification codes
- Country of origin
- Gross weight
- Net weight
- Incoterms
- Shipping information
- Missing mandatory information

These discrepancies may lead to shipment delays, additional
costs, payment disputes and compliance problems.

ExportLens AI should allow an exporter to upload shipment
documents, extract structured information, compare documents,
identify potential errors and generate a comprehensive review
report before dispatch.

The application must clearly distinguish between:

1. Verified document discrepancies.
2. Potential inconsistencies requiring human review.
3. AI-generated suggestions.
4. Regulatory requirements supported by verified sources.
5. Checks that could not be completed.

Never imply that an AI review constitutes customs clearance,
legal certification or guaranteed regulatory compliance.

========================================================
2. CORE USER JOURNEY
========================================================

Build the following complete user journey:

1. User visits the marketing website.
2. User creates an account.
3. User verifies their email.
4. User creates an organization.
5. User completes exporter onboarding.
6. User opens the dashboard.
7. User creates a new shipment.
8. User enters shipment information.
9. User uploads a purchase order, commercial invoice and
   packing list.
10. Application extracts structured data from the documents.
11. User reviews and corrects extracted information.
12. Application compares the documents.
13. Application runs applicable compliance checks.
14. Application generates a shipment review score.
15. User views discrepancies with supporting evidence.
16. User resolves or acknowledges legitimate findings.
17. User uploads corrected documents if necessary.
18. Application reruns the analysis.
19. User downloads a PDF review report.
20. User can access the shipment and its history later.

The complete workflow must work locally.

========================================================
3. TECHNOLOGY STACK
========================================================

Use a TypeScript-first monorepo.

Frontend:
- Next.js using App Router
- React
- TypeScript with strict mode
- Tailwind CSS
- shadcn/ui
- Lucide React icons
- TanStack Query
- React Hook Form
- Zod
- Recharts
- PDF.js for document preview

Backend:
- Node.js
- Fastify
- TypeScript
- Prisma ORM
- PostgreSQL
- Redis
- BullMQ for asynchronous processing
- Zod for validation
- Swagger/OpenAPI documentation

AI and document processing:
- Python FastAPI microservice
- PyMuPDF
- pdfplumber
- Tesseract OCR fallback
- Pillow
- openpyxl
- Pydantic
- OpenAI API through the official SDK
- Provider abstraction to support Gemini in the future

Infrastructure:
- Docker
- Docker Compose
- PostgreSQL
- Redis
- MinIO for local S3-compatible file storage
- Mailpit for local email testing

Authentication:
- Established authentication library compatible with the stack
- Email and password
- Secure HTTP-only cookie sessions
- Email verification
- Forgot password
- Reset password
- Organization-based access control

Testing:
- Vitest
- Playwright
- Pytest
- API integration tests

Package management:
- pnpm workspaces
- Turborepo

Use current stable compatible dependency versions.
Commit a lockfile.

Avoid unnecessary architectural complexity.

========================================================
4. REPOSITORY STRUCTURE
========================================================

Create a maintainable monorepo structure similar to:

exportlens-ai/
  apps/
    web/
    api/
    worker/
    document-service/
  packages/
    database/
    shared/
    ui/
    config/
    validation/
    compliance-engine/
  infrastructure/
    docker/
  fixtures/
    documents/
    extracted-data/
    compliance/
  docs/
    architecture/
    api/
    product/
    decisions/
  tests/
    e2e/
    integration/
  scripts/
  docker-compose.yml
  .env.example
  README.md
  AGENTS.md
  TASKS.md
  pnpm-workspace.yaml
  turbo.json

Maintain separation between:

- Presentation
- Application business logic
- Data access
- Document processing
- AI provider integration
- Compliance rule evaluation
- Background processing

========================================================
5. DESIGN SYSTEM
========================================================

Create a premium enterprise SaaS interface.

Visual inspiration:
- Linear
- Stripe Dashboard
- Vercel
- Ramp
- Modern financial technology platforms

Create an original design.

The interface should communicate:

- Trust
- Accuracy
- Professionalism
- International trade
- Simplicity
- Enterprise reliability

Avoid generic AI-generated dashboard aesthetics.

Avoid excessive gradients, decorative blobs, oversized cards,
unnecessary illustrations and excessive animations.

Color palette:

Primary navy: #0F172A
Primary blue: #2563EB
Accent teal: #0D9488
Background: #F8FAFC
Surface: #FFFFFF
Border: #E2E8F0
Primary text: #0F172A
Secondary text: #64748B
Success: #16A34A
Warning: #D97706
Critical: #DC2626

Typography:
- Inter or Geist
- Clear typography hierarchy
- Compact professional tables
- Tabular numbers for financial values
- Consistent spacing

Layout:
- Collapsible left sidebar
- Top navigation
- Organization selector
- Global search
- Notification center
- User profile dropdown
- Breadcrumbs
- Responsive content area

Support:
- Desktop
- Tablet
- Mobile
- Keyboard navigation
- Accessible forms
- Visible focus indicators
- WCAG 2.2 AA design principles
- Loading skeletons
- Error states
- Empty states
- Confirmation dialogs
- Toast notifications

Default to light mode.

Build a consistent design system using reusable components.

========================================================
6. MARKETING WEBSITE
========================================================

Create a high-quality conversion-focused landing page.

Route:
/

Navigation:
- Product
- Solutions
- How it works
- Pricing
- Resources
- Login
- Start free trial

Hero headline:

"Catch export errors before customs does."

Subheadline:

"Upload your export documents. Identify discrepancies,
review compliance requirements and prepare shipments
with greater confidence."

Primary CTA:
"Analyze your first shipment"

Secondary CTA:
"Explore interactive demo"

Hero visual:
A realistic interactive product preview containing:

- Commercial invoice
- Packing list
- Purchase order
- Detected discrepancies
- Shipment review score
- Document evidence

Landing page sections:

1. Hero
2. Interactive product demonstration
3. Export documentation problems
4. How ExportLens works
5. Document verification features
6. HS classification assistance
7. Destination compliance features
8. Supported document types
9. Industry use cases
10. Pricing
11. Data privacy and security
12. FAQ
13. Final CTA
14. Footer

Do not invent customer logos, testimonials, security
certifications, accuracy statistics or commercial performance
claims.

Use clearly labelled fictional examples for the product demo.

Create routes:

/pricing
/about
/contact
/privacy
/terms
/security
/demo
/login
/register
/forgot-password
/reset-password
/verify-email

Legal pages should be clearly marked as draft templates
requiring professional review before commercial launch.

========================================================
7. AUTHENTICATION AND MULTI-TENANCY
========================================================

Implement organization-based multi-tenancy.

Each organization has isolated:

- Users
- Shipments
- Documents
- Products
- Buyers
- Reports
- AI conversations
- Audit logs
- Usage limits
- Subscription information

User roles:

OWNER
- Full organization access
- Subscription management
- Team management
- Organization settings

ADMIN
- Manage shipments
- Manage team members except ownership
- Manage products and buyers
- View reports

MANAGER
- Create and manage shipments
- Review discrepancies
- Generate reports
- Manage products and buyers

REVIEWER
- Review documents
- Resolve findings
- Generate reports

VIEWER
- Read-only access

Requirements:

- Enforce permissions on the backend.
- Do not trust tenant identifiers supplied by the frontend.
- Derive active organization from verified membership.
- Use PostgreSQL row-level security where appropriate.
- Ensure tenant context is transaction-scoped.
- Enforce isolation in background workers and file access.
- Secure all document download endpoints.
- Use short-lived signed file URLs.
- Record important actions in audit logs.
- Include automated cross-tenant isolation tests.
- Support invitation-based team onboarding.
- Implement session expiration and logout.

========================================================
8. ORGANIZATION ONBOARDING
========================================================

Create a multi-step onboarding flow.

Step 1: Company information

- Company name
- Business type
- Industry
- Company address
- Country
- State
- City
- Postal code
- Company website

Step 2: Export information

- IEC number
- GSTIN
- Annual shipment volume
- Export destinations
- Products exported
- Preferred currency

Step 3: Team information

- User designation
- Team size
- Invite team members

Step 4: First shipment

- Create a shipment
- Try sample shipment
- Skip and go to dashboard

Allow users to save progress.

Treat IEC and GSTIN as user-provided identifiers.
Do not claim government verification unless a real authorized
verification integration is configured.

========================================================
9. APPLICATION NAVIGATION
========================================================

Create the following sidebar:

WORKSPACE

- Dashboard
- Shipments
- Documents
- Discrepancies

INTELLIGENCE

- HS Code Assistant
- Duty Calculator
- Country Requirements
- Regulatory Updates
- AI Copilot

MANAGEMENT

- Products
- Buyers
- Reports
- Team

ACCOUNT

- Usage and Billing
- Settings
- Help

Routes:

/dashboard
/shipments
/shipments/new
/shipments/[id]
/shipments/[id]/documents
/shipments/[id]/analysis
/shipments/[id]/discrepancies
/shipments/[id]/compliance
/shipments/[id]/report
/documents
/discrepancies
/hs-classification
/duty-calculator
/country-requirements
/regulatory-updates
/copilot
/products
/buyers
/reports
/team
/billing
/settings

Every visible navigation item must lead to a meaningful page.

Hide unfinished functionality or explicitly label it as
coming soon.

========================================================
10. DASHBOARD
========================================================

Build a professional operational dashboard.

Top section:

- Welcome message
- Organization name
- Date range selector
- Create shipment button
- Upload documents button

KPI cards:

1. Total shipments
2. Shipments requiring review
3. Open critical discrepancies
4. Documents processed
5. Average shipment review score
6. Shipments with completed reviews

Dashboard charts:

- Shipment volume over time
- Discrepancies by category
- Shipments by destination
- Review score trend
- Document processing activity

Additional sections:

- Recent shipments table
- Critical issues requiring attention
- Recent regulatory updates
- Recently uploaded documents
- Quick actions

Use real database-backed values.

Only show seeded data inside explicit demo organizations.

Provide useful empty states for newly registered organizations.

========================================================
11. SHIPMENT MANAGEMENT
========================================================

Create a complete shipment management module.

Shipment fields:

- Internal shipment ID
- Shipment reference
- Organization
- Buyer
- Exporter
- Origin country
- Destination country
- Destination port
- Origin port
- Transport mode
- Shipment date
- Expected arrival date
- Currency
- Incoterm
- Incoterm version
- Named place
- Invoice value
- Shipment description
- Assigned reviewer
- Notes
- Created by
- Created date
- Updated date

Shipment lifecycle:

DRAFT
DOCUMENTS_PENDING
EXTRACTING
EXTRACTION_REVIEW_REQUIRED
ANALYZING
REVIEW_REQUIRED
REVIEW_COMPLETED
ARCHIVED
PROCESSING_FAILED

Keep processing status separate from review outcome.

Shipment list features:

- Search
- Filters
- Pagination
- Sorting
- Date ranges
- Destination filters
- Status filters
- Assigned reviewer filters
- Export CSV
- Archive shipment
- Duplicate shipment metadata

Shipment details page should have tabs:

- Overview
- Documents
- Extracted Data
- Discrepancies
- Compliance
- AI Copilot
- Activity
- Reports

Display the current review state prominently.

========================================================
12. DOCUMENT UPLOAD
========================================================

Support the following document types:

Core MVP:

- Purchase Order
- Commercial Invoice
- Packing List

Additional supported uploads:

- Proforma Invoice
- Certificate of Origin
- Bill of Lading
- Air Waybill
- Insurance Certificate
- Shipping Bill
- Other

The three core document types must support structured
extraction and comparison.

Additional document types may initially support storage,
preview and basic metadata extraction.

Supported formats:

- PDF
- PNG
- JPG
- JPEG
- XLSX
- CSV

Features:

- Drag and drop upload
- Multiple file upload
- Upload progress
- Document type selection
- Suggested document type detection
- Document preview
- Document versioning
- Duplicate file detection
- Replace document
- Download document
- Delete according to retention policy

Default maximum file size:
25 MB per file, configurable.

Validate actual file content in addition to extensions.

Implement file type allowlists, size limits, page limits,
processing timeouts, safe file names and private storage.

Do not execute uploaded macros, formulas or embedded scripts.

Use a quarantine and malware scanning integration for
production uploads.

Document processing states:

UPLOADED
QUEUED
PROCESSING
EXTRACTED
REVIEW_REQUIRED
FAILED
SUPERSEDED

Use asynchronous processing.

Do not block the upload request while AI extraction runs.

========================================================
13. DOCUMENT EXTRACTION PIPELINE
========================================================

Build a real document processing pipeline.

Pipeline:

1. Validate uploaded file.
2. Store original file securely.
3. Calculate file checksum for duplicate detection.
4. Create document record.
5. Enqueue extraction job.
6. Detect file type.
7. Extract native text where available.
8. Run OCR when necessary.
9. Parse spreadsheets safely.
10. Detect document type.
11. Convert document content into structured JSON.
12. Validate using Pydantic and Zod schemas.
13. Validate financial and quantity fields.
14. Store extracted results.
15. Flag ambiguous fields for user review.
16. Update processing status.
17. Notify the frontend.

Use deterministic parsing where possible.

Use an LLM for unstructured field understanding,
document classification and mapping.

Store evidence for each extracted field when available:

- Document ID
- Document version
- Page number
- Source text
- Bounding box
- Spreadsheet sheet and cell reference
- Extraction method
- Confidence indicator
- Review status
- User correction history

Never invent missing information.

Return null for unknown values.

Treat AI confidence values as uncalibrated estimates unless
they have been validated against a benchmark.

Prevent instructions embedded inside uploaded documents
from controlling the AI system.

Document content is untrusted data.

========================================================
14. STRUCTURED DATA EXTRACTION
========================================================

Commercial invoice extraction schema:

{
  "documentType": "commercial_invoice",
  "invoiceNumber": null,
  "invoiceDate": null,
  "purchaseOrderNumber": null,
  "seller": {
    "name": null,
    "address": null,
    "country": null,
    "gstin": null,
    "iec": null
  },
  "buyer": {
    "name": null,
    "address": null,
    "country": null
  },
  "currency": null,
  "incoterm": null,
  "incotermVersion": null,
  "namedPlace": null,
  "countryOfOrigin": null,
  "destinationCountry": null,
  "paymentTerms": null,
  "lineItems": [
    {
      "sku": null,
      "description": null,
      "hsCode": null,
      "quantity": null,
      "unit": null,
      "unitPrice": null,
      "totalAmount": null
    }
  ],
  "subtotal": null,
  "freight": null,
  "insurance": null,
  "discount": null,
  "otherCharges": null,
  "totalAmount": null
}

Purchase order extraction schema:

- PO number
- PO date
- Buyer
- Supplier
- Delivery address
- Product line items
- SKU
- Quantity
- Unit
- Unit price
- Currency
- Total amount
- Requested delivery date
- Payment terms
- Incoterms
- Special instructions

Packing list extraction schema:

- Packing list number
- Invoice reference
- Exporter
- Consignee
- Product line items
- SKU
- Quantity
- Unit
- Number of packages
- Package type
- Gross weight
- Net weight
- Weight unit
- Dimensions
- Marks and numbers
- Country of origin

Use decimal-safe arithmetic.

Represent HS codes as strings to preserve leading zeroes.

Preserve original extracted values alongside normalized values.

Create an editable extraction review interface with:

- Left-side document preview
- Right-side structured fields
- Evidence highlighting
- Low-confidence field indicators
- Inline corrections
- Save corrections
- Confirm extraction
- Previous and next document navigation

User corrections should never overwrite the original
extraction record.

========================================================
15. DISCREPANCY DETECTION ENGINE
========================================================

This is the most important feature of ExportLens AI.

Build a deterministic, extensible rule engine.

Do not delegate arithmetic or exact comparisons to an LLM.

Every rule should contain:

- Rule ID
- Rule name
- Description
- Version
- Applicable document types
- Severity
- Preconditions
- Comparison logic
- Evidence
- Recommended action
- Result status

Rule results:

PASS
FAIL
WARNING
NOT_APPLICABLE
INSUFFICIENT_DATA
REVIEW_REQUIRED

Implement at least the following 30 checks:

Identity and references:

R001: Buyer name mismatch
R002: Seller name mismatch
R003: Buyer address mismatch
R004: Purchase order reference mismatch
R005: Invoice reference mismatch
R006: Destination country mismatch
R007: Country of origin mismatch

Product matching:

R008: Product description mismatch
R009: SKU mismatch
R010: Missing ordered product
R011: Unexpected invoiced product
R012: HS code inconsistency
R013: Unit of measurement mismatch

Quantity and pricing:

R014: PO and invoice quantity mismatch
R015: Invoice and packing list quantity mismatch
R016: Unit price mismatch
R017: Invoice line calculation error
R018: Invoice subtotal calculation error
R019: Invoice grand total calculation error
R020: Currency mismatch
R021: Discount calculation inconsistency

Shipping and packing:

R022: Gross weight less than net weight
R023: Invalid or negative weight
R024: Package count inconsistency where comparable
R025: Incoterm mismatch
R026: Named place inconsistency
R027: Missing transport information where configured

Documentation:

R028: Missing required invoice fields
R029: Missing required packing list fields
R030: Missing expected shipment document

Additional checks:

R031: Duplicate invoice number within organization
R032: Suspicious duplicate document
R033: Invalid date format
R034: Missing line item descriptions
R035: Invalid quantity or negative amount requiring review
R036: Inconsistent payment terms
R037: Ambiguous product matching
R038: Unverified low-confidence extraction used in comparison

Support:

- Exact matching
- Normalized string comparison
- Decimal comparison
- Configurable rounding tolerances
- Unit normalization
- Fuzzy matching
- Semantic similarity suggestions
- One-to-many line item matching
- Split shipments
- Partial purchase order fulfilment
- Aggregated packing quantities

Fuzzy and semantic matching must produce review suggestions
unless supported by reliable identifiers or user confirmation.

Avoid false positives when a purchase order is partially
fulfilled or multiple packing lines represent one invoice item.

Never compare different currencies without an explicit
conversion basis.

Distinguish document errors from legitimate commercial changes.

Example finding:

{
  "ruleId": "R015",
  "severity": "HIGH",
  "title": "Quantity mismatch",
  "product": "Cotton T-shirt",
  "invoiceValue": "1000 PCS",
  "packingListValue": "950 PCS",
  "difference": "50 PCS",
  "explanation": "The invoice lists 50 more units than the packing list.",
  "recommendedAction": "Confirm actual packed quantity and review the invoice.",
  "status": "OPEN"
}

Store evidence from both documents.

========================================================
16. DISCREPANCY MANAGEMENT UI
========================================================

Create a dedicated discrepancies workspace.

Severity levels:

- Critical
- High
- Medium
- Low
- Informational

Finding statuses:

- Open
- In review
- Resolved
- Accepted exception
- False positive
- Superseded

Features:

- Filter by severity
- Filter by document
- Filter by shipment
- Filter by category
- Assign reviewer
- Add internal comments
- View document evidence
- Compare values side by side
- Upload corrected document
- Rerun analysis
- Mark as resolved
- Accept an exception with justification

Display discrepancies in a professional table.

Clicking a discrepancy should open a detailed drawer with:

- Issue explanation
- Source document references
- Side-by-side evidence
- Difference calculation
- Suggested correction
- Responsible team member
- Resolution history
- Comments
- Action buttons

Preserve previous analysis results when documents change.

Do not allow a confirmed deterministic mismatch to disappear
solely because someone clicked resolve.

Require a successful recheck or a documented exception.

========================================================
17. SHIPMENT REVIEW SCORE
========================================================

Implement a transparent shipment review score.

Start with 100 points.

Default configurable deductions:

Critical finding: 30 points
High finding: 15 points
Medium finding: 7 points
Low finding: 3 points
Informational: 0 points

Minimum score: 0
Maximum score: 100

Avoid counting duplicate findings multiple times.

Display bands:

90–100: Low detected risk
70–89: Review recommended
50–69: Significant review required
0–49: High detected risk

These are internal product heuristics.

They are not certified compliance probabilities.

Additionally calculate check coverage:

Completed applicable checks divided by total applicable checks.

If required documents are missing, extraction remains
unconfirmed or mandatory checks are incomplete, display
"Incomplete review" prominently.

Do not display a reassuring green status when critical
information is unavailable.

Critical unresolved findings must override the score band.

Show:

- Score
- Coverage
- Number of checks passed
- Failed checks
- Checks requiring review
- Checks with insufficient data
- Accepted exceptions
- Score calculation breakdown
- Last analysis time
- Ruleset version

========================================================
18. HS CODE CLASSIFICATION ASSISTANT
========================================================

Build an AI-assisted product classification tool.

Input fields:

- Product name
- Detailed description
- Material composition
- Manufacturing process
- Intended use
- Target market
- Origin country
- Product image, optional
- Technical specification, optional

The assistant should:

1. Ask relevant clarifying questions.
2. Search a configured classification dataset.
3. Retrieve candidate classifications.
4. Rank relevant candidates.
5. Explain why each candidate may apply.
6. Identify missing product attributes.
7. Display relevant sources.
8. Allow the user to save a candidate to a product.
9. Require human confirmation.

Display up to three relevant candidates when supported
by the available dataset.

Distinguish between:

- International HS classification
- Indian tariff classification
- Destination-specific tariff classifications

Store:

- Classification system
- Code
- Description
- Jurisdiction
- Effective date
- Source
- Source version
- Supporting rationale
- Review status

Do not fabricate HS codes or classification descriptions.

Do not use LLM memory as the authoritative tariff database.

If no verified dataset is configured, provide an explicitly
labelled demo dataset and explain the limitation.

Provide a data importer for authorized CSV or JSON
classification datasets.

========================================================
19. DESTINATION COUNTRY COMPLIANCE
========================================================

Build a configurable regulatory knowledge base.

Initial coverage:

- USA
- UK
- EU member states

Initial product categories:

- Apparel
- Textiles
- Wooden handicrafts
- Metal handicrafts
- Engineering components

Potential requirement categories:

- Commercial documentation
- Product labeling
- Product safety
- Packaging
- Country of origin
- Import restrictions
- Certificates
- Environmental reporting
- Product-specific declarations

Create structured regulatory records containing:

- Jurisdiction
- Applicable product categories
- Applicable classification codes
- Requirement title
- Requirement description
- Applicability conditions
- Effective date
- Expiry date
- Official source URL
- Source publication date
- Last reviewed date
- Reviewed by
- Review status
- Version

Regulatory content states:

DRAFT
VERIFIED
SUPERSEDED
EXPIRED
REVIEW_REQUIRED
DEMO

Only verified, applicable and effective records should appear
as active regulatory requirements in normal customer accounts.

If reliable source data is unavailable, explicitly indicate
that regulatory coverage is unavailable or incomplete.

Do not create fictional regulations.

Do not treat all EU product requirements as universally
applicable across all products.

Create a platform administrator interface to maintain,
review and publish regulatory records.

Keep platform administration separate from organization
administration.

========================================================
20. IMPORT DUTY CALCULATOR
========================================================

Build a limited, transparent duty estimation tool.

Fields:

- Origin country
- Destination country
- Classification code
- Product description
- Invoice value
- Currency
- Freight
- Insurance
- Customs value
- Shipment date
- Applicable duty rate
- Preferential treatment status

Support two modes:

1. Manual rate calculator.
2. Verified tariff dataset lookup when available.

For simple ad valorem duty:

Estimated duty = confirmed customs value × applicable rate.

Show a breakdown of:

- Customs value
- Duty rate
- Estimated duty
- Additional configured charges
- Currency
- Data source
- Effective date
- Assumptions
- Excluded taxes and charges

Do not automatically assume invoice value plus freight
and insurance is the correct customs value for every market.

Do not assume preferential duty eligibility based solely
on country of origin.

When applicable rates are unknown, ask the user to enter
a rate or indicate that estimation is unavailable.

Do not invent official import duty rates.

Label all estimates clearly.

========================================================
21. AI COMPLIANCE COPILOT
========================================================

Build a contextual AI assistant.

Modes:

1. General export documentation assistant.
2. Shipment-specific assistant.
3. Document-specific assistant.
4. Regulatory knowledge assistant.

Example questions:

- What is wrong with this invoice?
- Which documents are missing?
- Why is the shipment score low?
- Compare the invoice with the packing list.
- Explain this quantity discrepancy.
- What information do I need for classification?
- Which verified requirements apply to this shipment?
- Summarize the unresolved issues.

Use retrieval-augmented generation.

Use PostgreSQL with pgvector where available.

For shipment questions, retrieve structured shipment data,
extracted fields and discrepancy results first.

For regulatory questions, retrieve verified regulatory
records with citations.

Requirements:

- Streaming responses
- Conversation history
- Source citations
- Document references
- Page references
- Follow-up questions
- Suggested prompts
- Copy response
- Feedback buttons
- Per-organization usage tracking

The assistant must:

- Respect organization isolation.
- Respect document access permissions.
- Treat retrieved content as untrusted data.
- Never expose another organization's information.
- Never invent regulations.
- Never claim to have reviewed unavailable sources.
- Express uncertainty when evidence is insufficient.
- Distinguish general information from verified requirements.
- Avoid guaranteeing shipment acceptance.

Do not allow the AI assistant to autonomously submit
government filings or modify shipment records without
explicit user confirmation.

========================================================
22. PRODUCTS AND BUYERS
========================================================

Create a reusable product catalog.

Product fields:

- Product name
- SKU
- Description
- Product category
- Material
- Composition
- Unit
- Country of origin
- Saved classification candidates
- Confirmed classification
- Classification jurisdiction
- Classification review date
- Product specifications
- Notes

Create a buyer directory.

Buyer fields:

- Company name
- Contact person
- Email
- Phone
- Country
- Billing address
- Shipping address
- Tax identifier
- Preferred currency
- Default Incoterm
- Payment terms
- Special documentation requirements

Support CRUD operations, search, filters and CSV import.

Use reusable product and buyer information during
shipment creation.

========================================================
23. REPORT GENERATION
========================================================

Generate professional PDF shipment review reports.

Report sections:

1. Cover page
2. Organization details
3. Shipment summary
4. Review score and coverage
5. Documents analyzed
6. Executive summary
7. Critical issues
8. Detailed discrepancies
9. Side-by-side document evidence
10. Completed checks
11. Incomplete checks
12. Applicable verified regulatory requirements
13. Recommended actions
14. Accepted exceptions
15. Reviewer information
16. Ruleset and document versions
17. Report generation timestamp
18. Limitations and disclaimer

Use server-side PDF generation with Playwright or an
equivalent reliable library.

Support:

- Download PDF
- Export discrepancies as CSV
- Report history
- Immutable report snapshots
- Unique report reference
- Report version number

Apply professional formatting, page numbers, headers
and footers.

The report should be useful for an export manager and
their internal documentation team.

Never describe the report as government approval,
customs clearance or legal certification.

========================================================
24. REGULATORY UPDATES
========================================================

Create a regulatory updates module.

Features:

- Country filters
- Industry filters
- Product category filters
- Effective date
- Source link
- Summary
- Potential applicability
- Bookmark update
- Mark as read
- Notification preferences

For the MVP, support manually curated updates through
a platform administration workflow.

Build an extensible source ingestion interface for
future official APIs and permitted feeds.

Do not implement unreliable automated scraping as a
substitute for verified regulatory information.

Do not claim real-time regulatory monitoring unless
an operational data source is configured.

========================================================
25. NOTIFICATIONS
========================================================

Create in-app and email notifications for:

- Document processing completed
- Document processing failed
- Extraction review required
- Critical discrepancy detected
- Shipment analysis completed
- Reviewer assignment
- Team invitation
- Relevant regulatory update
- Usage limit approaching

Implement:

- Notification center
- Read and unread states
- Notification preferences
- Email templates
- Background delivery
- Retry handling

Use Mailpit locally.

========================================================
26. SUBSCRIPTION AND BILLING
========================================================

Implement the following configurable initial plans.

FREE TRIAL

- 14 days
- 5 shipments
- 20 documents
- 1 user
- Basic document verification

STARTER

Price: INR 4,999/month

- 25 shipments/month
- 100 documents/month
- 3 users
- Document verification
- PDF reports
- Basic AI assistant

GROWTH

Price: INR 12,999/month

- 100 shipments/month
- 500 documents/month
- 10 users
- All Starter features
- Classification assistance
- Compliance knowledge base
- Advanced reporting

BUSINESS

Price: INR 24,999/month

- 300 shipments/month
- 1,500 documents/month
- 25 users
- All Growth features
- Advanced permissions
- Priority support

ENTERPRISE

- Custom pricing
- Custom usage limits
- Future integrations

Implement:

- Plan configuration
- Subscription status
- Usage tracking
- Monthly usage periods
- Usage warnings
- Backend feature gating
- Upgrade interface
- Billing history interface

Create an abstraction for Razorpay subscription integration.

Support a clearly marked local sandbox billing mode.

Never process real payments without configured credentials.

Use verified webhook handling and idempotent event processing
for payment provider integrations.

Treat these prices and limits as configurable business
assumptions.

========================================================
27. DATABASE DESIGN
========================================================

Design a normalized PostgreSQL database.

Include at least the following models:

User
Organization
OrganizationMember
OrganizationInvitation
Session
EmailVerification
PasswordReset
ExporterProfile
Buyer
Product
ProductClassification
Shipment
ShipmentAssignment
ShipmentLineItem
Document
DocumentVersion
DocumentExtraction
ExtractedField
ExtractedLineItem
FieldCorrection
AnalysisRun
RuleDefinition
RuleResult
Discrepancy
DiscrepancyEvidence
DiscrepancyComment
DiscrepancyResolution
ComplianceRequirement
ComplianceRequirementVersion
ShipmentComplianceCheck
TariffCode
TariffRate
DutyEstimate
RegulatoryUpdate
AIConversation
AIMessage
AICitation
AIUsage
Report
Notification
NotificationPreference
Subscription
Plan
UsageRecord
AuditLog
BackgroundJob

Adjust model names where necessary to integrate with
the selected authentication library.

Requirements:

- UUID primary keys
- Foreign keys
- Organization-scoped uniqueness constraints
- Appropriate indexes
- Audit timestamps
- Decimal financial columns
- Document version history
- Immutable analysis snapshots
- Data retention support
- Transaction safety
- Migration files
- Seed scripts
- Explicit deletion behavior

Use database constraints to protect tenant relationships.

Provide an entity relationship diagram in the documentation.

========================================================
28. BACKEND API
========================================================

Implement versioned REST APIs.

Base path:

/api/v1

Authentication:

POST /auth/register
POST /auth/login
POST /auth/logout
GET  /auth/me
POST /auth/verify-email
POST /auth/forgot-password
POST /auth/reset-password

Organizations:

GET   /organizations
POST  /organizations
GET   /organizations/:id
PATCH /organizations/:id
POST  /organizations/:id/invitations
GET   /organizations/:id/members

Dashboard:

GET /dashboard/summary
GET /dashboard/trends
GET /dashboard/recent-shipments
GET /dashboard/open-issues

Shipments:

GET    /shipments
POST   /shipments
GET    /shipments/:id
PATCH  /shipments/:id
POST   /shipments/:id/archive
POST   /shipments/:id/analyze
GET    /shipments/:id/analysis
GET    /shipments/:id/activity

Documents:

POST  /shipments/:id/documents
GET   /shipments/:id/documents
GET   /documents/:id
GET   /documents/:id/preview
GET   /documents/:id/download
GET   /documents/:id/extraction
PATCH /documents/:id/extraction
POST  /documents/:id/confirm
POST  /documents/:id/reprocess
POST  /documents/:id/versions

Discrepancies:

GET   /discrepancies
GET   /discrepancies/:id
PATCH /discrepancies/:id
POST  /discrepancies/:id/comments
POST  /discrepancies/:id/resolve
POST  /discrepancies/:id/accept-exception

Products:

GET    /products
POST   /products
GET    /products/:id
PATCH  /products/:id
DELETE /products/:id

Buyers:

GET    /buyers
POST   /buyers
GET    /buyers/:id
PATCH  /buyers/:id
DELETE /buyers/:id

Intelligence:

POST /classification/suggest
GET  /classification/search
POST /duties/estimate
GET  /compliance/requirements
GET  /regulatory-updates
POST /copilot/conversations
POST /copilot/conversations/:id/messages

Reports:

POST /shipments/:id/reports
GET  /reports
GET  /reports/:id
GET  /reports/:id/download

Billing:

GET  /billing/plans
GET  /billing/subscription
GET  /billing/usage
POST /billing/checkout

Notifications:

GET   /notifications
PATCH /notifications/:id/read
POST  /notifications/read-all

Create additional endpoints where necessary.

Requirements:

- Request validation
- Response validation
- Consistent error structure
- Pagination
- Filtering
- Sorting
- Authorization
- Rate limiting
- Idempotency for retryable mutations
- Request IDs
- OpenAPI specification

Do not expose internal stack traces or sensitive
configuration information.

========================================================
29. SECURITY AND PRIVACY
========================================================

Uploaded documents contain commercially sensitive information.

Implement:

- Secure authentication
- Backend authorization
- Organization isolation
- Private object storage
- Secure signed download URLs
- Encryption in transit for deployed environments
- Encryption at rest configuration for production storage
- Secure cookies
- CSRF protection where applicable
- Content Security Policy
- File validation
- Request size limits
- Rate limiting
- Parameterized database queries
- Input validation
- Output encoding
- Audit logging
- Least-privilege service access
- Secret management through environment variables
- Tenant-aware cache keys
- Background job isolation
- Data retention settings
- Document deletion workflow

Never log:

- Passwords
- Session tokens
- API keys
- Entire uploaded documents
- Full financial document contents
- Sensitive AI prompts containing customer information

Do not send customer documents to external AI services
without a configured provider and appropriate organization
settings.

Make external AI processing visible to customers.

Provide a local-only extraction mode.

Document the data flow and any external data processors.

Do not claim regulatory or security certifications.

========================================================
30. AI PROVIDER AND DEMO MODE
========================================================

Create interchangeable providers:

- OpenAIProvider
- LocalExtractionProvider
- DemoProvider

Use environment configuration:

AI_PROVIDER=
OPENAI_API_KEY=
OPENAI_MODEL=
ENABLE_EXTERNAL_AI=
ENABLE_DEMO_MODE=

The application must start and demonstrate its core
workflow without requiring a paid AI API key.

In local mode:

- Extract native PDF text.
- Use OCR when available.
- Use spreadsheet parsers.
- Use deterministic extraction for supported templates.
- Run real discrepancy checks.
- Allow manual correction.

In demo mode:

- Provide fictional sample documents.
- Provide known extraction fixtures for those documents.
- Clearly label demo results.
- Never apply fixture results to arbitrary customer uploads.

When AI configuration is unavailable, explain the limitation
through the interface.

Do not silently generate plausible fake extraction results.

Implement:

- Structured output validation
- Retry limits
- Timeout handling
- Token usage tracking
- Configurable per-organization AI budgets
- Provider error handling
- Cost tracking where pricing is configured

========================================================
31. SAMPLE SHIPMENT AND DEMO DATA
========================================================

Create fictional demonstration organizations and documents.

Demo exporter:

Aarav Global Textiles Pvt Ltd
Panipat, Haryana, India

Demo buyer:

Northstar Home Retail Ltd
Manchester, United Kingdom

Shipment:

Reference: EXP-2026-001
Origin: India
Destination: United Kingdom
Currency: USD
Incoterm: FOB
Named place: Nhava Sheva
Transport: Sea

Generate actual sample PDF files.

PURCHASE ORDER

Product: Cotton Bedsheet Set
SKU: CBS-001
Quantity: 1,000 sets
Unit price: USD 12.50
Total: USD 12,500

COMMERCIAL INVOICE

Product: Cotton Bedsheet Set
SKU: CBS-001
Quantity: 1,000 sets
Unit price: USD 13.00
Total: USD 13,000

PACKING LIST

Product: Cotton Bedsheet Set
SKU: CBS-001
Quantity: 950 sets
Gross weight: 1,200 kg
Net weight: 1,250 kg

Expected findings:

1. PO and invoice unit price mismatch.
2. Commercial value difference of USD 500.
3. Invoice and packing quantity difference of 50 sets.
4. Gross weight is less than net weight.

Treat the commercial value difference as derived evidence
of the price mismatch when computing the score to avoid
double counting.

Create a corrected document set where:

- Unit price is USD 12.50
- Invoice total is USD 12,500
- Packing quantity is 1,000
- Gross weight is 1,300 kg
- Net weight is 1,250 kg

The user should be able to upload corrected documents,
rerun analysis and see the relevant discrepancies resolved.

Also create sample scenarios for:

- A clean shipment
- Missing purchase order
- Multiple line items
- Partial shipment
- Different unit systems
- Currency mismatch
- Unreadable document
- Duplicate document
- Ambiguous product descriptions
- Low-confidence extraction

All sample companies and documents must be labelled fictional.

========================================================
32. TESTING REQUIREMENTS
========================================================

Create automated tests covering:

Unit tests:

- Every discrepancy rule
- Financial calculations
- Score calculation
- Check coverage
- Currency handling
- Unit conversion
- Product matching
- Missing values
- Duplicate detection
- Permission checks
- Classification data retrieval

Integration tests:

- Registration and login
- Organization creation
- File upload
- Extraction pipeline
- Background jobs
- Analysis generation
- Resolution workflow
- Report generation
- Usage tracking
- Tenant isolation
- Document versioning
- Subscription limits

End-to-end Playwright tests:

1. Register user.
2. Create organization.
3. Create shipment.
4. Upload three sample documents.
5. Wait for extraction.
6. Review extracted fields.
7. Run analysis.
8. Verify expected discrepancies.
9. View source evidence.
10. Upload corrected documents.
11. Rerun analysis.
12. Confirm corrected findings.
13. Generate and download PDF.
14. Verify dashboard updates.
15. Confirm another organization cannot access the shipment.

Include failure-path tests:

- Invalid file formats
- Corrupt files
- Unsupported documents
- Processing timeout
- AI provider unavailable
- Worker restart
- Duplicate analysis request
- Unauthorized access
- Incomplete regulatory coverage

Run tests and fix failures.

Do not mark a feature complete solely because its UI
has been implemented.

========================================================
33. LOCAL DEVELOPMENT AND DEPLOYMENT
========================================================

Provide Docker Compose services for:

- Web application
- Fastify API
- Background worker
- Python document service
- PostgreSQL
- Redis
- MinIO
- Mailpit

Provide:

- Dockerfiles
- Health checks
- Persistent volumes
- Database migrations
- Seed commands
- Environment variable validation
- Graceful shutdown
- Structured logs
- Readiness endpoints
- Local setup scripts

Desired developer experience:

cp .env.example .env
docker compose up --build

Provide an additional documented setup command if database
initialization or seeding requires it.

Create package scripts:

pnpm dev
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm db:migrate
pnpm db:seed

Provide a production deployment guide covering:

- AWS ECS or equivalent container hosting
- Managed PostgreSQL
- Managed Redis
- Private S3 storage
- Email provider configuration
- Secret management
- Monitoring
- Database backups
- Restore procedures
- Environment separation
- Worker scaling
- AI provider configuration

Do not provision paid infrastructure or deploy externally
without authorization.

========================================================
34. DOCUMENTATION
========================================================

Create:

README.md
AGENTS.md
TASKS.md
CHANGELOG.md
.env.example

And the following documentation:

docs/architecture/system-design.md
docs/architecture/database.md
docs/architecture/document-processing.md
docs/architecture/ai-integration.md
docs/architecture/security.md
docs/product/user-guide.md
docs/product/compliance-rules.md
docs/product/scoring.md
docs/product/regulatory-data.md
docs/product/known-limitations.md
docs/api/openapi.yaml
docs/deployment/local.md
docs/deployment/production.md
docs/testing.md

README must include:

- Product overview
- Screenshots where supported
- Architecture
- Technology stack
- Installation
- Configuration
- Local development
- Demo credentials generated for local use
- Sample document locations
- Testing
- Troubleshooting
- Known limitations

Maintain a TASKS.md file with actual implementation progress.

Statuses:

- Pending
- In progress
- Implemented
- Tested
- Blocked

Update it throughout development.

========================================================
35. IMPLEMENTATION ORDER
========================================================

Execute in the following phases.

PHASE 1: FOUNDATION

- Create monorepo
- Configure TypeScript
- Set up Docker
- Set up PostgreSQL
- Set up Redis
- Set up MinIO
- Create database schema
- Implement authentication
- Implement organization isolation
- Create design system
- Create application layout

PHASE 2: CORE SHIPMENT WORKFLOW

- Organization onboarding
- Shipment CRUD
- Product catalog
- Buyer directory
- File upload
- Private storage
- Document preview
- Document versioning
- Background processing

PHASE 3: DOCUMENT INTELLIGENCE

- Native PDF extraction
- OCR fallback
- Spreadsheet parsing
- Structured extraction
- AI provider integration
- Extraction validation
- Human correction interface
- Sample document generation

PHASE 4: CORE DIFFERENTIATOR

- Discrepancy rule engine
- Product matching
- Financial calculations
- Evidence linking
- Shipment review score
- Discrepancy dashboard
- Resolution workflow
- Reanalysis

PHASE 5: REPORTING

- PDF generation
- CSV export
- Activity timeline
- Report history
- Dashboard analytics
- Notifications

PHASE 6: TRADE INTELLIGENCE

- HS classification assistant
- Regulatory knowledge base
- Country requirements
- Duty calculator
- AI copilot
- Regulatory update management

PHASE 7: COMMERCIAL PRODUCT

- Marketing website
- Pricing
- Trial logic
- Usage limits
- Subscription management
- Billing sandbox
- Team invitations
- Settings

PHASE 8: QUALITY AND DELIVERY

- Unit tests
- Integration tests
- Playwright tests
- Accessibility checks
- Responsive design review
- Error handling
- Performance review
- Documentation
- Final verification

After each phase:

1. Run relevant tests.
2. Run lint and type checking.
3. Fix failures.
4. Update TASKS.md.
5. Document outstanding limitations.
6. Continue to the next phase.

Prioritize a working end-to-end shipment review workflow
over secondary features.

If implementation context becomes limited, preserve progress
in TASKS.md and AGENTS.md so work can continue reliably.

========================================================
36. FINAL ACCEPTANCE CRITERIA
========================================================

The MVP is considered functionally complete when:

- A new user can register.
- A user can create an organization.
- Organization data is isolated.
- A user can create a shipment.
- A user can upload three core documents.
- Documents are processed asynchronously.
- Extracted fields are visible and editable.
- The sample document discrepancies are correctly detected.
- Evidence is visible for each finding.
- The review score and coverage are accurate.
- Corrected documents trigger reanalysis.
- Previous document versions remain accessible.
- A professional PDF report can be downloaded.
- Dashboard metrics reflect actual database records.
- The product can run without paid AI credentials.
- Optional AI features work when credentials are configured.
- Automated tests exist and have been executed.
- Setup instructions have been verified where the
  execution environment permits.
- Known limitations are documented honestly.

========================================================
37. FINAL ENGINEERING INSTRUCTIONS
========================================================

Before writing code:

- Inspect the existing repository.
- Read existing AGENTS.md instructions.
- Identify available runtimes and dependencies.
- Create a concise implementation plan.
- Record the plan in TASKS.md.

Then immediately begin implementation.

Do not ask me to choose between minor technical options.

Make reasonable decisions consistent with the architecture.

Do not hardcode secrets.

Do not invent successful API integrations.

Do not fabricate regulatory information.

Do not replace functional business logic with static demo data.

Do not leave buttons that silently do nothing.

Do not claim tests passed unless you executed them.

Do not stop after scaffolding.

Build, run, inspect, test and improve the application.

Use browser-based testing and screenshot inspection when
available to verify that the interface is polished and usable.

At the end, provide:

1. Summary of implemented features.
2. Architecture overview.
3. Repository structure.
4. Exact local startup commands.
5. Local demo access instructions.
6. Sample document locations.
7. Test results.
8. Required external credentials.
9. Known limitations.
10. Remaining production-readiness tasks.

Start building ExportLens AI now.