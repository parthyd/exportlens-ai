"use client";
import { useState, useEffect, FormEvent } from "react";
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
type Report = {
  id: string;
  created: string;
  checks: Check[];
  score: number;
  band: string;
  done: number;
  total: number;
  ack: Fields;
  versions: string[];
};
type Shipment = {
  id: string;
  ref: string;
  buyer: string;
  destination: string;
  latest: Report;
};
type Doc = {
  id: string;
  filename: string;
  state: string;
  kind: number;
  fields: Fields;
  source: { note: string; pages: Fields; values: Fields };
};
type Detail = {
  docs: Doc[];
  history: Report[];
  events: { message: string; created: string }[];
};
type State = { org?: Fields; user: string; ships: Shipment[] };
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
  const rows = r.checks.map((c) => [
    c.id,
    c.title,
    c.status,
    c.evidence,
    String(c.points),
    r.ack[c.id] || "",
  ]);
  if (csv)
    return save(
      s.ref + ".csv",
      new Blob(
        [
          [
            "Rule,Check,Status,Evidence,Deduction,Acknowledgment",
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
export default function Home() {
  const [state, set] = useState<State | null>(),
    [detail, show] = useState<Detail>(),
    [id, select] = useState(""),
    [mode, change] = useState("Welcome"),
    [error, warn] = useState(""),
    [message, say] = useState(""),
    [search, filter] = useState(""),
    [preview, display] = useState<Doc>();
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
  async function refresh(sid = id) {
    const result = await api("work/state");
    set(result);
    if (sid && result) show(await api("work/detail/" + sid));
  }
  useEffect(() => {
    if (location.search.includes("token=")) go("Reset password");
    void run(() => refresh());
  }, []);
  const pending = detail?.docs.some((d) =>
    ["Queued", "Reading"].includes(d.state),
  );
  useEffect(() => {
    if (pending) {
      const t = setTimeout(() => run(() => refresh()), 900);
      return () => clearTimeout(t);
    }
  }, [detail, id, pending]);
  async function open(sid: string) {
    display(undefined);
    select(sid);
    show(undefined);
    go("Welcome");
    await refresh(sid);
  }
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
      if (form === "New shipment")
        return open((await api("work/create", input)).id);
      go("Welcome");
      await refresh();
    });
  }
  const fields: Record<string, string[]> = {
    "Create organization": ["name", "city"],
    "New shipment": ["ref", "buyer", "destination"],
    Register: ["name", "email", "password"],
    "Sign in": ["email", "password"],
    "Forgot password": ["email"],
    "Reset password": ["password"],
  };
  const ships = state?.ships || [],
    visible = ships.filter((x) =>
      [x.buyer, x.ref, x.destination]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
    );
  const r = detail?.history[0];
  const issues = (report: Report) =>
    report.checks.filter((c) => c.status !== "Pass");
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
            {form === "New shipment" && (
              <button
                type="button"
                className="plain"
                onClick={() => go("Welcome")}
              >
                Cancel
              </button>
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
              <button onClick={() => go("New shipment")}>
                <Plus />
                New shipment
              </button>
            </div>
            <div className="grid">
              {[
                ["All shipments", ships.length],
                [
                  "Incomplete",
                  ships.filter((x) => x.latest.done < x.latest.total).length,
                ],
                [
                  "With findings",
                  ships.filter((x) => x.latest.checks.some((c) => c.points))
                    .length,
                ],
              ].map(([name, n]) => (
                <article className="panel" key={name}>
                  {name}
                  <h2>{n}</h2>
                </article>
              ))}
            </div>
            <article className="panel">
              <input
                placeholder="Search reference, buyer or destination"
                aria-label="Search"
                value={search}
                onChange={(e) => filter(e.target.value)}
              />
              {visible.map((x) => (
                <button
                  className="list"
                  key={x.id}
                  onClick={() => run(() => open(x.id))}
                >
                  <b>{x.ref}</b>
                  <span>
                    {x.buyer} · {x.destination}
                  </span>
                  {x.latest.band}
                  <ArrowRight />
                </button>
              ))}
              {!visible.length && (
                <p>
                  {ships.length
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
                  {s.buyer} · India → {s.destination}
                </p>
              </div>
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
            </div>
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
              Single product · PDF, CSV, XLSX or image up to 8 MB. Confirm all
              fields before relying on comparisons. AI requires server
              configuration.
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
                      <details key={d.id + d.state}>
                        <summary>Review fields</summary>
                        <p>
                          {d.source.note ||
                            "Extraction failed. Enter fields manually."}
                        </p>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const fields = Object.fromEntries(
                              new FormData(e.currentTarget),
                            );
                            void run(async () => {
                              await api(
                                "work/confirm/" + id + "/" + d.id,
                                fields,
                              );
                              await refresh();
                            });
                          }}
                        >
                          {keys(n).map((k) => (
                            <label key={k}>
                              {k}
                              {d.source.pages?.[k]
                                ? " · p" + d.source.pages[k]
                                : ""}
                              {d.source.values?.[k] &&
                              d.source.values[k] !== d.fields[k]
                                ? " · extracted " + d.source.values[k]
                                : ""}
                              <input name={k} defaultValue={d.fields[k]} />
                            </label>
                          ))}
                          <button>
                            <CheckCircle2 />
                            Confirm fields
                          </button>
                        </form>
                      </details>
                    )}
                  </article>
                );
              })}
            </div>
            <article className="panel">
              <h3>Review findings ({issues(r).length})</h3>
              {issues(r).map((c) => (
                <section key={c.id} className="item">
                  <small>
                    {c.id} · {c.status} · −{c.points}
                  </small>
                  <h3>{c.title}</h3>
                  <p>{c.evidence}</p>
                  {c.action}
                  {r.ack[c.id] ? (
                    <p>Acknowledged · {r.ack[c.id]}</p>
                  ) : (
                    c.status !== "Incomplete" && (
                      <button
                        className="plain"
                        onClick={() => {
                          const note = prompt("Reason for acknowledgment");
                          if (note)
                            void run(async () => {
                              await api("work/ack/" + id + "/" + c.id, {
                                rid: r.id,
                                note,
                              });
                              await refresh();
                            });
                        }}
                      >
                        Acknowledge
                      </button>
                    )
                  )}
                </section>
              ))}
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
