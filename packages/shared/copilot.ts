import { labels, Check, Fields } from "../compliance-engine/index";
import {
  activeFinding,
  disposition,
  isFinding,
  RecordOfChecks,
  sourceKey,
  sources,
} from "./findings";

export const topics = [
  "field",
  "score",
  "missing",
  "summary",
  "compare",
  "quantity",
  "price",
  "weight",
  "classification",
  "regulatory",
  "guide",
  "other",
] as const;
export type Topic = (typeof topics)[number];
export type DocumentRef = {
  id: string;
  kind: number;
  filename: string;
  state: string;
  fields: Fields;
  source: { pages?: Record<string, number>; location?: string };
};
export type Citation = {
  id: string;
  kind: number;
  filename: string;
  key: string;
  location: string;
};
export type Part = {
  text: string;
  rule?: string;
  evidence?: string;
  refs?: Citation[];
};
export type Reply = { parts: Part[]; topic: Topic; followup: string };
export type Turn = Reply & {
  decisions?: number;
  id: string;
  question: string;
  created: string;
  report: string;
  mode: string;
  rating: number;
  scope: number;
};
export type Context = RecordOfChecks & {
  score: number;
  band: string;
  done: number;
  total: number;
};
const lookups: [RegExp, string][] = [
  [/invoice (number|no\b|reference|#)/i, "Invoice"],
  [/(purchase order|po) (number|no\b|reference|#)/i, "PO"],
  [/gross weight/i, "Gross"],
  [/net weight/i, "Net"],
  [/buyer|customer/i, "Buyer"],
  [/supplier|seller|exporter/i, "Seller"],
  [/country of origin/i, "Origin"],
  [/destination/i, "Destination"],
  [/incoterm/i, "Incoterm"],
  [/currency/i, "Currency"],
  [/invoice (value|total)|total (amount|value)/i, "Total"],
  [/invoice date|order date/i, "Date"],
  [/payment terms/i, "Terms"],
  [/packages/i, "Packages"],
];
function fieldFor(question: string) {
  return lookups.find(([pattern]) => pattern.test(question))?.[1];
}
export function intent(question: string, prior?: Topic): Topic {
  const q = question.toLowerCase();
  if (
    /regulat|requirement|legal|clearance|compliant|customs|restrictions|tariff|duty/.test(
      q,
    )
  )
    return "regulatory";
  if (/classif|hs code|commodity code/.test(q)) return "classification";
  if (/missing|unconfirmed|not uploaded/.test(q)) return "missing";
  if (/score|deduct|points|coverage/.test(q)) return "score";
  if (
    fieldFor(q) &&
    !/compare|differ|discrepan|wrong|mismatch|why|issue/.test(q)
  )
    return "field";
  if (/quantity|quantities|units|pieces|how many|packed/.test(q))
    return "quantity";
  if (/price|currency|value|amount|total/.test(q)) return "price";
  if (/weight|gross|net weight/.test(q)) return "weight";
  if (/compare|comparison|difference between/.test(q)) return "compare";
  if (
    /what is (a|an|the) |how (do|can|to)|what should|explain the process/.test(
      q,
    )
  )
    return "guide";
  if (
    /wrong|unresolved|issues?|findings?|discrepanc|summari|review|problems?|risks?|mistakes?/.test(
      q,
    )
  )
    return "summary";
  if (
    prior &&
    prior !== "field" &&
    /^(why|what next|how do i fix|explain|more detail|tell me more)/.test(q)
  )
    return prior;
  return "other";
}
export function documentKinds(q: string, scope: number) {
  if (scope >= 0) return [scope];
  return [/purchase order|\bpo\b/i, /invoice/i, /packing list/i].flatMap(
    (pattern, i) => (pattern.test(q) ? [i] : []),
  );
}
export function answer(
  question: string,
  topic: Topic,
  scope: number,
  r: Context,
  docs: DocumentRef[],
): Reply {
  const parts: Part[] = [];
  const kinds = documentKinds(question, scope);
  const current = labels.map((_, n) =>
    docs.find((d) => d.id === r.versions[n] && d.kind === n),
  );
  const absent = labels.filter((_, n) => !current[n]);
  const pending = current.flatMap((d, n) =>
    d && d.state !== "Confirmed" ? [labels[n] + " (" + d.state + ")"] : [],
  );
  function finish(followup = "Summarize unresolved issues") {
    return { parts, topic, followup };
  }
  if (topic === "regulatory") {
    parts.push({
      text: "No verified shipment-specific regulatory records or tariff rates are available here. The document score cannot establish compliance. Use Trade intelligence for destination research links and confirm applicability with a qualified reviewer.",
    });
    return finish("What information do I need for classification?");
  }
  if (topic === "classification") {
    parts.push({
      text: "General guidance · Gather the intended use, material composition, construction, manufacturing process, specifications, origin and destination. For bed linen, check whether it is knitted or crocheted and whether it is printed. Review the sources in Trade intelligence before confirming a candidate.",
    });
    return finish();
  }
  if (topic === "guide") {
    parts.push({
      text: "General guidance · The purchase order records agreed quantities and prices. Check what was billed on the commercial invoice against what was packed on the packing list. Verify every extracted field with the original, then confirm each document and review exceptions.",
    });
    return finish("Which documents are missing?");
  }
  if (topic === "other") {
    parts.push({
      text: "I can’t substantiate an answer from this shipment review. Ask about its documents, quantities, prices, weights, missing information or score.",
    });
    return finish("Why is the shipment score low?");
  }
  if (absent.length)
    parts.push({ text: "Missing documents · " + absent.join(", ") + "." });
  if (pending.length)
    parts.push({
      text:
        "Awaiting confirmation · " +
        pending.join(", ") +
        ". Check the originals before relying on the results.",
    });
  if (topic === "missing") {
    if (!absent.length && !pending.length)
      parts.push({ text: "All three documents are present and confirmed." });
    for (const c of r.checks.filter(
      (c) => c.status === "Incomplete" && c.evidence.startsWith("Missing "),
    ))
      parts.push({ text: c.title + " · " + c.evidence, rule: c.id });
    return finish("Why is the shipment score low?");
  }
  if (topic === "field") {
    const key = fieldFor(question);
    if (!key) return finish();
    const available = kinds.length ? kinds : [0, 1, 2];
    for (const n of available) {
      const doc = current[n];
      if (!doc || !doc.fields[key]) continue;
      const page = doc.source.pages?.[key];
      const location = page ? (doc.source.location || "page") + " " + page : "";
      parts.push({
        text: labels[n] + " · " + key,
        evidence: doc.fields[key],
        refs: [{ id: doc.id, kind: n, filename: doc.filename, key, location }],
      });
    }
    if (!parts.some((p) => p.refs))
      parts.push({
        text:
          "No saved " +
          key.toLowerCase() +
          " value is available for this selection.",
      });
    return finish("Compare the invoice with the packing list.");
  }
  function cite(c: Check) {
    return sources(c).flatMap((n) => {
      const doc = current[n];
      if (!doc) return [];
      const key = sourceKey(c, n),
        page = doc.source.pages?.[key];
      return [
        {
          id: doc.id,
          kind: n,
          filename: doc.filename,
          key,
          location: page ? (doc.source.location || "page") + " " + page : "",
        },
      ];
    });
  }
  function add(c: Check, score = false) {
    parts.push({
      rule: c.id,
      text:
        c.title +
        " · " +
        (isFinding(c) ? disposition(r, c) : c.status) +
        (score ? " · −" + c.points + " points" : "") +
        (c.status === "Pass" ? "" : ". " + c.action),
      evidence: c.evidence,
      refs: cite(c),
    });
  }
  if (r.done < r.total)
    parts.push({
      text:
        "Incomplete review · " +
        r.done +
        " of " +
        r.total +
        " checks completed. Results are provisional.",
    });
  if (topic === "score") {
    const deduction = r.checks.reduce((sum, c) => sum + c.points, 0);
    parts.push({
      text:
        "Shipment score · " +
        r.score +
        "/100 · " +
        r.band +
        ". Starting from 100, deductions total " +
        deduction +
        " points, with a floor of zero. Documented exceptions keep their deductions.",
    });
    const findings = r.checks
      .filter(isFinding)
      .sort((a, b) => b.points - a.points);
    for (const c of findings.slice(0, 20)) add(c, true);
    if (findings.length > 20)
      parts.push({
        text: "Showing the 20 largest deductions. The full report includes all findings.",
      });
    return finish("Which documents are missing?");
  }
  if (kinds.some((n) => !current[n]))
    return finish("Which documents are missing?");
  const selected = r.checks
    .filter((c) => {
      const rule = Number(c.id.slice(1, 4)),
        refs = sources(c);
      if (kinds.length && !kinds.every((n) => refs.includes(n))) return false;
      switch (topic) {
        case "compare":
          return refs.length >= 2 && rule !== 30;
        case "quantity":
          return [13, 14, 15].includes(rule);
        case "price":
          return [16, 17, 18, 19, 20, 21, 37].includes(rule);
        case "weight":
          return [22, 23].includes(rule);
        default:
          return /unresolved|open issues/i.test(question)
            ? activeFinding(r, c)
            : isFinding(c);
      }
    })
    .sort(
      (a, b) =>
        Number(isFinding(b)) - Number(isFinding(a)) || b.points - a.points,
    );
  if (!selected.length)
    parts.push({
      text:
        topic === "summary"
          ? "No matching findings in the current review. Missing information may still prevent checks."
          : "No comparable results are available for this question and document selection.",
    });
  else {
    parts.push({
      text:
        selected.length +
        " matching " +
        (selected.length === 1 ? "check" : "checks") +
        (kinds.length
          ? " · " + kinds.map((n) => labels[n]).join(" and ")
          : "") +
        ". " +
        (selected.length > 20
          ? "Showing the first 20. Open the full report for all checks."
          : ""),
    });
    for (const c of selected.slice(0, 20)) add(c);
  }
  return finish("Why is the shipment score low?");
}
