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
