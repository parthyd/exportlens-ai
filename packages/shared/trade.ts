import Decimal from "decimal.js";
import { z } from "zod";

const EU =
  "Austria|Belgium|Bulgaria|Croatia|Cyprus|Czechia|Denmark|Estonia|Finland|France|Germany|Greece|Hungary|Ireland|Italy|Latvia|Lithuania|Luxembourg|Malta|Netherlands|Poland|Portugal|Romania|Slovakia|Slovenia|Spain|Sweden".split(
    "|",
  );
export const markets = ["United States", "United Kingdom", ...EU];
export function country(value: string) {
  const name = value.trim().toLowerCase().replaceAll(".", "");
  if (["uk", "gb", "united kingdom"].includes(name)) return markets[1];
  if (["us", "usa", "united states of america"].includes(name))
    return markets[0];
  if (name === "czech republic") return "Czechia";
  return markets.find((v) => v.toLowerCase() === name);
}
export function guides(destination: string) {
  const name = country(destination);
  if (!name) return;
  if (name === markets[0])
    return {
      title: "USITC Harmonized Tariff Schedule",
      tariff: "https://hts.usitc.gov/",
      label: "FTC textile and wool guidance",
      textile:
        "https://www.ftc.gov/business-guidance/resources/threading-your-way-through-labeling-requirements-under-textile-wool-acts",
      prompt:
        "Check product coverage, fibre disclosure, origin marking and business identification with the importer.",
    };
  if (name === markets[1])
    return {
      title: "UK Trade Tariff",
      tariff: "https://www.gov.uk/trade-tariff",
      label: "GOV.UK textile labelling",
      textile: "https://www.gov.uk/guidance/textile-labelling",
      prompt:
        "Check fibre content and whether different textile components need separate disclosures. Verify the applicable UK destination regime.",
    };
  return {
    title: "European Commission TARIC",
    tariff:
      "https://taxation-customs.ec.europa.eu/online-services/online-services-and-databases-customs/eu-customs-tariff-taric_en",
    label: "Your Europe textile labels",
    textile:
      "https://europa.eu/youreurope/business/product-rules-compliance/textiles-and-footwear/textile-label/index_en.htm",
    prompt:
      "Check the textile fibre threshold, product exclusions and language requirements for " +
      name +
      ". Confirm local rules separately.",
  };
}
const text = z.string().trim().min(1).max(300);
const digits = z.string().regex(/^\d{6,12}$/);
const money = z.string().regex(/^\d{1,14}(\.\d{1,6})?$/);
const optionalAmount = z.union([money, z.literal("")]).default("");
export const dutyForm = z
  .object({
    origin: text,
    destination: text,
    product: text,
    code: digits,
    shipmentDate: z.iso.date(),
    currency: z.string().regex(/^[A-Z]{3}$/),
    invoiceValue: money,
    freight: optionalAmount,
    insurance: optionalAmount,
    customsValue: money,
    rate: z.string().regex(/^\d{1,4}(\.\d{1,6})?$/),
    charges: optionalAmount,
    source: text,
    effective: z.iso.date(),
    preference: z.enum([
      "Not claimed",
      "Eligibility unverified",
      "Eligibility checked by user",
    ]),
    confirmed: z.literal(true),
  })
  .strict()
  .refine((d) => d.effective <= d.shipmentDate, {
    message: "The rate must be effective by the shipment date.",
  });
export type DutyInput = z.infer<typeof dutyForm>;
const D = Decimal.clone({ precision: 48, rounding: Decimal.ROUND_HALF_UP });
export function estimate(input: unknown) {
  const fields = dutyForm.parse(input);
  const duty = new D(fields.customsValue)
    .mul(fields.rate)
    .div(100)
    .toDecimalPlaces(2);
  return {
    fields,
    duty: duty.toFixed(2),
    total: duty.plus(fields.charges || 0).toFixed(2),
  };
}
export type Estimate = ReturnType<typeof estimate>;
export const classification = z
  .object({
    system: z.enum(["HS", "India", "Destination"]),
    jurisdiction: text,
    code: digits,
    description: text,
    source: z.url({ protocol: /^https$/ }).max(500),
    version: text,
    effective: z.iso.date(),
    expires: z.iso.date().optional(),
    keywords: z.array(z.string().trim().min(2).max(60)).min(1).max(16),
  })
  .strict()
  .refine((c) => !c.expires || c.expires >= c.effective)
  .refine((c) =>
    c.system === "HS"
      ? c.code.length === 6 && c.jurisdiction === "International"
      : c.system === "India"
        ? c.jurisdiction === "India"
        : !!country(c.jurisdiction),
  );
export const importSchema = z.array(classification).min(1).max(500);
export const attributes = z.object({
  product: text,
  description: z.string().max(500),
  material: z.string().max(500),
  process: z.string().max(500),
  use: z.string().max(500),
  origin: text,
  destination: text,
  specifications: z.string().max(500),
  family: z.enum(["Other", "Bed linen", "Toilet or kitchen linen"]),
  construction: z.enum([
    "Unknown",
    "Knitted or crocheted",
    "Other construction",
  ]),
  printed: z.enum(["Unknown", "Yes", "No"]),
  cotton: z.enum(["Unknown", "Yes", "No"]),
  terry: z.enum(["Unknown", "Yes", "No"]),
});
export type Profile = z.infer<typeof attributes>;
export type Classification = z.infer<typeof classification>;
export const chapter =
  "https://www.wcoomd.org/-/media/wco/public/global/pdf/topics/nomenclature/instruments-and-tools/hs-nomenclature-2022/2022/1163_2022e.pdf?la=en";
function hs(code: string, description: string): Classification {
  return {
    system: "HS",
    jurisdiction: "International",
    version: "HS 2022 · Chapter 63",
    code,
    description,
    effective: "2022-01-01",
    source: chapter,
    keywords: [],
  };
}
export type Match = {
  record: Classification;
  reason: string;
  imported: boolean;
};
export function candidates(
  p: Profile,
  asOf: string,
  library: Classification[] = [],
) {
  const list: Match[] = [];
  function add(code: string, description: string, reason: string) {
    const record = hs(code, description);
    if (record.effective <= asOf)
      list.push({ record, reason, imported: false });
  }
  if (p.family === "Bed linen") {
    if (p.construction !== "Other construction")
      add(
        "630210",
        "Bed linen made by knitting or crochet",
        "Applies only if the construction is knitted or crocheted.",
      );
    if (p.construction !== "Knitted or crocheted" && p.cotton === "Yes") {
      if (p.printed !== "No")
        add(
          "630221",
          "Printed cotton bed linen, other construction",
          "Check the print and rule out knitting or crochet.",
        );
      if (p.printed !== "Yes")
        add(
          "630231",
          "Other cotton bed linen",
          "Check that the fabric is neither printed nor knitted or crocheted.",
        );
    }
  }
  if (
    p.family === "Toilet or kitchen linen" &&
    p.cotton === "Yes" &&
    p.terry !== "No"
  )
    add(
      "630260",
      "Cotton toilet or kitchen linen made with terry fabric",
      "Verify terry towelling or a similar terry structure and end use.",
    );
  const normalized = (v: string) =>
    " " +
    v
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim() +
    " ";
  const query = normalized(
    [
      p.product,
      p.description,
      p.material,
      p.use,
      p.specifications,
      p.process,
    ].join(" "),
  );
  const imported = library
    .filter(
      (c) =>
        c.effective <= asOf &&
        (!c.expires || c.expires >= asOf) &&
        (c.system === "HS" ||
          (c.system === "India"
            ? p.origin.trim().toLowerCase() === "india"
            : country(p.destination) === country(c.jurisdiction))),
    )
    .map((record) => ({
      record,
      matched: [...new Set(record.keywords)].filter(
        (k) => normalized(k).trim() && query.includes(normalized(k)),
      ),
    }))
    .filter((x) => x.matched.length)
    .sort((a, b) => b.matched.length - a.matched.length);
  for (const { record, matched } of imported)
    list.push({
      record,
      reason: "Workspace keywords matched " + matched.join(", "),
      imported: true,
    });
  return list.slice(0, 3);
}

// Unknown details can broaden research results, but never authorize a catalog update.
export function canConfirm(profile: Profile, match: Match) {
  if (match.imported) return true;
  if (match.record.code === "630210")
    return profile.construction === "Knitted or crocheted";
  if (match.record.code === "630260")
    return profile.terry === "Yes" && profile.cotton === "Yes";
  return (
    profile.construction === "Other construction" &&
    profile.printed !== "Unknown" &&
    profile.cotton === "Yes"
  );
}
