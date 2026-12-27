import { useState, ReactNode } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Calculator,
  Tags,
} from "lucide-react";
import {
  canConfirm,
  attributes,
  candidates,
  Classification,
  chapter,
  Profile,
  Estimate,
  estimate,
  guides,
  Match,
} from "../../../packages/shared/trade";
import type { Shipment } from "./page";
import type { Entry, Values } from "../../../packages/shared/records";

export type SavedTrade = { id: string; created: string } & (
  | { kind: "estimate"; payload: Estimate & { author: string } }
  | {
      kind: "classify";
      payload: Match & {
        sku: string;
        profile: Profile;
        author: string;
        asOf: string;
        status: string;
      };
    }
);
type Props = {
  ship: Shipment;
  products: Entry[];
  library: Classification[];
  records: SavedTrade[];
  back: () => void;
  save: (op: string, body: object) => Promise<void>;
};
function Link({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a target="_blank" rel="noopener noreferrer" href={href}>
      {children} <ArrowUpRight />
    </a>
  );
}
function Links({ destination }: { destination: string }) {
  const guide = guides(destination);
  return (
    <aside className="panel routeSources">
      <small>DESTINATION SOURCES</small>
      <h3>{destination}</h3>
      {guide ? (
        <>
          <Link href={guide.tariff}>{guide.title}</Link>
          <p>
            Check the destination code, measures and rate for your shipment
            date.
          </p>
          <hr />
          <h3>For textile products</h3>
          <p>{guide.prompt}</p>
          <Link href={guide.textile}>{guide.label}</Link>
        </>
      ) : (
        <p>
          No destination guide is available. Select the actual country in
          shipment details.
        </p>
      )}
      <div className="caution">
        Regulatory coverage unavailable. These links are research aids. No
        requirements, tariff rates or preferential eligibility have been
        verified for this shipment.
      </div>
    </aside>
  );
}
function Breakdown({ data }: { data: Estimate }) {
  const { fields: f, duty, total } = data;
  return (
    <div className="breakdown">
      <small>MANUAL ESTIMATE · {f.currency}</small>
      <h2>
        {f.currency} {duty}
      </h2>
      <p>
        Customs value {f.customsValue} × {f.rate}%
      </p>
      <div className="row">
        <span>Additional charges</span>
        <b>{f.charges || "0"}</b>
      </div>
      <div className="row">
        <span>Duty plus charges</span>
        <b>
          {f.currency} {total}
        </b>
      </div>
      <p>
        {f.source} · effective {f.effective} · {f.preference}
      </p>
      <p>
        Excludes VAT, other taxes and any charges not entered. Freight and
        insurance are informational. No conversion or preference adjustment is
        applied.
      </p>
    </div>
  );
}
function Duty({ ship, save }: { ship: Shipment; save: Props["save"] }) {
  const m = ship.metadata;
  const [values, set] = useState<Values>({
    origin: m.origin || "India",
    destination: ship.destination,
    product: m.product || m.description || "",
    code: "",
    invoiceValue: m.invoiceValue || "",
    currency: m.currency || "",
    shipmentDate: m.shipmentDate || "",
    freight: "",
    insurance: "",
    rate: "",
    customsValue: "",
    charges: "",
    preference: "Not claimed",
    source: "",
    effective: "",
  });
  const [confirmed, check] = useState(false),
    [notice, say] = useState(""),
    [busy, wait] = useState(false);
  let data: Estimate | undefined;
  try {
    data = estimate({ ...values, confirmed });
  } catch {}
  const labels: Values = {
    product: "Product description",
    code: "Classification code",
    shipmentDate: "Shipment date",
    currency: "Currency",
    invoiceValue: "Invoice value",
    freight: "Freight (optional)",
    insurance: "Insurance (optional)",
    customsValue: "Customs value",
    rate: "Duty rate (%)",
    charges: "Other charges (optional)",
    source: "Rate source or reference",
    effective: "Rate effective date",
  };
  function update(k: string, v: string) {
    set({ ...values, [k]: k === "currency" ? v.toUpperCase() : v });
    check(false);
    say("");
  }
  return (
    <form
      className="panel"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!data || busy) return;
        wait(true);
        try {
          await save("estimate", data.fields);
          say("Estimate saved to shipment history.");
        } catch (e) {
          say((e as Error).message);
        } finally {
          wait(false);
        }
      }}
    >
      <h3>Manual duty estimate</h3>
      <p>
        For one ad valorem rate in a single currency. Enter the customs value
        independently and check the rate using the applicable tariff schedule.
      </p>
      <div className="inputs">
        {Object.entries(labels).map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              name={k}
              type={k === "shipmentDate" || k === "effective" ? "date" : "text"}
              max={k === "effective" ? values.shipmentDate : undefined}
              required={!["freight", "insurance", "charges"].includes(k)}
              maxLength={k === "currency" ? 3 : k === "code" ? 12 : 300}
              inputMode={
                [
                  "freight",
                  "insurance",
                  "invoiceValue",
                  "customsValue",
                  "rate",
                  "charges",
                ].includes(k)
                  ? "decimal"
                  : undefined
              }
              pattern={
                k === "currency"
                  ? "[A-Z]{3}"
                  : k === "code"
                    ? "[0-9]{6,12}"
                    : undefined
              }
              value={values[k]}
              onChange={(e) => update(k, e.target.value)}
            />
          </label>
        ))}
      </div>
      <label>
        Preference status
        <select
          value={values.preference}
          onChange={(e) => update("preference", e.target.value)}
        >
          {[
            "Not claimed",
            "Eligibility unverified",
            "Eligibility checked by user",
          ].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label className="attest">
        <input
          type="checkbox"
          checked={confirmed}
          required
          onChange={(e) => check(e.target.checked)}
        />
        I checked the customs value, rate and effective date for this shipment.
      </label>
      {data ? (
        <Breakdown data={data} />
      ) : (
        confirmed && (
          <p role="alert">
            Check required inputs, dates, 6–12 code digits, three-letter
            currency and nonnegative amounts with up to six decimal places.
          </p>
        )
      )}
      {notice && <p role="status">{notice}</p>}
      <button disabled={busy || !!ship.archived || !data}>Save estimate</button>
    </form>
  );
}
function describe(entry: Entry | undefined, ship: Shipment): Profile {
  const v = entry?.values || ship.metadata;
  return {
    product: v.product || "",
    description: v.description || "",
    specifications: v.specifications || "",
    material: [v.material, v.composition]
      .filter(Boolean)
      .join(" ")
      .slice(0, 500),
    origin: ship.metadata.origin || "India",
    destination: ship.destination,
    use: "",
    process: "",
    family: "Other",
    construction: "Unknown",
    cotton: "Unknown",
    printed: "Unknown",
    terry: "Unknown",
  };
}
function Classifier({ ship, products, save, library }: Props) {
  const [selected, select] = useState(
    products.find((p) => p.values.sku === ship.metadata.sku)?.id || "",
  );
  const product = products.find((p) => p.id === selected);
  const [p, set] = useState<Profile>(() => describe(product, ship));
  const [confirmed, check] = useState(-1),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const asOf =
    ship.metadata.shipmentDate || new Date().toISOString().slice(0, 10);
  const matches = attributes.safeParse(p).success
    ? candidates(p, asOf, library)
    : [];
  function update(key: string, v: string) {
    set({ ...p, [key]: v });
    check(-1);
    say("");
  }
  function question(
    k: "family" | "construction" | "cotton" | "printed" | "terry",
    label: string,
  ) {
    return (
      <label>
        {label}
        <select
          name={k}
          value={p[k]}
          onChange={(e) => update(k, e.target.value)}
        >
          {attributes.shape[k].options.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <section className="panel">
      <h3>Classification research</h3>
      <p>
        Rule-based suggestions from selected{" "}
        <Link href={chapter}>WCO HS 2022 entries</Link> and {library.length}{" "}
        workspace records. Reference date {asOf}
        {!ship.metadata.shipmentDate ? " (today)" : ""}.
      </p>
      <p>
        International six-digit HS codes are starting points. Check Indian and
        destination tariff codes separately. No automatic classification is
        applied.
      </p>
      <label>
        Catalog product
        <select
          value={selected}
          onChange={(e) => {
            const id = e.target.value;
            select(id);
            set(
              describe(
                products.find((x) => x.id === id),
                ship,
              ),
            );
            check(-1);
            say("");
          }}
        >
          <option value="">Explore without saving</option>
          {products.map((e) => (
            <option key={e.id} value={e.id}>
              {e.values.sku} · {e.values.product}
            </option>
          ))}
        </select>
      </label>
      <div className="inputs">
        {(
          [
            "product",
            "description",
            "material",
            "process",
            "use",
            "specifications",
          ] as const
        ).map((k, i) => (
          <label key={k}>
            {
              [
                "Product name",
                "Description",
                "Material and composition",
                "Manufacturing process",
                "Intended use",
                "Specifications",
              ][i]
            }
            <input
              name={k}
              readOnly={!!product && k === "product"}
              value={p[k]}
              maxLength={k === "product" ? 300 : 500}
              onChange={(e) => update(k, e.target.value)}
            />
          </label>
        ))}
      </div>
      <h3>Which description fits?</h3>
      <div className="inputs">
        {question("family", "Product family")}
        {p.family === "Bed linen" &&
          question("construction", "Fabric construction")}
        {p.family !== "Other" && question("cotton", "Classifiable as cotton?")}
        {p.family === "Bed linen" &&
          p.construction !== "Knitted or crocheted" &&
          question("printed", "Printed fabric?")}
        {p.family === "Toilet or kitchen linen" &&
          question("terry", "Terry fabric or similar?")}
      </div>
      {p.family !== "Other" && p.cotton === "Unknown" && (
        <p>
          Check fibre composition and applicable textile notes before selecting
          cotton.
        </p>
      )}
      {p.family === "Bed linen" &&
        (p.construction === "Unknown" ||
          (p.printed === "Unknown" &&
            p.construction === "Other construction")) && (
          <p>Check construction and print to narrow these alternatives.</p>
        )}
      {!matches.length && (
        <p className="caution">
          No supported candidate yet. Enter a product name and select its
          family. Coverage is limited to selected bed, toilet and kitchen linens
          plus imported keywords.
        </p>
      )}
      {matches.map(({ record: r, reason, imported }, i) => (
        <div className="candidate" key={i}>
          <small>
            {r.system} · {r.jurisdiction} ·{" "}
            {imported ? "Unverified workspace data" : r.version}
          </small>
          <h3>
            {r.code} · {r.description}
          </h3>
          <p>{reason}</p>
          <Link href={r.source}>
            Source · {r.version} · effective {r.effective}
          </Link>
          {!canConfirm(p, matches[i]) && (
            <p>
              Answer the remaining fabric questions before confirming this
              candidate.
            </p>
          )}
          {product && !ship.archived && canConfirm(p, matches[i]) && (
            <>
              <label className="attest">
                <input
                  type="checkbox"
                  checked={confirmed === i}
                  onChange={(e) => check(e.target.checked ? i : -1)}
                />
                I reviewed this candidate and confirm it for{" "}
                {product.values.sku}
                {product.values.classification
                  ? " in place of " + product.values.classification
                  : ""}
                .
              </label>
              <button
                disabled={confirmed !== i || busy}
                onClick={async () => {
                  wait(true);
                  try {
                    await save("classify", {
                      entryId: selected,
                      expectedProduct: product.values,
                      profile: p,
                      candidate: i,
                      record: r,
                      confirmed: true,
                    });
                    say(
                      "Classification saved to product and shipment history.",
                    );
                    check(-1);
                  } catch (e) {
                    say((e as Error).message);
                  } finally {
                    wait(false);
                  }
                }}
              >
                Save classification
              </button>
            </>
          )}
        </div>
      ))}
      {msg && <p role="status">{msg}</p>}
    </section>
  );
}
function Library({ library, save }: Props) {
  const [file, set] = useState<File>(),
    [msg, say] = useState("");
  return (
    <form
      className="panel"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!file) return;
        try {
          if (file.size > 500000) throw Error("Use a file under 500 KB.");
          const records = JSON.parse(await file.text());
          if (
            library.length &&
            !confirm("Replace the existing workspace classification library?")
          )
            return;
          await save("library", { authorized: true, records });
          say("Workspace library imported.");
        } catch (e) {
          say((e as Error).message);
        }
      }}
    >
      <h3>Workspace classification data</h3>
      <p>
        {library.length} imported records. Upload an authorized JSON array with
        up to 500 records. This replaces the workspace library. Imported records
        are unverified and never supply duty rates.
      </p>
      <label>
        JSON dataset
        <input
          type="file"
          accept=".json"
          required
          onChange={(e) => set(e.target.files?.[0])}
        />
      </label>
      <label className="attest">
        <input type="checkbox" required />I have permission to use this dataset.
      </label>
      <button>Import library</button>
      {msg && <p role="status">{msg}</p>}
      <details>
        <summary>Required format</summary>
        <p>
          Provide system (HS, India or Destination), jurisdiction
          (International, India or a supported destination), code as a string,
          description, HTTPS source, version, effective date and keywords as an
          array of phrases. Optional expires date. Use YYYY-MM-DD dates.
        </p>
      </details>
    </form>
  );
}
export function Trade(props: Props) {
  const { ship, back, records } = props;
  const [tab, choose] = useState("Classification");
  return (
    <section className="trade">
      <button className="plain" onClick={back}>
        <ArrowLeft />
        {ship.ref}
      </button>
      <h2>Trade intelligence</h2>
      <p>
        {ship.metadata.origin || "India"} → {ship.destination} · {ship.buyer}
        {ship.archived ? " · Archived" : ""}
      </p>
      <div className="actions">
        {[
          ["Classification", Tags],
          ["Duty calculator", Calculator],
          ["Data library", BookOpen],
        ].map(([name, Icon]) => (
          <button
            key={String(name)}
            className={name === tab ? "" : "light"}
            onClick={() => choose(String(name))}
          >
            <Icon />
            {String(name)}
          </button>
        ))}
      </div>
      <div className="tradeGrid">
        <div>
          <div hidden={tab !== "Duty calculator"}>
            <Duty ship={ship} save={props.save} />
          </div>
          {tab === "Classification" ? (
            <Classifier {...props} />
          ) : tab === "Data library" ? (
            <Library {...props} />
          ) : null}
        </div>
        <div>
          <Links destination={ship.destination} />
          <section className="panel">
            <h3>Shipment history ({records.length})</h3>
            {!records.length && (
              <p>Saved estimates and product decisions will appear here.</p>
            )}
            {records.map((r) => (
              <details key={r.id}>
                <summary>
                  {r.kind === "estimate"
                    ? r.payload.fields.currency + " " + r.payload.duty + " duty"
                    : r.payload.sku + " · " + r.payload.record.code}
                </summary>
                <p>
                  {r.created.slice(0, 10)} · {r.payload.author}
                </p>
                {r.kind === "estimate" ? (
                  <>
                    <Breakdown data={r.payload} />
                    <p>
                      {r.payload.fields.origin} → {r.payload.fields.destination}{" "}
                      · {r.payload.fields.product} · {r.payload.fields.code} ·{" "}
                      {r.payload.fields.shipmentDate}
                    </p>
                    <p>
                      Invoice {r.payload.fields.invoiceValue} · Freight{" "}
                      {r.payload.fields.freight || "—"} · Insurance{" "}
                      {r.payload.fields.insurance || "—"}
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      {r.payload.status} · {r.payload.record.jurisdiction} ·{" "}
                      {r.payload.record.description}
                    </p>
                    <p>{r.payload.reason}</p>
                    <p>
                      {r.payload.profile.product} · {r.payload.profile.origin} →{" "}
                      {r.payload.profile.destination}
                    </p>
                    <p>
                      {r.payload.record.system} · effective{" "}
                      {r.payload.record.effective} · assessed for{" "}
                      {r.payload.asOf}
                    </p>
                    {r.payload.imported && <p>Unverified workspace source</p>}
                    <Link href={r.payload.record.source}>
                      {r.payload.record.version}
                    </Link>
                  </>
                )}
              </details>
            ))}
          </section>
        </div>
      </div>
    </section>
  );
}
