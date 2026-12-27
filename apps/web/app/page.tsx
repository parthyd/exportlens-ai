"use client";
import { Copilot, Inbox, BellButton } from "./assist";
import type { Turn } from "../../../packages/shared/copilot";
import type { Notice, Preferences } from "../../../packages/shared/alerts";
import { Trade, SavedTrade } from "./trade";
import type { Classification } from "../../../packages/shared/trade";
import { Analytics, Workspace, DecisionPanel, Findings } from "./findings";
import {
  RecordOfChecks,
  activeFinding,
  last,
  disposition,
  isFinding,
  sourceKey,
} from "../../../packages/shared/findings";
import {
  itemCount,
  itemKeys,
  fieldKey,
} from "../../../packages/compliance-engine/items";
import { Evidence } from "./evidence";
import { Editor, DirectoryView } from "./records";
import { Entry, columns, title } from "../../../packages/shared/records";
import { useRef, useState, useEffect, FormEvent } from "react";
import {
  ScanLine,
  ArrowRight,
  Plus,
  FileText,
  ArrowLeft,
  Download,
  Ship,
  CheckCircle2,
  UploadCloud,
} from "lucide-react";
import {
  labels,
  keys,
  Check,
  Fields,
} from "../../../packages/compliance-engine/index";
export type Report = RecordOfChecks & {
  id: string;
  created: string;
  checks: Check[];
  score: number;
  band: string;
  done: number;
  total: number;
  ack: Fields;
  versions: string[];
  snapshot?: Fields;
};
export type Shipment = {
  files: { created: string; filename: string; state: string }[];
  id: string;
  ref: string;
  buyer: string;
  destination: string;
  latest: Report;
  stages: string[];
  metadata: Fields;
  archived: number;
  updated: string;
  created: string;
};
function stage(x: Shipment) {
  if (x.archived) return "Archived";
  if (!x.stages.length) return "Draft";
  if (x.stages.some((v) => ["Queued", "Reading"].includes(v)))
    return "Extracting";
  if (x.stages.includes("Manual")) return "Extraction failed";
  if (x.stages.includes("Review")) return "Extraction review";
  if (x.stages.length < 3) return "Documents pending";
  return x.latest.done !== x.latest.total ||
    x.latest.checks.some((c) => activeFinding(x.latest, c))
    ? "Review required"
    : x.latest.checks.some(isFinding)
      ? "Reviewed with decisions"
      : "Review completed";
}
type Doc = {
  id: string;
  filename: string;
  state: string;
  kind: number;
  fields: Fields;
  source: {
    uncertain?: string[];
    location?: string;
    note: string;
    pages: Record<string, number>;
    boxes?: Record<string, number[]>;
    columns?: Record<string, number>;
    values: Fields;
  };
};
function ExtractedFields({ doc, locked }: { doc: Doc; locked: boolean }) {
  const initial = itemCount(doc.fields);
  const [count, resize] = useState(initial);
  const names = keys(doc.kind);
  function input(name: string, index = 0) {
    const key = fieldKey(name, index),
      source = doc.source,
      location = source.pages?.[key];
    const uncertain = source.uncertain?.includes(key);
    return (
      <label key={key} className={uncertain ? "uncertain" : ""}>
        {name}
        {location && (
          <span>
            {" "}
            · {source.location || "page"} {location}
          </span>
        )}
        {uncertain && <strong> · Verify</strong>}
        <input readOnly={locked} name={key} defaultValue={doc.fields[key]} />
        {source.values?.[key] && source.values[key] !== doc.fields[key] && (
          <span>Original: {source.values[key]}</span>
        )}
      </label>
    );
  }
  return (
    <>
      <details open>
        <summary>Document fields</summary>
        <div className="fieldGrid">
          {names.filter((k) => !itemKeys.includes(k)).map((k) => input(k))}
        </div>
      </details>
      <h3>Line items ({count})</h3>
      {Array.from({ length: count }, (_, j) => (
        <fieldset key={j}>
          <legend>
            Line {j + 1} · {doc.fields[fieldKey("SKU", j)] || "Check SKU"}
          </legend>
          {itemKeys.filter((k) => names.includes(k)).map((k) => input(k, j))}
        </fieldset>
      ))}
      {!locked && (
        <div className="actions">
          {count < 50 && (
            <button
              type="button"
              className="plain"
              onClick={() => resize(count + 1)}
            >
              + Add line
            </button>
          )}
          {count > initial && (
            <button
              type="button"
              className="plain"
              onClick={() => resize(count - 1)}
            >
              Undo last line
            </button>
          )}
        </div>
      )}
    </>
  );
}
type Revision = {
  doc: string;
  created: string;
  state: string;
  changes: { field: string; previous: string; value: string }[];
};
type Detail = {
  messages: Turn[];
  library: Classification[];
  trade: SavedTrade[];
  revisions: Revision[];
  docs: Doc[];
  history: Report[];
  events: { message: string; created: string }[];
};
type State = {
  alerts: Notice[];
  preferences: Preferences;
  configured: boolean;
  usage: { questions: number; tokens: number };
  aiEnabled: boolean;
  org?: Fields;
  user: string;
  entries: Entry[];
  ships: Shipment[];
};
const disclaimer =
  "Internal document review only. No regulatory checks, customs clearance or legal certification.";
async function api(path: string, body?: object) {
  const file = body instanceof FormData;
  const res = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: file ? {} : { "Content-Type": "application/json" },
          body: file ? body : JSON.stringify(body),
        }
      : {},
  );
  if (res.status === 401 && path === "work/state") return null;
  const value = await res.json().catch(() => null);
  if (!res.ok)
    throw Error(
      value?.message || "Request failed. Check your session and retry.",
    );
  return value;
}
function save(name: string, data: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function exportReview(s: Shipment, r: Report, csv = false) {
  if (r.snapshot) s = { ...s, ...r.snapshot };
  const rows = r.checks.map((c) => [
    c.id,
    c.title,
    c.status,
    c.evidence,
    String(c.points),
    r.ack[c.id] || "",
    isFinding(c) ? disposition(r, c) : "",
    last(r, c)?.reviewer || "",
    last(r, c)?.note || "",
  ]);
  if (csv)
    return save(
      s.ref + ".csv",
      new Blob(
        [
          [
            "Rule,Check,Status,Evidence,Deduction,Acknowledgment,Disposition,Reviewer,Note",
            ...rows.map((row) =>
              row
                .map(
                  (v) =>
                    '"' +
                    v.replace(/^[=+@-]/, "'$&").replaceAll('"', '""') +
                    '"',
                )
                .join(","),
            ),
          ].join("\r\n"),
        ],
        { type: "text/csv" },
      ),
    );
  const { PDFDocument, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  let page = pdf.addPage(),
    y = 790;
  function line(text: string, size = 10) {
    for (const part of text.replace(/[^ -~]/g, " ").match(/.{1,84}/g) || []) {
      if (y < 50) {
        page = pdf.addPage();
        y = 790;
      }
      page.drawText(part, { x: 38, y, size, color: rgb(0.06, 0.16, 0.32) });
      y -= size + 7;
    }
  }
  line("ExportLens AI    /    Shipment review", 20);
  line(s.ref + "    " + s.buyer + "    " + s.destination);
  line(r.created + "    " + r.id);
  line(
    r.band + "    " + r.score + "/100    Coverage " + r.done + "/" + r.total,
    14,
  );
  line(disclaimer);
  r.versions.forEach((id, j) => line(labels[j] + "   " + (id || "Missing")));
  for (const c of r.checks) {
    y -= 7;
    line(c.id + "   " + c.title + "    " + c.status + "    -" + c.points, 12);
    line(c.evidence);
    if (c.status !== "Pass") line(c.action);
    for (const entry of r.decisions?.[c.id] || []) {
      line(
        entry.created +
          "  " +
          entry.status +
          "  " +
          (entry.reviewer || "Unassigned"),
      );
      line(entry.author + "  " + entry.note);
    }
    if (r.ack[c.id]) line("Acknowledged: " + r.ack[c.id]);
  }
  save(
    s.ref + ".pdf",
    new Blob([new Uint8Array(await pdf.save())], { type: "application/pdf" }),
  );
}
function Preview({ path, name }: { path: string; name: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true,
      object = "";
    const type = name.toLowerCase().endsWith(".pdf")
      ? "application/pdf"
      : name.toLowerCase().endsWith(".png")
        ? "image/png"
        : "image/jpeg";
    fetch(path)
      .then((res) => res.blob())
      .then((blob) => {
        if (active) {
          object = URL.createObjectURL(blob.slice(0, blob.size, type));
          setUrl(object);
        }
      })
      .catch(() => setUrl("error"));
    return () => {
      active = false;
      URL.revokeObjectURL(object);
    };
  }, [path, name]);
  return url === "error" ? (
    <p>Preview unavailable</p>
  ) : url ? (
    <iframe title={name} src={url} width="100%" height="510" />
  ) : (
    <p>Loading preview…</p>
  );
}
function ReviewDesk({
  initialField,
  docs,
  shipment,
  current,
  locked,
  history,
  close,
  move,
  save,
}: {
  initialField: string;
  docs: Doc[];
  shipment: string;
  current: Doc;
  locked: boolean;
  history: Revision[];
  close: () => void;
  move: (id: string) => void;
  save: (draft: boolean, fields: Fields) => Promise<void>;
}) {
  const [field, focus] = useState(""),
    [busy, setBusy] = useState(false),
    [dirty, edit] = useState(false),
    [notice, say] = useState(""),
    [error, warn] = useState("");
  useEffect(() => {
    if (!initialField) return;
    const frame = requestAnimationFrame(() =>
      document
        .querySelector<HTMLInputElement>(
          '.desk input[name="' + initialField + '"]',
        )
        ?.focus(),
    );
    return () => cancelAnimationFrame(frame);
  }, [initialField]);
  const index = docs.findIndex((d) => d.id === current.id);
  const path = "/api/work/file/" + shipment + "/" + current.id;
  const source = current.source;
  const changes = history.filter((r) => r.doc === current.id);
  function leave(to?: Doc) {
    if (busy || (dirty && !confirm("Discard unsaved edits?"))) return;
    if (to) move(to.id);
    else close();
  }
  return (
    <dialog
      className="desk"
      aria-label="Document review"
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
    >
      <div className="row deskHead">
        <div>
          <small>
            DOCUMENT {index + 1} OF {docs.length}
          </small>
          <h2>{labels[current.kind]}</h2>
        </div>
        <div className="actions">
          <button
            className="light"
            disabled={busy || index === 0}
            onClick={() => leave(docs[index - 1])}
          >
            Previous
          </button>
          <button
            className="light"
            disabled={busy || index === docs.length - 1}
            onClick={() => leave(docs[index + 1])}
          >
            Next
          </button>
          <button className="plain" disabled={busy} onClick={() => leave()}>
            Close
          </button>
        </div>
      </div>
      <div className="deskBody">
        <Evidence
          path={path}
          filename={current.filename}
          field={field}
          location={source.pages?.[field]}
          column={source.columns?.[field]}
          box={source.boxes?.[field]}
          value={source.values?.[field]}
        />
        <form
          className="corrections"
          onFocus={(e) => {
            if (e.target instanceof HTMLInputElement) focus(e.target.name);
          }}
          onChange={() => {
            edit(true);
            say("");
          }}
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || locked) return;
            const draft =
              (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                "value",
              ) !== "confirm";
            const entries = Object.fromEntries(
              new FormData(e.currentTarget),
            ) as Fields;
            setBusy(true);
            warn("");
            say("");
            try {
              await save(draft, entries);
              edit(false);
              if (draft) say("Draft saved");
              else close();
            } catch (err) {
              warn((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="fieldsScroll" inert={busy}>
            <div className="row">
              <b>Extracted data</b>
              <a href={path}>Download original</a>
            </div>
            <p>
              {current.filename} ·{" "}
              {source.note || "Enter missing fields manually."}
            </p>
            {changes.length > 0 && (
              <details>
                <summary>Saved versions ({changes.length})</summary>
                {changes.map((r, j) => (
                  <section className="item" key={j}>
                    <b>
                      {r.state === "Review" ? "Draft" : r.state} ·{" "}
                      {new Date(r.created).toLocaleString()}
                    </b>
                    {r.changes.map((c) => (
                      <p key={c.field}>
                        {c.field} · {c.previous || "—"} → {c.value || "—"}
                      </p>
                    ))}
                  </section>
                ))}
              </details>
            )}
            <ExtractedFields doc={current} locked={locked} />
          </div>
          <div className="deskFoot">
            {error && <span role="alert">{error}</span>}
            {notice && <span role="status">{notice}</span>}
            {locked ? (
              <b>Archived · Read only</b>
            ) : (
              <>
                <button disabled={busy} className="light" value="draft">
                  Save draft
                </button>
                <button disabled={busy} value="confirm">
                  <CheckCircle2 />
                  Confirm fields
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </dialog>
  );
}
export default function Home() {
  const [inbox, toggleInbox] = useState(false);
  const [state, set] = useState<State | null>(),
    [detail, show] = useState<Detail>(),
    [id, select] = useState(""),
    [mode, change] = useState("Welcome"),
    [error, warn] = useState(""),
    [message, say] = useState(""),
    [search, filter] = useState(""),
    [options, configure] = useState<Fields>({}),
    [number, jump] = useState(1),
    [selected, pick] = useState(""),
    [target, locate] = useState(""),
    [reviewId, reviewDoc] = useState(""),
    [preview, display] = useState<Doc>();
  const available = labels
    .map((_, n) => detail?.docs.find((d) => d.kind === n))
    .filter((d): d is Doc => !!d && !["Reading", "Queued"].includes(d.state));
  const current = available.find((d) => d.id === reviewId);
  const s = state?.ships.find((x) => x.id === id);
  function go(m: string) {
    change(m);
    warn("");
    say("");
  }
  async function run(fn: () => Promise<void>) {
    warn("");
    try {
      await fn();
    } catch (e) {
      warn((e as Error).message);
    }
  }
  const generation = useRef(0),
    active = useRef("");
  async function refresh(sid = id) {
    if (active.current !== sid) return;
    const ticket = ++generation.current;
    const result = await api("work/state");
    const data = sid && result ? await api("work/detail/" + sid) : undefined;
    if (ticket !== generation.current) return;
    set(result);
    show(data);
  }
  useEffect(() => {
    if (location.search.includes("token=")) go("Reset password");
    void run(() => refresh());
  }, []);
  const pending =
    (!id && state?.ships.some((x) => stage(x) === "Extracting")) ||
    detail?.docs.some((d) => ["Queued", "Reading"].includes(d.state));
  useEffect(() => {
    if (pending) {
      const t = setTimeout(() => run(() => refresh()), 900);
      return () => clearTimeout(t);
    }
  }, [detail, state, id, pending]);
  async function open(sid: string, rule = "") {
    pick(rule);
    locate("");
    reviewDoc("");
    display(undefined);
    active.current = sid;
    select(sid);
    show(undefined);
    go("Welcome");
    await refresh(sid);
  }
  async function update(path: string, body: object) {
    if (path) await api("work/" + path, body);
    await refresh();
  }
  useEffect(() => {
    if (!inbox) return;
    const interval = setInterval(() => {
      void run(() => refresh());
    }, 5000);
    return () => clearInterval(interval);
  }, [inbox, id]);
  const form = !state ? mode : !state.org ? "Create organization" : mode;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = Object.fromEntries(new FormData(e.currentTarget));
    await run(async () => {
      if (form === "Register") {
        await api("auth/sign-up/email", { ...input, callbackURL: "/" });
        go("Sign in");
        say(
          "Open the latest verification link in .data/mail.txt on this computer.",
        );
        return;
      }
      if (form === "Forgot password") {
        await api("auth/request-password-reset", {
          ...input,
          redirectTo: location.origin,
        });
        say("If registered, check .data/mail.txt for your reset link.");
        return;
      }
      if (form === "Reset password") {
        await api("auth/reset-password", {
          token: new URLSearchParams(location.search).get("token"),
          newPassword: input.password,
        });
        history.replaceState({}, "", "/");
        go("Sign in");
        return;
      }
      if (form === "Sign in") await api("auth/sign-in/email", input);
      if (form === "Create organization") await api("work/org", input);

      go("Welcome");
      await refresh();
    });
  }
  const fields: Record<string, string[]> = {
    "Create organization": ["name", "city"],

    Register: ["name", "email", "password"],
    "Sign in": ["email", "password"],
    "Forgot password": ["email"],
    "Reset password": ["password"],
  };
  const ships = (state?.ships || []).filter(
    (x) => !!x.archived === (options.scope === "Archived"),
  );
  const visible = ships.filter(
    (x) =>
      [x.buyer, x.ref, x.destination, x.metadata.product, x.metadata.sku]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (!options.destination || options.destination === x.destination) &&
      (!options.status || options.status === stage(x)) &&
      (!options.band || options.band === x.latest.band) &&
      (!options.reviewer || options.reviewer === x.metadata.reviewer) &&
      (!options.from || x.created.slice(0, 10) >= options.from) &&
      (!options.to || x.created.slice(0, 10) <= options.to),
  );
  if (options.sort === "Reference")
    visible.sort((a, b) => a.ref.localeCompare(b.ref));
  if (options.sort === "Oldest") visible.reverse();
  if (options.sort === "Recently edited")
    visible.sort((a, b) => b.updated.localeCompare(a.updated));
  const pages = Math.max(1, Math.ceil(visible.length / 10)),
    page = Math.min(number, pages);
  function exportList() {
    const rows = [
      columns.Shipment.concat("status", "review", "coverage"),
      ...visible.map((x) => {
        const values: Fields = {
          ...x.metadata,
          buyer: x.buyer,
          ref: x.ref,
          destination: x.destination,
        };
        return columns.Shipment.map((k) => values[k] || "").concat(
          stage(x),
          x.latest.band,
          x.latest.done + "/" + x.latest.total,
        );
      }),
    ];
    save(
      "shipments.csv",
      new Blob(
        [
          rows
            .map((row) =>
              row
                .map(
                  (v) =>
                    '"' +
                    v.replace(/^[=+@-]/, "'$&").replaceAll('"', '""') +
                    '"',
                )
                .join(","),
            )
            .join("\r\n"),
        ],
        { type: "text/csv" },
      ),
    );
  }
  const r = detail?.history[0];
  const chosen = r?.checks.find((c) => isFinding(c) && c.id === selected);
  const inspect = (shipment: string, rule?: string) =>
    run(() => open(shipment, rule));

  return (
    <>
      <header>
        <nav>
          <button className="logo" onClick={() => run(() => open(""))}>
            <ScanLine />
            ExportLens <em>AI</em>
          </button>
          {state ? (
            <>
              <span>{state.org?.name || state.user}</span>
              {state.org && state.alerts && (
                <BellButton
                  alerts={state.alerts}
                  show={() => toggleInbox(true)}
                />
              )}
              <button
                className="light"
                onClick={() =>
                  run(async () => {
                    await api("auth/sign-out", {});
                    location.assign("/");
                  })
                }
              >
                Sign out
              </button>
            </>
          ) : (
            <button className="light" onClick={() => go("Sign in")}>
              Sign in <ArrowRight />
            </button>
          )}
        </nav>
      </header>
      <main>
        {error && <p role="alert">{error}</p>}
        {message && <p>{message}</p>}
        {state === undefined ? (
          "Loading workspace…"
        ) : state && s && detail && r && form === "Copilot" ? (
          <Copilot
            key={id}
            id={id}
            reference={s.ref}
            configured={state.configured}
            usage={state.usage}
            decisions={Object.values(r.decisions || {}).reduce(
              (n, list) => n + list.length,
              0,
            )}
            report={r.id}
            messages={detail.messages}
            close={() => go("Welcome")}
            update={update}
            source={(c) => {
              locate(c.key);
              reviewDoc(c.id);
            }}
          />
        ) : state && s && detail && form === "Trade" ? (
          <Trade
            ship={s}
            products={state.entries.filter((x) => x.kind === "Products")}
            library={detail.library}
            records={detail.trade}
            back={() => go("Welcome")}
            save={async (op, body) => {
              await api(
                "work/" + op + (op === "library" ? "" : "/" + id),
                body,
              );
              await refresh();
            }}
          />
        ) : state && form === "Discrepancies" ? (
          <Workspace
            ships={state.ships.filter((x) => !x.archived)}
            back={() => go("Welcome")}
            inspect={inspect}
          />
        ) : state && (form === "Buyers" || form === "Products") ? (
          <DirectoryView
            key={form}
            kind={form}
            entries={state.entries}
            back={() => go("Welcome")}
            mutate={async (payload) => {
              const result = await api("work/directory/" + form, payload);
              await refresh();
              return result.count || 1;
            }}
          />
        ) : state &&
          ["New shipment", "Edit shipment", "Duplicate shipment"].includes(
            form,
          ) ? (
          <Editor
            kind="Shipment"
            heading={form}
            entries={state.entries}
            initial={
              s
                ? {
                    ...s.metadata,
                    buyer: s.buyer,
                    destination: s.destination,
                    ref: form === "Duplicate shipment" ? "" : s.ref,
                  }
                : { origin: "India" }
            }
            cancel={() => go("Welcome")}
            save={(values) =>
              run(async () => {
                const result = await api(
                  form === "Edit shipment" ? "work/edit/" + id : "work/create",
                  values,
                );
                configure({});
                filter("");
                jump(1);
                await open(result.id);
              })
            }
          />
        ) : fields[form] ? (
          <form className="panel auth" onSubmit={submit}>
            <small>EXPORTLENS AI</small>
            <h2>{form}</h2>
            {fields[form].map((k) => (
              <label key={k}>
                {k === "ref"
                  ? "Shipment reference"
                  : k === "name" && form === "Create organization"
                    ? "Exporter name"
                    : k}
                <input
                  required
                  name={k}
                  minLength={k === "password" ? 8 : 1}
                  type={["email", "password"].includes(k) ? k : "text"}
                />
              </label>
            ))}
            <button>
              {form}
              <ArrowRight />
            </button>
            {form === "Sign in" && (
              <>
                <button
                  type="button"
                  className="plain"
                  onClick={() => go("Forgot password")}
                >
                  Forgot password?
                </button>
                <button
                  type="button"
                  className="plain"
                  onClick={() => go("Register")}
                >
                  Register
                </button>
              </>
            )}
          </form>
        ) : !state ? (
          <section className="hero">
            <div>
              <small>DOCUMENT REVIEW FOR INDIAN EXPORTERS</small>
              <h1>
                Ship globally.
                <br />
                <em>Comply confidently.</em>
              </h1>
              <p>
                Compare orders, invoices and packing lists. Catch pricing,
                quantity and weight errors before your shipment leaves.
              </p>
              <button onClick={() => go("Register")}>
                Create workspace <ArrowRight />
              </button>
            </div>
            <article className="panel sample">
              <div className="row">
                <b>
                  <Ship /> EXP-2026-001
                </b>
                <small>FICTIONAL SAMPLE</small>
              </div>
              <h2>India → United Kingdom</h2>
              <p>Northstar Home Retail Ltd</p>
              {[
                "Unit price|$12.50 → $13.00",
                "Quantity|1,000 → 950 sets",
                "Gross below net|1,200 / 1,250 kg",
              ].map((v) => (
                <div className="row item" key={v}>
                  {v.split("|")[0]}
                  <strong>{v.split("|")[1]}</strong>
                </div>
              ))}
              <div className="impact">
                Commercial difference <b>USD 500</b>
              </div>
            </article>
          </section>
        ) : !s ? (
          <>
            <div className="row">
              <div>
                <small>WORKSPACE / INDIA</small>
                <h2>Shipments</h2>
              </div>
              <div className="actions">
                <button className="light" onClick={() => go("Discrepancies")}>
                  Discrepancies
                </button>
                <button className="light" onClick={() => go("Buyers")}>
                  Buyers
                </button>
                <button className="light" onClick={() => go("Products")}>
                  Products
                </button>
                <button onClick={() => go("New shipment")}>
                  <Plus />
                  New shipment
                </button>
              </div>
            </div>
            <Analytics ships={visible} inspect={inspect} />
            <article className="panel">
              <input
                placeholder="Search reference, buyer or destination"
                aria-label="Search"
                value={search}
                onChange={(e) => {
                  filter(e.target.value);
                  jump(1);
                }}
              />
              <div className="filters">
                {Object.entries({
                  scope: ["Active", "Archived"],
                  sort: ["Newest", "Oldest", "Reference", "Recently edited"],
                  destination: [
                    "",
                    ...new Set(ships.map((x) => x.destination)),
                  ],
                  status: ["", ...new Set(ships.map(stage))],
                  band: ["", ...new Set(ships.map((x) => x.latest.band))],
                  reviewer: [
                    "",
                    ...new Set(
                      ships.map((x) => x.metadata.reviewer).filter(Boolean),
                    ),
                  ],
                  from: [],
                  to: [],
                }).map(([k, choices]) => {
                  const bind = {
                    value: options[k] || choices[0] || "",
                    onChange: (
                      e: React.ChangeEvent<
                        HTMLSelectElement | HTMLInputElement
                      >,
                    ) => {
                      configure({ ...options, [k]: e.target.value });
                      jump(1);
                    },
                  };
                  return (
                    <label key={k}>
                      {k === "band"
                        ? "Review"
                        : k === "from" || k === "to"
                          ? "Created " + k
                          : k}
                      {choices.length ? (
                        <select {...bind}>
                          {choices.map((v) => (
                            <option key={v} value={v}>
                              {v || "All"}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input type="date" {...bind} />
                      )}
                    </label>
                  );
                })}
              </div>
              <div className="row">
                <span>{visible.length} results</span>
                <button
                  className="plain"
                  onClick={() => {
                    configure({});
                    filter("");
                    jump(1);
                  }}
                >
                  Clear filters
                </button>
                <button className="plain" onClick={exportList}>
                  Export CSV
                </button>
              </div>
              {visible.slice((page - 1) * 10, page * 10).map((x) => (
                <button
                  className="list"
                  key={x.id}
                  onClick={() => run(() => open(x.id))}
                >
                  <b>{x.ref}</b>
                  <span>
                    {x.buyer} · {x.destination}
                  </span>
                  <small>{stage(x)}</small>
                  {x.latest.band}
                  <ArrowRight />
                </button>
              ))}
              {pages > 1 && (
                <div className="row">
                  <button disabled={page === 1} onClick={() => jump(page - 1)}>
                    Previous
                  </button>
                  {page} / {pages}
                  <button
                    disabled={page === pages}
                    onClick={() => jump(page + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
              {!visible.length && (
                <p>
                  {ships.length || options.scope === "Archived"
                    ? "No matching shipments."
                    : "Create your first shipment to compare three documents."}
                </p>
              )}
            </article>
          </>
        ) : !r ? (
          "Loading review…"
        ) : (
          <>
            <button className="plain" onClick={() => run(() => open(""))}>
              <ArrowLeft />
              Shipments
            </button>
            <div className="row">
              <div>
                <h2>{s.ref}</h2>
                <p>
                  {s.buyer} · {s.metadata.origin || "India"} → {s.destination} ·{" "}
                  {stage(s)}
                </p>
              </div>
              <div className="actions">
                <button className="light" onClick={() => go("Copilot")}>
                  Copilot
                </button>
                <button className="light" onClick={() => go("Trade")}>
                  Trade intelligence
                </button>
                <button
                  className="light"
                  onClick={() => go("Duplicate shipment")}
                >
                  Duplicate
                </button>
                <button
                  className="light"
                  onClick={() =>
                    run(async () => {
                      await api("work/archive/" + id, {
                        archived: !s.archived,
                      });
                      configure({ scope: s.archived ? "Active" : "Archived" });
                      await refresh();
                    })
                  }
                >
                  {s.archived ? "Restore" : "Archive"}
                </button>
                {s.archived ? (
                  <strong>Archived · Read only</strong>
                ) : (
                  <>
                    <button
                      className="light"
                      onClick={() => go("Edit shipment")}
                    >
                      Edit shipment
                    </button>
                    <button
                      onClick={() =>
                        run(async () => {
                          await api("work/run/" + id, {});
                          await refresh();
                        })
                      }
                    >
                      Run review
                    </button>
                  </>
                )}
              </div>
            </div>
            <details className="panel">
              <summary>Shipment details</summary>
              <div className="inputs">
                {Object.entries(s.metadata)
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k}>
                      <b>{title(k)}</b>
                      <p>{v}</p>
                    </div>
                  ))}
                <div>
                  Created {s.created.slice(0, 10)} · Updated{" "}
                  {s.updated.slice(0, 10)}
                </div>
              </div>
            </details>
            <article className="panel row">
              <div>
                <small>
                  {r.done}/{r.total} CHECKS COMPLETE
                </small>
                <h2>
                  {r.done !== r.total ? "Provisional " : ""}
                  {r.score}/100 · {r.band}
                </h2>
              </div>
              <button onClick={() => run(() => exportReview(s, r))}>
                <Download />
                PDF report
              </button>
              <button
                className="light"
                onClick={() => run(() => exportReview(s, r, true))}
              >
                CSV
              </button>
            </article>
            <p>
              Up to 50 product lines · PDF, CSV, XLSX or image up to 8 MB.
              Confirm all fields before relying on comparisons.{" "}
              {state.aiEnabled
                ? "External AI fallback enabled for unmatched document text."
                : "Local extraction · External AI off."}
            </p>
            <div className="grid">
              {labels.map((label, n) => {
                const versions = detail!.docs.filter((x) => x.kind === n),
                  d = versions[0];
                return (
                  <article key={label} className="panel">
                    <b>
                      <FileText />
                      {label}
                    </b>
                    <p>
                      {d
                        ? d.state + " · v" + versions.length
                        : "Awaiting upload"}
                    </p>
                    {!s.archived && (
                      <label className="upload">
                        <UploadCloud />
                        {d ? "Replace" : "Upload"}
                        <input
                          aria-label={label}
                          type="file"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              const data = new FormData();
                              data.append("file", f);
                              e.target.value = "";
                              void run(async () => {
                                await api("work/upload/" + id + "/" + n, data);
                                await refresh();
                              });
                            }
                          }}
                        />
                      </label>
                    )}
                    {versions.map((v, j) => (
                      <div key={v.id}>
                        <a href={"/api/work/file/" + id + "/" + v.id}>
                          v{versions.length - j} · {v.filename}
                        </a>
                        {/\.(pdf|png|jpe?g)$/i.test(v.filename) && (
                          <button className="plain" onClick={() => display(v)}>
                            Preview v{versions.length - j}
                          </button>
                        )}
                      </div>
                    ))}
                    {d && !["Reading", "Queued"].includes(d.state) && (
                      <button
                        className="light reviewButton"
                        onClick={() => reviewDoc(d.id)}
                      >
                        Review fields <ArrowRight />
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
            <article className="panel">
              <Findings
                ship={s}
                history={detail!.history}
                inspect={(_, rule) => pick(rule)}
                download={(h) => run(() => exportReview(s, h))}
              />
              <details>
                <summary>Passed checks</summary>
                {r.checks
                  .filter((c) => c.status === "Pass")
                  .map((c) => (
                    <p key={c.id}>
                      {c.id} · {c.title} · {c.evidence}
                    </p>
                  ))}
              </details>
            </article>
            <details className="panel">
              <summary>Activity and report history</summary>
              {detail!.events.map((e, j) => (
                <p key={j}>
                  {e.created} · {e.message}
                </p>
              ))}
              {detail!.history.map((h) => (
                <button
                  className="plain"
                  key={h.id}
                  onClick={() => run(() => exportReview(s, h))}
                >
                  <Download />
                  {h.created} · {h.band} · {h.score}
                </button>
              ))}
            </details>
          </>
        )}
        {inbox && state?.org && (
          <Inbox
            alerts={state.alerts}
            preferences={state.preferences}
            configured={state.configured}
            close={() => toggleInbox(false)}
            visit={(sid) => run(() => open(sid))}
            update={update}
          />
        )}
        {chosen && r && s && (
          <DecisionPanel
            key={r.id + chosen.id}
            ship={s}
            report={r}
            check={chosen}
            close={() => pick("")}
            source={(n) => {
              pick("");
              locate(sourceKey(chosen, n));
              reviewDoc(r.versions[n] || "");
            }}
            submit={async (payload) => {
              await api("work/decision/" + id + "/" + chosen.id, {
                ...payload,
                rid: r.id,
                revision: r.decisions?.[chosen.id]?.length || 0,
              });
              await refresh();
            }}
          />
        )}
        {current && s && detail && (
          <ReviewDesk
            key={current.id}
            initialField={target}
            docs={available}
            current={current}
            shipment={id}
            locked={!!s.archived}
            history={detail.revisions}
            close={() => {
              locate("");
              reviewDoc("");
            }}
            move={(did) => {
              locate("");
              reviewDoc(did);
            }}
            save={async (draft, fields) => {
              await api(
                "work/" +
                  (draft ? "draft" : "confirm") +
                  "/" +
                  id +
                  "/" +
                  current.id,
                fields,
              );
              await refresh();
            }}
          />
        )}
        {preview && (
          <dialog
            ref={(el) => {
              if (el && !el.open) el.showModal();
            }}
            onClose={() => display(undefined)}
          >
            <div className="row">
              <b>{preview.filename}</b>
              <button onClick={() => display(undefined)}>Close</button>
            </div>
            <Preview
              name={preview.filename}
              path={"/api/work/file/" + id + "/" + preview.id}
            />
          </dialog>
        )}{" "}
        <footer>{disclaimer}</footer>
      </main>
    </>
  );
}
