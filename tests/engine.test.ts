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
