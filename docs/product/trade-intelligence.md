# Trade intelligence

Open a shipment and choose **Trade intelligence**. This workspace is separate from document comparison. Use fictional data for local testing.

## Classification research

Select a catalog product or enter a name to explore. Choose the product family and answer the fabric questions. The interface can display up to three matching candidates. Unanswered questions can expose alternatives. Built-in candidates require the relevant answers and explicit confirmation before saving. Check the original source and applicable legal notes before relying on any suggestion.

The local rules cover four entries in [World Customs Organization chapter 63](https://www.wcoomd.org/-/media/wco/public/global/pdf/topics/nomenclature/instruments-and-tools/hs-nomenclature-2022/2022/1163_2022e.pdf?la=en). The [HS 2022 edition](https://www.wcoomd.org/en/topics/nomenclature/instrument-and-tools/hs-nomenclature-2022-edition/amendments-effective-from-1-january-2022.aspx) took effect on January 1, 2022. The subset covers 630210, 630221, 630231 and 630260. These are international research candidates. No national tariff extensions, binding rulings or classification of mixed retail sets are included. No live model or external data request runs when selecting a family.

For the fictional cotton sheet example, create a catalog product with SKU CBS-001. Select Bed linen, Other construction, Yes for cotton and No for printing. These answers are sample assumptions. Review the displayed reference before confirming. The product record holds one current classification. A save replaces that field and appends the source, inputs, rationale, reviewer, date and system to the shipment's history. Historical decisions remain available even after the product changes.

## Workspace library

Under Data library, select an authorized UTF-8 JSON array no larger than 500 KB with 1–500 entries. A valid import replaces the organization's reference list. Entries remain unverified and cannot supply rates. A format example using fictional data follows.

```json
[
  {
    "system": "Destination",
    "jurisdiction": "United Kingdom",
    "code": "00123456",
    "description": "Fictional training entry",
    "source": "https://example.com/fictional",
    "version": "Training 1",
    "effective": "2026-01-01",
    "expires": "2026-12-31",
    "keywords": ["bedsheet"]
  }
]
```

Use HS with International, India with India, or Destination with a supported country. Use strings for codes, ISO dates and HTTPS URLs. Expiry is optional. Imported entries are filtered by origin or destination, as applicable, and the shipment date or today's UTC date if missing. Matching uses complete keywords or phrases in the product inputs. Built-in options take priority, then imported records ranked by distinct matching phrases. Confirm that any external links are trustworthy before opening them.

## Destination references

These are manual research links. The app does not publish active requirements or determine whether a rule applies to a shipment.

|Destination|Tariff reference|Textile reference|
|---|---|---|
|United States|[USITC HTS](https://hts.usitc.gov/)|[FTC textile guidance](https://www.ftc.gov/business-guidance/resources/threading-your-way-through-labeling-requirements-under-textile-wool-acts)|
|United Kingdom|[UK Trade Tariff](https://www.gov.uk/trade-tariff)|[GOV.UK textile labelling](https://www.gov.uk/guidance/textile-labelling)|
|[Individual EU countries](https://european-union.europa.eu/principles-countries-history/eu-countries_en)|[Commission TARIC](https://taxation-customs.ec.europa.eu/online-services/online-services-and-databases-customs/eu-customs-tariff-taric_en)|[Your Europe textile labels](https://europa.eu/youreurope/business/product-rules-compliance/textiles-and-footwear/textile-label/index_en.htm)|

For the EU select the actual member state. EU-wide links do not cover all national obligations. Unknown markets show a coverage notice. No automatic change monitoring runs.

## Manual estimate

Enter a single product or group subject to one percentage rate, classification, currency, invoice value, shipment date, customs value, rate, source and effective date. Check the customs value independently. Enter a zero rate explicitly only when supported. No preferential eligibility, conversion, taxes or extra amounts are inferred. All amounts use the same currency. A simple estimate rounds customs value times rate divided by 100 to two decimals, half up. Explicit extra charges are added afterward. Freight and insurance are informational.

The fictional test uses USD 975 at an illustrative 4 percent rate, yielding USD 39.00 in duty and USD 40.50 including USD 1.50 in additional charges. This example is not an official tariff. Save the calculation to preserve its inputs and results. No trade inputs affect discrepancy scores.
