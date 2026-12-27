import { z } from "zod";
import { parse } from "csv-parse/sync";
import { columns, Directory, Values } from "../../packages/shared/records";
export function validate(kind: keyof typeof columns, input: unknown) {
  const fields = z.record(z.string(), z.string().trim().max(500)).parse(input);
  const required = columns[kind].slice(0, kind === "Shipment" ? 3 : 2);
  if (
    required.some((k) => !fields[k]) ||
    Object.keys(fields).some((k) => !columns[kind].includes(k))
  )
    throw Error("Check required fields and column names");
  for (const k of ["shipmentDate", "arrivalDate", "reviewDate"])
    if (fields[k]) z.iso.date().parse(fields[k]);
  if (
    fields.arrivalDate &&
    fields.shipmentDate &&
    fields.arrivalDate < fields.shipmentDate
  )
    throw Error("Arrival precedes departure");
  if (fields.email) z.email().parse(fields.email);
  if (fields.invoiceValue)
    z.string()
      .regex(/^\d{1,14}(\.\d{1,6})?$/)
      .parse(fields.invoiceValue);
  if (fields.currency)
    fields.currency = z
      .string()
      .regex(/^[A-Za-z]{3}$/)
      .parse(fields.currency)
      .toUpperCase();
  return fields;
}
export function importRows(kind: Directory, csv: string): Values[] {
  const rows: string[][] = parse(csv, {
    bom: true,
    trim: true,
    skip_empty_lines: true,
    max_record_size: 10000,
  });
  const keys = rows.shift();
  if (
    !keys ||
    new Set(keys).size !== keys.length ||
    !rows.length ||
    rows.length > 500
  )
    throw Error("Invalid header or row count");
  return rows.map((row) =>
    validate(kind, Object.fromEntries(keys.map((k, i) => [k, row[i]]))),
  );
}
