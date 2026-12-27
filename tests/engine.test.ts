import { test, expect } from "vitest";
import { review } from "../packages/compliance-engine/index";
const order = {
  Product: "Set",
  SKU: "A1",
  Quantity: "1000",
  Price: "12.50",
  Total: "12500",
  Unit: "sets",
  Currency: "USD",
};
const invoice = { ...order, Price: "13", Total: "13000" };
const packing = { ...order, Quantity: "950", Gross: "1200", Net: "1250" };
test("counts three root causes and retains commercial evidence", () => {
  const result = review([order, invoice, packing], true);
  expect(result.score).toBe(40);
  expect(result.checks.find((c) => c.id === "R037")).toMatchObject({
    points: 0,
    evidence: expect.stringContaining("500"),
  });
  expect(result.checks.find((c) => c.id === "R015")?.evidence).toContain(
    "Difference 50",
  );
});
test("missing documents block review", () =>
  expect(review([], false).band).toBe("Incomplete review"));
test("currency mismatch prevents price comparison", () =>
  expect(
    review([order, { ...invoice, Currency: "EUR" }, packing], true).checks.find(
      (c) => c.id === "R016",
    )?.status,
  ).toBe("Incomplete"));
test("decimal multiplication is exact", () =>
  expect(
    review(
      [
        order,
        { ...invoice, Quantity: "3", Price: "0.10", Total: "0.30" },
        packing,
      ],
      true,
    ).checks.find((c) => c.id === "R017")?.status,
  ).toBe("Pass"));
import { importRows, validate } from "../apps/api/records";
test("CSV handles embedded commas, normalizes currency and rejects duplicate headers", () => {
  expect(
    importRows("Buyers", 'buyer,destination,currency\n"Retail, Ltd",UK,usd')[0],
  ).toEqual({ buyer: "Retail, Ltd", destination: "UK", currency: "USD" });
  expect(() => importRows("Products", "sku,sku,product\nx,y,Z")).toThrow();
});
test("invalid route dates and unexpected ownership fields are rejected", () => {
  const shipment = { ref: "F1", buyer: "Example", destination: "UK" };
  expect(() =>
    validate("Shipment", {
      ...shipment,
      shipmentDate: "2026-08-02",
      arrivalDate: "2026-08-01",
    }),
  ).toThrow();
  expect(() => validate("Shipment", { ...shipment, owner: "other" })).toThrow();
});
const two = {
  ...order,
  Quantity: "2",
  Price: "10",
  Line: "20",
  Total: "22",
  Subtotal: "22",
  SKU2: "B",
  Product2: "Cloth",
  Quantity2: "1",
  Price2: "2",
  Unit2: "pcs",
  Line2: "2",
};
const split = {
  ...two,
  Quantity: "1",
  Quantity3: "1",
  SKU3: "A1",
  Product3: "Set",
  Unit3: "set",
  Unit2: "pieces",
};
test("aggregate split quantities only in compatible units", () => {
  const a = review([two, two, split], true);
  expect(
    a.checks.filter((c) => c.id.startsWith("R015")).map((c) => c.status),
  ).toEqual(["Pass", "Pass"]);
  const b = review([two, two, { ...split, Unit3: "kg" }], true);
  expect(b.checks.find((c) => c.id.startsWith("R015"))?.status).toBe(
    "Incomplete",
  );
});
test("partial shipment retains evidence without double penalty", () => {
  const partial = {
    ...two,
    Quantity: "1",
    Line: "10",
    Total: "12",
    Subtotal: "12",
  };
  const r = review([two, partial, partial], true);
  expect(r.checks.find((c) => c.id.startsWith("R014"))).toMatchObject({
    status: "Review",
    points: 0,
  });
  expect(r.checks.find((c) => c.id === "R037")?.points).toBe(0);
});
test("unexpected invoice item and omitted order SKU produce distinct evidence", () => {
  const result = review([two, { ...two, SKU2: "C" }, split], true);
  expect(
    result.checks.some((c) => c.id.startsWith("R011") && c.status === "Fail"),
  ).toBe(true);
  expect(result.checks.some((c) => c.id.startsWith("R010"))).toBe(true);
});
test("cross-currency line prices stay incomplete", () => {
  const result = review([two, { ...two, Currency: "GBP" }, split], true);
  expect(
    result.checks.filter((c) => c.id.startsWith("R016")).map((c) => c.status),
  ).toEqual(["Incomplete", "Incomplete"]);
});
test("partial single line remains a review suggestion", () => {
  const partial = { ...order, Quantity: "500", Total: "6250" };
  const result = review([order, partial, partial], true);
  expect(result.checks.find((c) => c.id === "R014")).toMatchObject({
    status: "Review",
    points: 0,
  });
  expect(result.checks.find((c) => c.id === "R037")?.points).toBe(0);
});
test("a missing classification on one item cannot pass an HS comparison", () => {
  const result = review([{ ...two, HS2: "004321" }, two, split], true);
  expect(result.checks.find((c) => c.id.startsWith("R012"))?.status).toBe(
    "Incomplete",
  );
});
import {
  carry,
  closedFindings,
  activeFinding,
  sourceKey,
  Decision,
} from "../packages/shared/findings";
const record = {
  ...review([order, invoice, packing], true),
  inputKey: "a",
  versions: ["one", "two", "three"],
  ruleset: "1.1",
  id: "r1",
  created: "2026-01-01",
};
const decision: Decision = {
  note: "Buyer approved",
  author: "tester",
  status: "Accepted exception",
  reviewer: "Lee",
  created: "2026-01-01",
};
const previous = { ...record, decisions: { R016: [decision] } };
test("carry decisions only for the same evidence and versions", () => {
  expect(carry(previous, record)).toEqual(previous.decisions);
  expect(
    carry(previous, { ...record, versions: ["x", "two", "three"] }),
  ).toEqual({});
  expect(carry(previous, { ...record, inputKey: "b" })).toEqual({});
  expect(
    carry(previous, {
      ...record,
      checks: record.checks.map((c) => ({ ...c, evidence: "new" })),
    }),
  ).toEqual({});
  expect(
    activeFinding(
      previous,
      record.checks.find((c) => c.id === "R016")!,
    ),
  ).toBe(false);
});
test("wait for a confirmed recheck and distinguish missing checks from corrections", () => {
  const incomplete = { ...record, ...review([order, order, packing], false) };
  expect(closedFindings([incomplete, previous])).toEqual([]);
  const corrected = {
    ...record,
    id: "r2",
    inputKey: "b",
    ...review([order, order, { ...packing, Gross: "1400" }], true),
  };
  const closed = closedFindings([corrected, incomplete, previous]);
  expect(closed.find((c) => c.check.id === "R016")?.status).toBe("Resolved");
  expect(closed.find((c) => c.check.id === "R015")?.status).toBe("Superseded");
});
test("source navigation selects the correct numbered packing field", () => {
  const c = review([two, two, { ...split, Quantity2: "7" }], true).checks.find(
    (c) => c.id.startsWith("R015") && c.status === "Fail",
  )!;
  expect(sourceKey(c, 2)).toBe("Quantity2");
});
test("replacement SKU cannot resolve the prior product's price mismatch", () => {
  const replacement = { ...order, SKU: "B2" };
  const latest = {
    ...record,
    id: "different",
    inputKey: "changed",
    ...review([replacement, replacement, replacement], true),
  };
  expect(
    closedFindings([latest, previous]).find((c) => c.check.id === "R016")
      ?.status,
  ).toBe("Superseded");
});
import {
  estimate,
  guides,
  candidates,
  Profile,
  classification,
  importSchema,
} from "../packages/shared/trade";
const dutyInput = {
  origin: "India",
  destination: "United Kingdom",
  product: "Fictional product",
  code: "630231",
  shipmentDate: "2026-11-01",
  currency: "USD",
  invoiceValue: "3000",
  freight: "90",
  insurance: "10",
  customsValue: "100.10",
  rate: "5",
  charges: "0.20",
  source: "Fictional test rate",
  effective: "2026-10-01",
  preference: "Not claimed",
  confirmed: true,
};
test("manual duty rounds half up and does not add freight to the valuation", () => {
  expect(estimate(dutyInput)).toMatchObject({ duty: "5.01", total: "5.21" });
  expect(estimate({ ...dutyInput, rate: "0" }).duty).toBe("0.00");
});
test("no default rate, date or assumed preference", () => {
  for (const diff of [
    { rate: "" },
    { rate: "-2" },
    { confirmed: false },
    { customsValue: "" },
    { effective: "2026-12-01" },
    { preference: "Auto" },
  ])
    expect(() => estimate({ ...dutyInput, ...diff })).toThrow();
});
const profile: Profile = {
  product: "Cotton bedsheet",
  description: "",
  origin: "India",
  destination: "Germany",
  family: "Bed linen",
  construction: "Other construction",
  printed: "No",
  cotton: "Yes",
  terry: "Unknown",
  use: "",
  process: "",
  material: "Cotton",
  specifications: "",
};
test("classification conditions, missing attributes and effective dates constrain candidates", () => {
  expect(candidates(profile, "2026-10-01").map((x) => x.record.code)).toEqual([
    "630231",
  ]);
  expect(
    candidates({ ...profile, printed: "Yes" }, "2026-10-01")[0].record.code,
  ).toBe("630221");
  expect(
    candidates(
      { ...profile, construction: "Knitted or crocheted" },
      "2026-10-01",
    )[0].record.code,
  ).toBe("630210");
  expect(candidates({ ...profile, cotton: "Unknown" }, "2026-10-01")).toEqual(
    [],
  );
  expect(candidates(profile, "2021-10-01")).toEqual([]);
});
test("imported data is scoped to destination and date, with literal HTTPS sources", () => {
  const record = classification.parse({
    system: "Destination",
    jurisdiction: "Germany",
    code: "00123456",
    description: "Fictional linen",
    source: "https://example.com/fictional",
    keywords: ["bedsheet"],
    version: "Test",
    effective: "2024-01-01",
    expires: "2026-01-01",
  });
  expect(candidates(profile, "2025-01-01", [record])[1].record.code).toBe(
    "00123456",
  );
  expect(candidates(profile, "2026-02-01", [record])).toHaveLength(1);
  expect(
    candidates({ ...profile, destination: "Belgium" }, "2025-01-01", [record]),
  ).toHaveLength(1);
  expect(() =>
    importSchema.parse([{ ...record, source: "javascript:alert(1)" }]),
  ).toThrow();
});
test("destination links require individual EU country selection", () => {
  expect(guides("EU")).toBeUndefined();
  expect(guides("France")?.title).toContain("TARIC");
  expect(guides("USA")?.tariff).toContain("usitc.gov");
  expect(guides("U.K.")?.tariff).toContain("gov.uk");
});
import { canConfirm } from "../packages/shared/trade";
test("ambiguous cotton bed linen is research-only until construction and printing are known", () => {
  const ambiguous: Profile = {
    ...profile,
    construction: "Unknown",
    printed: "Unknown",
  };
  const options = candidates(ambiguous, "2026-01-01");
  expect(options.length).toBe(3);
  expect(options.some((m) => canConfirm(ambiguous, m))).toBe(false);
  expect(canConfirm(profile, candidates(profile, "2026-01-01")[0])).toBe(true);
});
import { answer, intent, DocumentRef } from "../packages/shared/copilot";
const evidenceDocs: DocumentRef[] = [order, invoice, packing].map(
  (fields, kind) => ({
    fields,
    kind,
    id: record.versions[kind],
    filename: "fictional.pdf",
    state: "Confirmed",
    source: { pages: { Price: 1, Quantity: 4, Gross: 2 }, location: "page" },
  }),
);
test("score answer cites the correct document version and source page", () => {
  const a = answer(
    "Why is the score low?",
    "score",
    -1,
    previous,
    evidenceDocs,
  );
  expect(a.parts.find((x) => x.rule === "R022")?.refs?.[0]).toMatchObject({
    id: "three",
    key: "Gross",
    location: "page 2",
  });
  expect(a.parts.find((x) => x.rule === "R016")?.text).toContain(
    "Accepted exception",
  );
  expect(a.parts.find((x) => x.rule === "R037")?.text).toContain("−0 points");
});
test("document scoped answers omit unrelated checks and respect decisions", () => {
  const a = answer(
    "Summarize unresolved issues",
    "summary",
    1,
    previous,
    evidenceDocs,
  );
  expect(a.parts.some((x) => ["R016", "R022"].includes(x.rule || ""))).toBe(
    false,
  );
  expect(a.parts.some((x) => x.rule === "R015")).toBe(true);
});
test("unknown, missing and regulatory questions stay bounded", () => {
  expect(intent("Which verified requirements apply?")).toBe("regulatory");
  expect(intent("Explain this quantity discrepancy")).toBe("quantity");
  expect(intent("Tell me more", "price")).toBe("price");
  expect(answer("", "missing", -1, previous, []).parts[0].text).toContain(
    "Packing list",
  );
  expect(
    answer("", "regulatory", -1, previous, evidenceDocs).parts[0].text,
  ).toContain("No verified");
  expect(
    answer("", "other", -1, previous, evidenceDocs).parts[0].refs,
  ).toBeUndefined();
});
test("direct lookups use saved document values only and preserve document scope", () => {
  const query = "What is the invoice number?";
  const docs = evidenceDocs.map((d) => ({
    ...d,
    fields: { ...d.fields, Invoice: d.kind === 1 ? "INV-001" : "" },
  }));
  const result = answer(query, intent(query), -1, previous, docs);
  expect(result.parts[0].evidence).toBe("INV-001");
  expect(
    answer(query, intent(query), 0, previous, docs).parts[0].text,
  ).toContain("No saved");
});
