import type { Check } from "../compliance-engine/index";

export const actions = [
  "Open",
  "In review",
  "Accepted exception",
  "False positive",
] as const;
export type Decision = {
  status: (typeof actions)[number];
  reviewer: string;
  note: string;
  author: string;
  created: string;
};
export type RecordOfChecks = {
  checks: Check[];
  versions: (string | null | undefined)[];
  decisions?: Record<string, Decision[]>;
  ruleset?: string;
  products?: string[][];
  inputKey?: string;
};
export const isFinding = (c: Check) =>
  c.status === "Review" || c.status === "Fail";
export const last = (r: RecordOfChecks, c: Check) =>
  r.decisions?.[c.id]?.at(-1);
export const disposition = (r: RecordOfChecks, c: Check) =>
  last(r, c)?.status || "Open";
export const activeFinding = (r: RecordOfChecks, c: Check) =>
  isFinding(c) && ["Open", "In review"].includes(disposition(r, c));
export const severity = (c: Check) =>
  c.points >= 30
    ? "Critical"
    : c.points >= 15
      ? "High"
      : c.points >= 7 || c.status === "Review"
        ? "Medium"
        : c.points
          ? "Low"
          : "Informational";
export function category(c: Check) {
  const rule = Number(c.id.slice(1, 4));
  return rule <= 7
    ? "Identity"
    : rule <= 13 || rule === 34
      ? "Products"
      : rule <= 21 || rule >= 35
        ? "Commercial"
        : rule <= 27
          ? "Logistics"
          : "Documentation";
}
export function sources(c: Check) {
  const n = Number(c.id.slice(1, 4));
  if (c.id.includes("-") && c.id !== "R009-P") {
    const indices = [/\bOrder\b/i, /\bInvoice\b/i, /\bPacking\b/i].flatMap(
      (pattern, j) => (pattern.test(c.evidence) ? [j] : []),
    );
    if (indices.length) return indices;
  }
  if ([22, 23, 29].includes(n)) return [2];
  if ([5, 15, 24].includes(n) || c.id === "R009-P") return [1, 2];
  if ([17, 18, 19, 21, 27, 28, 31, 33].includes(n)) return [1];
  if (n === 34) return [0];
  if ([30, 35].includes(n)) return [0, 1, 2];
  return [0, 1];
}
export function carry(
  previous: RecordOfChecks | undefined,
  current: RecordOfChecks,
) {
  const decisions: Record<string, Decision[]> = {};
  if (
    !previous?.inputKey ||
    previous.inputKey !== current.inputKey ||
    previous.ruleset !== current.ruleset ||
    JSON.stringify(previous.versions) !== JSON.stringify(current.versions)
  )
    return decisions;
  for (const c of current.checks) {
    const history = previous.decisions?.[c.id];
    if (
      history &&
      isFinding(c) &&
      previous.checks.some(
        (p) =>
          p.id === c.id &&
          p.evidence === c.evidence &&
          p.title === c.title &&
          p.status === c.status &&
          p.points === c.points,
      )
    )
      decisions[c.id] = history;
  }
  return decisions;
}
function sameProducts(
  check: Check,
  previous: RecordOfChecks,
  current: RecordOfChecks,
) {
  const rule = Number(check.id.slice(1, 4));
  if ((rule < 8 || rule > 19) && ![34, 35, 37].includes(rule)) return true;
  return sources(check).every((j) => {
    const prior = previous.products?.[j],
      next = current.products?.[j];
    return (
      !!prior?.length &&
      prior.every(Boolean) &&
      JSON.stringify(prior) === JSON.stringify(next)
    );
  });
}
export function closedFindings(
  history: (RecordOfChecks & { id: string; created: string })[],
) {
  const result: {
    check: Check;
    status: string;
    when: string;
    report: string;
    decision?: Decision;
  }[] = [];
  let prior: (typeof history)[number] | undefined;
  for (const report of [...history].reverse()) {
    if (!report.checks.some((c) => c.id === "R030" && c.status === "Pass"))
      continue;
    if (prior)
      for (const check of prior.checks.filter(isFinding)) {
        const next = report.checks.find((c) => c.id === check.id);
        if (
          next &&
          isFinding(next) &&
          next.evidence === check.evidence &&
          next.title === check.title &&
          report.inputKey === prior.inputKey &&
          JSON.stringify(report.versions) === JSON.stringify(prior.versions)
        )
          continue;
        // A missing or differently matched line cannot prove the old problem was corrected.
        const passed =
          next?.status === "Pass" &&
          sameProducts(check, prior, report) &&
          (!check.id.includes("-") || check.title === next.title);
        result.push({
          check,
          status: passed ? "Resolved" : "Superseded",
          when: report.created,
          report: prior.id,
          decision: last(prior, check),
        });
      }
    prior = report;
  }
  return result.reverse();
}
export function sourceKey(c: Check, index: number) {
  const keys: Record<number, string> = {
    1: "Buyer",
    2: "Seller",
    3: "Address",
    4: "PO",
    5: "Invoice",
    6: "Destination",
    7: "Origin",
    8: "Product",
    9: "SKU",
    10: "SKU",
    11: "SKU",
    12: "HS",
    13: "Unit",
    14: "Quantity",
    15: "Quantity",
    16: "Price",
    17: "Line",
    18: "Subtotal",
    19: "Total",
    20: "Currency",
    21: "Discount",
    22: "Gross",
    23: "Net",
    24: "Packages",
    25: "Incoterm",
    26: "Place",
    31: "Invoice",
    33: "Date",
    35: "Quantity",
    36: "Terms",
    37: "Total",
  };
  const n = Number(c.id.slice(1, 4)),
    key = keys[n];
  if (!key) return "";
  const row = c.evidence.match(
    new RegExp(["Order", "Invoice", "Packing"][index] + " line ([0-9]+)"),
  )?.[1];
  return key + (row && row !== "1" ? row : "");
}
