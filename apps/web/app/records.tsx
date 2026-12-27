import { markets } from "../../../packages/shared/trade";
import { useState } from "react";
import {
  columns,
  title,
  Values,
  Directory,
  Entry,
} from "../../../packages/shared/records";
import { Plus, ArrowLeft, UploadCloud } from "lucide-react";

type EditorProps = {
  kind: keyof typeof columns;
  heading: string;
  initial: Values;
  entries: Entry[];
  cancel: () => void;
  save: (values: Values) => void;
};
export function Editor({
  kind,
  heading,
  initial,
  entries,
  cancel,
  save,
}: EditorProps) {
  const [values, set] = useState(initial);
  function apply(id: string) {
    const entry = entries.find((e) => e.id === id);
    if (!entry) return;
    const selected =
      entry.kind === "Buyers"
        ? ["buyer", "destination", "currency", "incoterm"]
        : ["product", "sku", "unit", "origin", "description"];
    set({
      ...values,
      ...Object.fromEntries(selected.map((k) => [k, entry.values[k] || ""])),
    });
  }
  return (
    <form
      className="panel editor"
      onSubmit={(e) => {
        e.preventDefault();
        save(values);
      }}
    >
      <small>{kind.toUpperCase()}</small>
      <h2>{heading}</h2>
      {kind === "Shipment" && entries.length > 0 && (
        <div className="pickers">
          {["Buyers", "Products"].map((group) => (
            <label key={group}>
              Saved {group.toLowerCase()}
              <select value="" onChange={(e) => apply(e.target.value)}>
                <option value="">Copy details from…</option>
                {entries
                  .filter((e) => e.kind === group)
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.values.buyer ||
                        e.values.product + " · " + e.values.sku}
                    </option>
                  ))}
              </select>
            </label>
          ))}
        </div>
      )}
      <datalist id="markets">
        {markets.map((country) => (
          <option key={country} value={country} />
        ))}
      </datalist>
      <div className="inputs">
        {columns[kind].map((k, i) => {
          const required = i < (kind === "Shipment" ? 3 : 2);
          return (
            <label key={k}>
              {title(k)}
              {required ? " *" : ""}
              <input
                name={k}
                list={k === "destination" ? "markets" : undefined}
                required={required}
                maxLength={500}
                type={
                  k.endsWith("Date") ? "date" : k === "email" ? "email" : "text"
                }
                min={k === "arrivalDate" ? values.shipmentDate : undefined}
                pattern={
                  k === "currency"
                    ? "[a-zA-Z]{3}"
                    : k === "invoiceValue"
                      ? "[0-9]{1,14}([.][0-9]{1,6})?"
                      : undefined
                }
                value={values[k] || ""}
                onChange={(e) => set({ ...values, [k]: e.target.value })}
              />
            </label>
          );
        })}
      </div>
      <div className="row">
        <button type="button" className="light" onClick={cancel}>
          Cancel
        </button>
        <button>{heading === "New shipment" ? heading : "Save changes"}</button>
      </div>
    </form>
  );
}
type DirectoryProps = {
  kind: Directory;
  entries: Entry[];
  back: () => void;
  mutate: (payload: object) => Promise<number>;
};
export function DirectoryView({ kind, entries, back, mutate }: DirectoryProps) {
  const [edit, setEdit] = useState<Entry>(),
    [query, search] = useState(""),
    [group, filter] = useState(""),
    [message, say] = useState("");
  const key = kind === "Buyers" ? "destination" : "category",
    noun = kind === "Buyers" ? "buyer" : "product";
  const all = entries.filter((e) => e.kind === kind);
  const filtered = all.filter(
    (e) =>
      (!group || e.values[key] === group) &&
      Object.values(e.values)
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  async function change(payload: object) {
    say("");
    try {
      const n = await mutate(payload);
      say(n === 1 ? "Directory updated." : n + " records added.");
      setEdit(undefined);
    } catch (e) {
      say((e as Error).message);
    }
  }
  return (
    <>
      <button className="plain" onClick={back}>
        <ArrowLeft />
        Shipments
      </button>
      {message && <p role="status">{message}</p>}
      {edit ? (
        <Editor
          heading={(edit.id ? "Edit " : "New ") + noun}
          kind={kind}
          entries={[]}
          initial={edit.values}
          cancel={() => setEdit(undefined)}
          save={(values) =>
            change({ action: "save", id: edit.id || undefined, values })
          }
        />
      ) : (
        <>
          <div className="row">
            <h2>{kind}</h2>
            <button
              onClick={() => {
                say("");
                setEdit({ id: "", kind, values: {} });
              }}
            >
              <Plus />
              New {noun}
            </button>
          </div>
          <section className="panel">
            <div className="pickers">
              <input
                aria-label={"Search " + kind}
                placeholder={"Search " + kind.toLowerCase()}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <select
                aria-label={key}
                value={group}
                onChange={(e) => filter(e.target.value)}
              >
                <option value="">
                  All {kind === "Buyers" ? "destinations" : "categories"}
                </option>
                {[
                  ...new Set(all.map((x) => x.values[key]).filter(Boolean)),
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </div>
            {filtered.map((e) => (
              <div className="row item" key={e.id}>
                <div>
                  <b>{e.values.buyer || e.values.product}</b>
                  <p>
                    {[
                      e.values.sku,
                      e.values[key],
                      e.values.email,
                      e.values.unit,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div>
                  <button
                    className="light"
                    onClick={() => {
                      say("");
                      setEdit(e);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    className="plain"
                    onClick={() => {
                      if (
                        confirm(
                          "Remove this " +
                            noun +
                            "? Existing shipments keep their details.",
                        )
                      )
                        void change({ action: "remove", id: e.id });
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
            {!filtered.length && (
              <p>
                {all.length
                  ? "No matches."
                  : "Add a " + noun + " to reuse its details in shipments."}
              </p>
            )}
          </section>
          <details className="panel">
            <summary>Import CSV</summary>
            <p>
              Use the first two columns and any optional columns below. Up to
              500 rows. Duplicate names for buyers or SKUs for products cancel
              the entire import.
            </p>
            <code>{columns[kind].join(",")}</code>
            <label className="upload">
              <UploadCloud />
              Choose CSV
              <input
                type="file"
                accept=".csv"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) {
                    if (file.size > 500000)
                      return say("Use a CSV under 500 KB.");
                    await change({ action: "import", csv: await file.text() });
                  }
                }}
              />
            </label>
          </details>
        </>
      )}
    </>
  );
}
