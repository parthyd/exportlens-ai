import { fieldKey, compareItems, itemCount, number, norm, unit } from "./items";
export type Fields = Record<string, string>;
export const labels = ["Purchase order", "Commercial invoice", "Packing list"];
export const common =
  "Buyer Seller Address PO Destination Origin Product SKU Unit Quantity Incoterm Place Transport Date HS".split(
    " ",
  );
export const keys = (n: number) => [
  ...common,
  ...(n ? ["Invoice", "Packages"] : []),
  ...(n === 2
    ? ["Gross", "Net"]
    : "Currency Price Total Line Subtotal Discount Terms".split(" ")),
];
export type Check = {
  id: string;
  title: string;
  status: string;
  evidence: string;
  points: number;
  action: string;
};
export function review(
  data: (Fields | undefined)[],
  confirmed: boolean,
  duplicate = false,
) {
  const [p = {}, i = {}, l = {}] = data,
    checks: Check[] = [];
  const multi = data.some((d) => d && itemCount(d) > 1);
  function add(
    n: number,
    title: string,
    ok: boolean | undefined,
    evidence: string,
    cost = 15,
    action = "Reconcile the source documents and upload corrections.",
  ) {
    checks.push({
      id: "R" + String(n).padStart(3, "0"),
      title,
      status:
        ok === undefined
          ? "Incomplete"
          : ok
            ? "Pass"
            : cost === 7
              ? "Review"
              : "Fail",
      evidence,
      points: ok === false ? cost : 0,
      action,
    });
  }
  function compare(
    n: number,
    key: string,
    a = 0,
    b = 1,
    cost = 15,
    numeric = false,
    enabled = true,
  ) {
    const x = data[a]?.[key] || "",
      y = data[b]?.[key] || "",
      u = number(x),
      v = number(y);
    const delta = numeric && u && v ? u.minus(v).abs() : null;
    add(
      n,
      key + " comparison",
      !enabled || !x || !y
        ? undefined
        : numeric
          ? delta?.eq(0)
          : key === "Unit"
            ? unit(x) === unit(y)
            : norm(x) === norm(y),
      labels[a] +
        ": " +
        (x || "—") +
        " · " +
        labels[b] +
        ": " +
        (y || "—") +
        (enabled && delta ? " · Difference " + delta : ""),
      cost,
    );
  }
  for (const [j, key] of [
    "Buyer",
    "Seller",
    "Address",
    "PO",
    "Invoice",
    "Destination",
    "Origin",
    "Product",
    "SKU",
  ].entries())
    if (!multi || j < 7)
      compare(
        j + 1,
        key,
        j === 4 ? 1 : 0,
        j === 4 ? 2 : 1,
        [0, 1, 2, 7].includes(j) ? 7 : 15,
      );
  const money = !!p.Currency && norm(p.Currency) === norm(i.Currency);
  if (multi) checks.push(...compareItems(data, money));
  else {
    if (p.HS || i.HS) compare(12, "HS");
    compare(13, "Unit");
    const same = (a: Fields, b: Fields, k: string) =>
      !!a[k] &&
      (k === "Unit"
        ? unit(a[k]) === unit(b[k])
        : norm(a[k]) === norm(b[k] || ""));
    const match = same(p, i, "SKU") && same(p, i, "Unit");
    compare(14, "Quantity", 0, 1, 15, true, match);
    const ordered = number(p.Quantity),
      invoiced = number(i.Quantity);
    if (match && ordered && invoiced?.gt(0) && ordered.gt(invoiced)) {
      Object.assign(checks.at(-1)!, {
        status: "Review",
        points: 0,
        title: "Possible partial shipment",
        action: "Check whether the buyer agreed to partial fulfilment.",
      });
    }
    if (l.SKU && i.SKU && !same(i, l, "SKU")) {
      compare(9, "SKU", 1, 2);
      checks.at(-1)!.id = "R009-P";
    }

    compare(
      15,
      "Quantity",
      1,
      2,
      15,
      true,
      same(i, l, "SKU") && same(i, l, "Unit"),
    );
    compare(16, "Price", 0, 1, 15, true, match && money);
  }
  const derived = checks.some(
    (c) =>
      /^R0(10|11|14|16)(-|$)/.test(c.id) &&
      ["Review", "Fail"].includes(c.status),
  );
  const q = number(i.Quantity),
    r = number(i.Price),
    t = number(i.Total),
    line = number(i.Line),
    sub = number(i.Subtotal),
    disc = number(i.Discount),
    g = number(l.Gross),
    net = number(l.Net);
  if (!multi)
    add(
      17,
      "Invoice calculation",
      q && r && (line || t)
        ? q
            .mul(r)
            .toDecimalPlaces(2)
            .eq((line || t)!)
        : undefined,
      `Invoice · ${i.Quantity || "?"} × ${i.Price || "?"} vs ${i.Line || i.Total || "?"}`,
    );
  if (!multi && (sub || line))
    add(
      18,
      "Single line subtotal",
      line && sub ? line.eq(sub) : undefined,
      `Invoice · ${i.Line} vs ${i.Subtotal}`,
    );
  if (i.Subtotal || i.Discount)
    add(
      19,
      "Grand total",
      sub && t && (!i.Discount || disc)
        ? sub.minus(disc || 0).eq(t)
        : undefined,
      `Invoice · ${i.Subtotal} less ${i.Discount || 0} vs ${i.Total}`,
    );
  compare(20, "Currency");
  if (i.Discount)
    add(
      21,
      "Discount range",
      disc && sub ? disc.gte(0) && disc.lte(sub) : undefined,
      "Invoice · " + i.Discount + " of " + i.Subtotal,
    );
  compare(37, "Total", 0, 1, derived ? 0 : 15, true, money);
  checks.at(-1)!.title =
    "Commercial value " +
    (money ? i.Currency : "") +
    (checks.at(-1)!.status === "Fail" && !checks.at(-1)!.points
      ? " · derived"
      : "");
  add(
    22,
    "Gross versus net",
    g && net ? g.gte(net) : undefined,
    `Packing list · gross ${l.Gross || "?"} kg · net ${l.Net || "?"} kg`,
    30,
    "Verify both weights and correct the packing list.",
  );
  add(
    23,
    "Positive weights",
    g && net ? g.gt(0) && net.gt(0) : undefined,
    checks.at(-1)!.evidence,
  );
  if (i.Packages || l.Packages) compare(24, "Packages", 1, 2, 15, true);
  compare(25, "Incoterm");
  compare(26, "Place", 0, 1, 7);
  function required(n: number, d: Fields, names: string, title: string) {
    const missing = names.split(" ").filter((k) => !d[k]);
    add(
      n,
      title,
      missing.length ? undefined : true,
      missing.length ? "Missing " + missing.join(", ") : "Present",
    );
  }
  required(27, i, "Transport", "Invoice transport");
  required(
    28,
    i,
    "Invoice Product Quantity Price Currency Total Buyer Seller",
    "Invoice fields",
  );
  required(
    29,
    l,
    "Invoice SKU Product Quantity Unit Gross Net",
    "Packing fields",
  );
  add(
    30,
    "Three documents confirmed",
    confirmed && data.filter(Boolean).length === 3 ? true : undefined,
    "Confirm each current version",
  );
  if (i.Invoice) add(31, "Unique invoice reference", !duplicate, i.Invoice);
  if (i.Date)
    add(
      33,
      "Invoice date",
      /^\d{4}-\d\d-\d\d$/.test(i.Date) &&
        Number.isFinite(Date.parse(i.Date)) &&
        new Date(i.Date).toISOString().startsWith(i.Date),
      i.Date,
      7,
    );
  required(34, p, "Product", "Order description");
  const nums = [
    p.Quantity,
    i.Quantity,
    l.Quantity,
    p.Price,
    i.Price,
    p.Total,
    i.Total,
  ];
  if (!multi)
    add(
      35,
      "Quantities and amounts",
      nums.every(Boolean)
        ? nums.every((v, j) => (j < 3 ? number(v)?.gt(0) : number(v)?.gte(0)))
        : undefined,
      nums.join(" / "),
    );
  if (i.Terms || p.Terms) compare(36, "Terms", 0, 1, 7);
  const score = Math.max(0, 100 - checks.reduce((a, c) => a + c.points, 0)),
    done = checks.filter((c) => c.status !== "Incomplete").length;
  const band =
    done < checks.length
      ? "Incomplete review"
      : checks.some((c) => c.points === 30)
        ? "Critical finding"
        : score >= 90 &&
            checks.some(
              (c) =>
                c.status === "Review" || (c.status === "Fail" && !c.points),
            )
          ? "Review recommended"
          : score >= 90
            ? "Low detected risk"
            : score >= 70
              ? "Review recommended"
              : score >= 50
                ? "Significant review required"
                : "High detected risk";
  const products = data.map((doc) =>
    doc
      ? Array.from({ length: itemCount(doc) }, (_, j) =>
          norm(doc[fieldKey("SKU", j)]),
        )
      : [],
  );
  return { score, band, done, total: checks.length, checks, products };
}
