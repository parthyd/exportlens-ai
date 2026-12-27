import { useState } from "react";
import { ArrowRight, FileText, X } from "lucide-react";
import { labels, Check } from "../../../packages/compliance-engine/index";
import {
  actions,
  category,
  closedFindings,
  Decision,
  disposition,
  isFinding,
  last,
  severity,
  sources,
  activeFinding,
} from "../../../packages/shared/findings";
import type { Report, Shipment } from "./page";

type Row = { ship: Shipment; check: Check; report: Report };
function rows(ships: Shipment[]) {
  return ships.flatMap((ship) =>
    ship.latest.checks
      .filter(isFinding)
      .map((check) => ({ ship, check, report: ship.latest })),
  );
}
function MetricsChart({
  values,
  empty,
}: {
  values: [string, number][];
  empty: string;
}) {
  const max = Math.max(...values.map((x) => x[1]), 1);
  return values.length ? (
    <div className="bars">
      {values.map(([key, value]) => (
        <div key={key}>
          <span title={key}>{key}</span>
          <div>
            <i style={{ width: (value / max) * 100 + "%" }} />
          </div>
          <b>{value}</b>
        </div>
      ))}
    </div>
  ) : (
    <p>{empty}</p>
  );
}
function counts(keys: string[], byMonth = false): [string, number][] {
  const map = new Map<string, number>();
  keys.forEach((key) => map.set(key, (map.get(key) || 0) + 1));
  return [...map]
    .sort((a, b) => (byMonth ? b[0].localeCompare(a[0]) : b[1] - a[1]))
    .slice(0, 6);
}
export function Analytics({
  ships,
  inspect,
}: {
  ships: Shipment[];
  inspect: (id: string, rule?: string) => void;
}) {
  const [chart, choose] = useState("Shipments");
  const complete = ships.filter((s) => s.latest.done === s.latest.total);
  const issues = rows(ships).filter((x) => activeFinding(x.report, x.check));
  const critical = issues.filter((x) => severity(x.check) === "Critical");
  const docs = ships
    .flatMap((ship) => ship.files.map((f) => ({ ...f, ship })))
    .sort((a, b) => b.created.localeCompare(a.created));
  const processed = docs.filter((d) =>
    ["Confirmed", "Review"].includes(d.state),
  );
  const average = (items: Shipment[]) =>
    Math.round(
      items.reduce((sum, s) => sum + s.latest.score, 0) / items.length,
    );
  const month = (s: Shipment) => s.created.slice(0, 7);
  const trend = counts(complete.map(month), true).map(
    ([key]): [string, number] => [
      key,
      average(complete.filter((x) => month(x) === key)),
    ],
  );
  const series: Record<string, [string, number][]> = {
    Shipments: counts(ships.map(month), true),
    "Review score": trend,
    Documents: counts(
      processed.map((d) => d.created.slice(0, 7)),
      true,
    ),
    Destinations: counts(ships.map((s) => s.destination)),
    Findings: counts(issues.map((x) => category(x.check))),
  };
  const attention = ships.filter(
    (s) =>
      s.stages.includes("Review") ||
      s.stages.includes("Manual") ||
      s.latest.checks.some((c) => activeFinding(s.latest, c)) ||
      (s.stages.length === 3 && s.latest.done < s.latest.total),
  );
  return (
    <>
      <div className="kpis">
        {[
          ["Shipments", ships.length],
          ["Need review", attention.length],
          ["Open critical", critical.length],
          ["Processed files", processed.length],
          ["Average score", complete.length ? average(complete) + "/100" : "—"],
          ["Full coverage", complete.length],
        ].map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <b className={label === "Open critical" && value ? "danger" : ""}>
              {value}
            </b>
          </div>
        ))}
      </div>
      {ships.length > 0 && (
        <div className="insights">
          <section className="panel">
            <div className="row">
              <h3>Activity</h3>
              <select
                aria-label="Activity chart"
                value={chart}
                onChange={(e) => choose(e.target.value)}
              >
                {Object.keys(series).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </div>
            <p>
              {
                {
                  Shipments: "Shipments by creation month",
                  Documents: "Processed versions by upload month",
                  "Review score":
                    "Average latest score by creation month · full coverage only",
                  Destinations: "Top destinations by shipment count",
                  Findings: "Open and in-review findings by category",
                }[chart]
              }
            </p>
            <MetricsChart
              values={series[chart]}
              empty="No matching activity yet."
            />
          </section>
          <section className="panel">
            <h3>{critical.length ? "Critical findings" : "Recent uploads"}</h3>
            {critical.length ? (
              critical.slice(0, 4).map(({ ship, check }) => (
                <button
                  className="queueLink"
                  key={ship.id + check.id}
                  onClick={() => inspect(ship.id, check.id)}
                >
                  <span>
                    {ship.ref} · {check.title}
                  </span>
                  <ArrowRight />
                </button>
              ))
            ) : docs.length ? (
              docs.slice(0, 3).map((d, j) => (
                <button
                  className="queueLink"
                  key={j}
                  onClick={() => inspect(d.ship.id)}
                >
                  <span>{d.filename}</span>
                  <small>{d.state}</small>
                </button>
              ))
            ) : (
              <p>Uploads will appear here as documents arrive.</p>
            )}
          </section>
        </div>
      )}
    </>
  );
}

export function Queue({
  items,
  inspect,
  global = false,
}: {
  items: Row[];
  inspect: (id: string, rule: string) => void;
  global?: boolean;
}) {
  const [filters, set] = useState<Record<string, string>>({});
  const list = items.map((row) => ({
    ...row,
    tags: {
      Severity: [severity(row.check)],
      Status: [disposition(row.report, row.check)],
      Category: [category(row.check)],
      Document: sources(row.check).map((n) => labels[n]),
      Reviewer: [last(row.report, row.check)?.reviewer || "Unassigned"],
      Shipment: [row.ship.ref],
    },
  }));
  const keys = Object.keys(list[0]?.tags || {}).filter(
    (k) => global || k !== "Shipment",
  ) as (keyof (typeof list)[number]["tags"])[];
  const visible = list.filter((row) =>
    keys.every((k) => !filters[k] || row.tags[k].some((x) => x === filters[k])),
  );
  if (!items.length)
    return (
      <p>
        No discrepancies detected in the current results. Check coverage before
        relying on the review.
      </p>
    );
  return (
    <>
      <div className="filters">
        {keys.map((k) => (
          <label key={k}>
            {k}
            <select
              value={filters[k] || ""}
              onChange={(e) => set({ ...filters, [k]: e.target.value })}
            >
              <option value="">All</option>
              {[...new Set(list.flatMap((x) => x.tags[k] as string[]))].map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </select>
          </label>
        ))}
      </div>
      <div className="issueList">
        {visible.map(({ ship, check, report }) => (
          <button
            key={ship.id + check.id}
            className="issueRow"
            onClick={() => inspect(ship.id, check.id)}
          >
            <span className={"risk risk" + severity(check)}>
              {severity(check)}
            </span>
            <span>
              <b>{check.title}</b>
              <span>
                {global ? ship.ref + " · " : ""}
                {check.id} · {category(check)} · −{check.points}
              </span>
              <span>{check.evidence}</span>
            </span>
            <span>
              {disposition(report, check)}
              <span>{last(report, check)?.reviewer || "Unassigned"}</span>
            </span>
            <ArrowRight />
          </button>
        ))}
      </div>
      {!visible.length && (
        <button className="plain" onClick={() => set({})}>
          No matches · Clear filters
        </button>
      )}
    </>
  );
}
export function Workspace({
  ships,
  inspect,
  back,
}: {
  ships: Shipment[];
  inspect: (id: string, rule: string) => void;
  back: () => void;
}) {
  const items = rows(ships);
  return (
    <>
      <button className="plain" onClick={back}>
        ← Shipments
      </button>
      <h2>Discrepancies ({items.length})</h2>
      <p>
        Latest results for active shipments, including provisional findings.
        Confirm all documents to record a decision.
      </p>
      <section className="panel">
        <Queue items={items} inspect={inspect} global />
      </section>
    </>
  );
}
export function Findings({
  ship,
  history,
  inspect,
  download,
}: {
  ship: Shipment;
  history: Report[];
  inspect: (id: string, rule: string) => void;
  download: (r: Report) => void;
}) {
  const r = history[0],
    items = rows([{ ...ship, latest: r }]),
    closed = closedFindings(history);
  const missing = r.checks.filter((c) => c.status === "Incomplete");
  return (
    <>
      <div className="row">
        <h3>Review findings ({items.length})</h3>
        <small>
          Rules {r.ruleset || "legacy"} · {new Date(r.created).toLocaleString()}
        </small>
      </div>
      <p>
        {r.checks.filter((c) => c.status === "Pass").length} passed ·{" "}
        {items.filter((x) => x.check.status === "Fail").length} failed ·{" "}
        {items.filter((x) => x.check.status === "Review").length} for review ·{" "}
        {missing.length} incomplete ·{" "}
        {
          items.filter((x) => disposition(r, x.check) === "Accepted exception")
            .length
        }{" "}
        accepted exceptions
      </p>
      <Queue items={items} inspect={inspect} />
      {missing.length > 0 && (
        <details>
          <summary>Incomplete checks ({missing.length})</summary>
          {missing.map((c) => (
            <p key={c.id}>
              {c.id} · {c.title} · {c.evidence}
            </p>
          ))}
        </details>
      )}
      {closed.length > 0 && (
        <details>
          <summary>Finding history ({closed.length})</summary>
          {closed.map((x) => (
            <section className="item" key={x.report + x.check.id}>
              <b>
                {x.status} · {x.check.title}
              </b>
              <p>
                {new Date(x.when).toLocaleString()} · {x.check.evidence}
              </p>
              {x.decision && (
                <p>
                  {x.decision.status} · {x.decision.note}
                </p>
              )}
              <button
                className="plain"
                onClick={() =>
                  download(history.find((h) => h.id === x.report)!)
                }
              >
                Previous report
              </button>
            </section>
          ))}
        </details>
      )}
    </>
  );
}
type DecisionInput = Pick<Decision, "status" | "reviewer" | "note">;
export function DecisionPanel({
  ship,
  report,
  check,
  close,
  submit,
  source,
}: {
  ship: Shipment;
  report: Report;
  check: Check;
  close: () => void;
  submit: (payload: DecisionInput) => Promise<void>;
  source: (n: number) => void;
}) {
  const [busy, set] = useState(false),
    [error, warn] = useState("");
  const history = report.decisions?.[check.id] || [],
    ready = report.checks.some((c) => c.id === "R030" && c.status === "Pass");
  return (
    <dialog
      className="decision"
      aria-label="Finding details"
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="row">
        <small>
          {ship.ref} · {check.id}
        </small>
        <button
          className="light"
          aria-label="Close finding"
          disabled={busy}
          onClick={close}
        >
          <X />
        </button>
      </div>
      <h2>{check.title}</h2>
      <span className={"risk risk" + severity(check)}>
        {severity(check)}
      </span> · {disposition(report, check)} · −{check.points} points
      <section className="support">
        {check.evidence.split(" · ").map((value, j) => (
          <div key={j}>{value}</div>
        ))}
      </section>
      <p>{check.action}</p>
      <div className="actions">
        {sources(check).map(
          (n) =>
            report.versions[n] && (
              <button
                className="light"
                key={n}
                disabled={busy}
                onClick={() => source(n)}
              >
                <FileText />
                {labels[n]}
              </button>
            ),
        )}
      </div>
      {report.ack[check.id] && (
        <p>Earlier acknowledgment · {report.ack[check.id]}</p>
      )}
      {ship.archived ? (
        <p>Archived · Read only</p>
      ) : !ready ? (
        <p>Confirm all three documents before recording decisions.</p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            set(true);
            warn("");
            try {
              await submit({
                status: fields.get("status") as Decision["status"],
                reviewer: String(fields.get("reviewer")),
                note: String(fields.get("note")),
              });
              close();
            } catch (e) {
              warn((e as Error).message);
            } finally {
              set(false);
            }
          }}
        >
          <div className="fieldGrid">
            <label>
              Status
              <select name="status" defaultValue={disposition(report, check)}>
                {actions
                  .filter(
                    (action) =>
                      action !== "False positive" || check.status === "Review",
                  )
                  .map((action) => (
                    <option key={action}>{action}</option>
                  ))}
              </select>
            </label>
            <label>
              Reviewer
              <input
                name="reviewer"
                maxLength={100}
                placeholder="Unassigned"
                defaultValue={
                  last(report, check)?.reviewer ?? ship.metadata.reviewer ?? ""
                }
              />
            </label>
          </div>
          <label>
            Internal note or justification
            <textarea name="note" required maxLength={600} rows={3} />
          </label>
          <p>
            Exceptions retain the evidence and score deduction. Only a passing
            recheck resolves a mismatch.
          </p>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy}>Save decision</button>
        </form>
      )}
      {history.length > 0 && <h3>Decision history</h3>}
      {[...history].reverse().map((entry, j) => (
        <div key={j} className="item">
          <b>
            {entry.status} · {entry.reviewer || "Unassigned"}
          </b>
          <p>{entry.note}</p>
          <span>
            {entry.author} · {new Date(entry.created).toLocaleString()}
          </span>
        </div>
      ))}
    </dialog>
  );
}
