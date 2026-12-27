import Decimal from "decimal.js";
import type { Fields, Check } from "./index";

export const Money = Decimal.clone({ precision: 48 });
export const itemKeys = [
  "SKU",
  "Product",
  "Quantity",
  "Unit",
  "HS",
  "Price",
  "Line",
];
export const fieldKey = (key: string, index: number) =>
  index ? key + (index + 1) : key;
export const itemCount = (fields: Fields) =>
  Math.max(
    1,
    ...Object.keys(fields).map((k) =>
      Number(
        k.match(/^(?:SKU|Product|Quantity|Unit|HS|Price|Line)(\d+)$/)?.[1] || 1,
      ),
    ),
  );
export const norm = (s = "") => s.trim().toLowerCase().replace(/\s+/g, " ");
export function unit(value: string) {
  const key = norm(value);
  return (
    new Map([
      ["pcs", "piece"],
      ["pc", "piece"],
      ["pieces", "piece"],
      ["sets", "set"],
      ["kgs", "kg"],
      ["kilograms", "kg"],
    ]).get(key) || key
  );
}
export const number = (value: string) =>
  /^-?\d{1,14}(\.\d{1,6})?$/.test(value || "") ? new Money(value) : undefined;

export function compareItems(
  data: (Fields | undefined)[],
  sameCurrency: boolean,
) {
  const checks: Check[] = [];
  const documents = ["Order", "Invoice", "Packing"];
  const groups = new Map<string, Fields[][]>();
  function check(
    rule: string,
    title: string,
    status: Check["status"],
    evidence: string,
    points = 15,
  ) {
    checks.push({
      id: rule + "-" + (checks.length + 1),
      title,
      status,
      evidence,
      points: status === "Fail" ? points : 0,
      action:
        "Verify the SKU, units and source lines before correcting this item.",
    });
  }
  const status = (ok: boolean | undefined) =>
    ok === undefined ? "Incomplete" : ok ? "Pass" : "Fail";
  const totals = [new Money(0), new Money(0)];
  const complete = [true, true];
  data.forEach((fields, d) => {
    if (!fields) return;
    for (let j = 0; j < itemCount(fields); j++) {
      const row: Fields = Object.fromEntries(
        itemKeys.map((k) => [k, fields[fieldKey(k, j)] || ""]),
      );
      const ref = documents[d] + " line " + (j + 1);
      const sku = norm(row.SKU),
        qty = number(row.Quantity),
        price = number(row.Price);
      row.ref = ref;
      const evidence =
        ref +
        " · " +
        (row.SKU || "Missing SKU") +
        " · " +
        row.Product +
        " · " +
        row.Quantity +
        " " +
        row.Unit;
      const required =
        sku && row.Product && qty && row.Unit && (d === 2 || price);
      check(
        "R035",
        "Line fields",
        status(required ? qty!.gt(0) && (d === 2 || price!.gte(0)) : undefined),
        evidence + (d === 2 ? "" : " · price " + row.Price),
      );
      if (d !== 2) {
        const amount = number(row.Line);
        const expected =
          qty && price ? qty.mul(price).toDecimalPlaces(2) : undefined;
        if (d === 1 || row.Line)
          check(
            "R017",
            documents[d] + " line amount",
            status(amount && expected ? amount.eq(expected) : undefined),
            evidence + " × " + row.Price + " vs " + (row.Line || "missing"),
          );
        const value = row.Line ? amount : expected;
        if (value) totals[d] = totals[d].plus(value);
        else complete[d] = false;
      }
      if (!sku) continue;
      if (!groups.has(sku)) groups.set(sku, [[], [], []]);
      groups.get(sku)![d].push(row);
    }
  });
  for (const rows of groups.values()) {
    const [po, inv, pack] = rows;
    const evidence = rows
      .flat()
      .map((r) => r.ref + ": " + r.Quantity + " " + r.Unit)
      .join(" · ");
    const label = rows.flat()[0].SKU;
    if (!inv.length || !po.length || !pack.length) {
      const missing = documents.filter((_, d) => !rows[d].length).join(", ");
      check(
        !po.length ? "R011" : !inv.length ? "R010" : "R015",
        label + " · unmatched SKU",
        data.filter(Boolean).length !== 3
          ? "Incomplete"
          : !inv.length && !pack.length
            ? "Review"
            : "Fail",
        evidence + " · missing from " + missing,
      );
    }
    if (!inv.length) continue;
    for (const key of ["Product", "HS"]) {
      const values = rows.flat().map((r) => r[key]);
      if (key === "HS" && !values.some(Boolean)) continue;
      check(
        key === "HS" ? "R012" : "R008",
        label + " · " + key,
        !values.every(Boolean)
          ? "Incomplete"
          : new Set(values.filter(Boolean).map(norm)).size > 1
            ? "Review"
            : "Pass",
        rows
          .flat()
          .map((r) => r.ref + ": " + (r[key] || "—"))
          .join(" · "),
      );
    }
    for (const d of [0, 2]) {
      if (!rows[d].length) continue;
      const pair = [...inv, ...rows[d]];
      const units = new Set(pair.map((r) => unit(r.Unit)));
      const compatible = units.size === 1 && !units.has("");
      if (!compatible)
        check("R013", label + " · units", "Incomplete", evidence);
      const sum = (group: Fields[]) =>
        group.reduce((s, r) => s.plus(number(r.Quantity)!), new Money(0));
      const valid = compatible && pair.every((r) => number(r.Quantity)?.gt(0));
      const diff = valid ? sum(rows[d]).minus(sum(inv)) : undefined;
      const partial = d === 0 && diff?.gt(0);
      check(
        d === 0 ? "R014" : "R015",
        label +
          (partial
            ? " · possible partial shipment"
            : d === 0
              ? " · ordered quantity"
              : " · packed quantity"),
        partial ? "Review" : status(diff?.eq(0)),
        evidence + (diff ? " · Difference " + diff.abs() : ""),
      );
      if (partial)
        checks.at(-1)!.action =
          "Check whether the buyer agreed to partial fulfilment.";
      if (d === 0) {
        const prices = pair.map((r) => number(r.Price));
        const comparable = compatible && sameCurrency && prices.every(Boolean);
        const ambiguous = [po, inv].some(
          (group) =>
            new Set(group.map((r) => number(r.Price)?.toString())).size > 1,
        );
        check(
          "R016",
          label + " · unit price",
          !comparable || ambiguous
            ? "Incomplete"
            : status(prices.every((p) => p!.eq(prices[0]!))),
          pair.map((r) => r.ref + ": " + r.Price).join(" · "),
        );
      }
    }
  }
  for (let d = 0; d < 2; d++) {
    const f = data[d];
    if (!f) continue;
    const subtotal = number(f.Subtotal || f.Total);
    if (d === 0 && (f.Subtotal || f.Discount)) {
      const discount = number(f.Discount || "0"),
        total = number(f.Total);
      check(
        "R019",
        "Order grand total",
        status(
          subtotal && total && discount && f.Subtotal
            ? discount.gte(0) &&
                discount.lte(subtotal) &&
                subtotal.minus(discount).eq(total)
            : undefined,
        ),
        "Order · " +
          (f.Subtotal || "?") +
          " less " +
          (f.Discount || "0") +
          " vs " +
          (f.Total || "?"),
      );
    }
    check(
      "R018",
      documents[d] + " subtotal",
      status(complete[d] && subtotal ? totals[d].eq(subtotal) : undefined),
      documents[d] +
        " · sum " +
        (complete[d] ? totals[d] : "?") +
        " vs " +
        (f.Subtotal || f.Total || "?"),
    );
  }
  return checks;
}
