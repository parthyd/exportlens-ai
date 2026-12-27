import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCheck,
  Copy,
  FileText,
  Send,
  ThumbsDown,
  ThumbsUp,
  X,
  MessageSquareText,
  Bell,
} from "lucide-react";
import { labels } from "../../../packages/compliance-engine/index";
import { Citation, Turn } from "../../../packages/shared/copilot";
import {
  categories,
  Notice,
  Preferences,
} from "../../../packages/shared/alerts";

type Update = (path: string, body: object) => Promise<void>;
export function Inbox({
  alerts,
  preferences,
  configured,
  close,
  visit,
  update,
}: {
  alerts: Notice[];
  preferences: Preferences;
  configured: boolean;
  close: () => void;
  visit: (id: string) => void;
  update: Update;
}) {
  const [settings, set] = useState(preferences),
    [unread, toggle] = useState(false),
    [message, say] = useState(""),
    [busy, wait] = useState(false);
  const items = alerts.filter((n) => !unread || !n.seen);
  async function change(path: string, body: object = {}, ship?: string) {
    wait(true);
    say("");
    try {
      await update(path, body);
      if (ship) {
        close();
        visit(ship);
      } else if (path === "preferences") say("Preferences saved.");
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <dialog
      aria-label="Notifications"
      className="decision inbox"
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={close}
    >
      <div className="row">
        <h2>Notifications</h2>
        <button
          aria-label="Close notifications"
          className="light"
          onClick={close}
        >
          <X />
        </button>
      </div>
      <details>
        <summary>Notification and privacy settings</summary>
        <p>Choose which new activity appears in this workspace.</p>
        {categories.map((c) => (
          <label key={c}>
            <input
              type="checkbox"
              checked={settings.enabled.includes(c)}
              onChange={(e) =>
                set({
                  ...settings,
                  enabled: e.target.checked
                    ? [...settings.enabled, c]
                    : settings.enabled.filter((v) => v !== c),
                })
              }
            />
            {c}
          </label>
        ))}
        <label>
          <input
            type="checkbox"
            checked={settings.email}
            onChange={(e) => set({ ...settings, email: e.target.checked })}
          />
          Local email copies
        </label>
        <p>
          Copies go to the workspace owner in{" "}
          <a target="_blank" rel="noreferrer" href="http://127.0.0.1:8025">
            Mailpit <ArrowUpRight />
          </a>{" "}
          on this computer. No external delivery.
        </p>
        {configured ? (
          <label>
            <input
              type="checkbox"
              checked={settings.extraction}
              onChange={(e) =>
                set({ ...settings, extraction: e.target.checked })
              }
            />
            Allow OpenAI to process unmatched text in future uploads.
          </label>
        ) : (
          <p>External AI is off. Configure the server to enable opt-in.</p>
        )}
        <button disabled={busy} onClick={() => change("preferences", settings)}>
          Save preferences
        </button>
      </details>
      {message && <p role="status">{message}</p>}
      <div className="row">
        <button className="plain" onClick={() => toggle(!unread)}>
          {unread ? "Show all" : "Unread only"}
        </button>
        <button
          disabled={busy || !alerts.some((a) => !a.seen)}
          className="plain"
          onClick={() => change("seen/all")}
        >
          <CheckCheck />
          Mark all read
        </button>
      </div>
      {!items.length && (
        <p>
          {unread
            ? "You’re caught up."
            : "No notifications yet. Upload a document to start."}
        </p>
      )}
      {items.map((a) => (
        <section key={a.id} className={a.seen ? "notice" : "notice fresh"}>
          <small>
            {a.seen ? "Read" : "Unread"} ·{" "}
            {new Date(a.created).toLocaleString()}
          </small>
          <h3>{a.category}</h3>
          <p>
            {a.ref} · {a.message}
          </p>
          {a.delivery !== "Off" && <span>Local email · {a.delivery}</span>}
          <div className="row">
            <button
              className="plain"
              disabled={busy}
              onClick={() => change("seen/" + a.id, {}, a.ship)}
            >
              Open shipment <ArrowUpRight />
            </button>
            {!a.seen && (
              <button
                className="plain"
                disabled={busy}
                onClick={() => change("seen/" + a.id)}
              >
                Mark read
              </button>
            )}
          </div>
        </section>
      ))}
    </dialog>
  );
}

const prompts = [
  "Why is the shipment score low?",
  "Which documents are missing?",
  "Compare the invoice with the packing list.",
  "Summarize unresolved issues.",
  "Which verified requirements apply?",
  "What information do I need for classification?",
];
export function Copilot({
  id,
  reference,
  report,
  decisions,
  messages,
  configured,
  usage,
  source,
  update,
  close,
}: {
  id: string;
  reference: string;
  report: string;
  decisions: number;
  messages: Turn[];
  configured: boolean;
  usage: { questions: number; tokens: number };
  source: (c: Citation) => void;
  update: Update;
  close: () => void;
}) {
  const [scope, choose] = useState(-1),
    [text, write] = useState(""),
    [pending, stream] = useState<Turn>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [external, allow] = useState(false),
    [copied, copy] = useState("");
  const lastRef = useRef<HTMLElement>(null);
  const history = pending
    ? [...messages.filter((m) => m.id !== pending.id), pending]
    : messages;
  const newest = history.at(-1);
  useEffect(() => {
    lastRef.current?.scrollIntoView({ block: "start" });
  }, [newest?.id]);
  async function ask(q: string) {
    if (!q.trim() || busy) return;
    wait(true);
    warn("");
    copy("");
    try {
      const res = await fetch("/api/work/ask/" + id, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, scope, external }),
      });
      if (!res.ok || !res.body)
        throw Error(
          "Could not retrieve an answer. Check your session and try again.",
        );
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "",
        turn: Turn | undefined;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          const item = JSON.parse(line);
          if (item.start) turn = { ...item.start, parts: [] };
          else if (turn && item.part)
            turn = { ...turn, parts: [...turn.parts, item.part] };
          if (turn) stream(turn);
        }
      }
      if (!turn || buffer)
        throw Error("The answer was interrupted. Reopen the conversation.");
      write("");
      allow(false);
      await update("", {});
    } catch (e) {
      warn((e as Error).message);
    } finally {
      stream(undefined);
      wait(false);
    }
  }
  async function duplicate(m: Turn) {
    const content = m.parts
      .map((p) =>
        [
          p.text,
          p.evidence,
          ...(p.refs || []).map((r) => r.filename + " " + r.location),
        ]
          .filter(Boolean)
          .join("\n"),
      )
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(
        m.question + "\n" + content + "\nReport " + m.report,
      );
      copy(m.id);
    } catch {
      warn("Clipboard unavailable. Select the answer to copy it.");
    }
  }
  return (
    <div className="copilot">
      <button className="plain" onClick={close}>
        <ArrowLeft />
        {reference}
      </button>
      <div className="row">
        <h2>Shipment copilot</h2>
        <small>READ ONLY · {reference}</small>
      </div>
      <div className="conversation">
        <aside className="panel">
          <h3>Suggested questions</h3>
          {prompts.map((p) => (
            <button
              disabled={busy}
              className="prompt"
              key={p}
              onClick={() => ask(p)}
            >
              {p}
              <ArrowUpRight />
            </button>
          ))}
          <p>
            Answers use saved review results. Regulatory coverage is
            unavailable.
          </p>
          <p>
            Workspace usage · {usage.questions} questions · {usage.tokens} AI
            routing tokens
          </p>
        </aside>
        <div className="panel thread">
          <div className="turns" aria-live="polite">
            {!history.length && (
              <div className="intro">
                <MessageSquareText />
                <h3>Ask about this shipment</h3>
                <p>
                  Check a score, compare quantities or find missing information.
                  Each answer references the review available at the time.
                </p>
              </div>
            )}
            {history.map((m) => (
              <article ref={m === newest ? lastRef : null} key={m.id}>
                <div className="question">{m.question}</div>
                <small>
                  {m.mode} · {m.scope < 0 ? "Shipment" : labels[m.scope]} ·{" "}
                  {new Date(m.created).toLocaleString()}
                </small>
                {(m.report !== report || (m.decisions || 0) !== decisions) && (
                  <p className="past">
                    Earlier analysis · Ask again for current results.
                  </p>
                )}
                {m.parts.map((p, j) => (
                  <section
                    className={p.rule || p.evidence ? "proof" : ""}
                    key={j}
                  >
                    {p.rule && <small>{p.rule}</small>}
                    <p>{p.text}</p>
                    {p.evidence && <blockquote>{p.evidence}</blockquote>}
                    {p.refs?.map((c) =>
                      m.report === report ? (
                        <button
                          key={c.id}
                          disabled={busy}
                          className="plain citation"
                          onClick={() => source(c)}
                        >
                          <FileText />
                          {c.filename} {c.location}
                        </button>
                      ) : (
                        <a
                          key={c.id}
                          href={"/api/work/file/" + id + "/" + c.id}
                        >
                          {c.filename} {c.location}
                        </a>
                      ),
                    )}
                  </section>
                ))}
                <div className="actions">
                  <button
                    className="plain"
                    disabled={busy}
                    onClick={() => duplicate(m)}
                  >
                    <Copy />
                    {copied === m.id ? "Copied" : "Copy"}
                  </button>
                  {[1, -1].map((value) => (
                    <button
                      key={value}
                      className="plain"
                      aria-label={value === 1 ? "Helpful" : "Not helpful"}
                      aria-pressed={m.rating === value}
                      disabled={busy}
                      onClick={() =>
                        update("rate/" + id + "/" + m.id, {
                          rating: m.rating === value ? 0 : value,
                        }).catch((e) => warn(e.message))
                      }
                    >
                      {value === 1 ? <ThumbsUp /> : <ThumbsDown />}
                    </button>
                  ))}
                  {m === newest && (
                    <button
                      className="plain"
                      disabled={busy}
                      onClick={() => ask(m.followup)}
                    >
                      {m.followup}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(text);
            }}
          >
            {error && <p role="alert">{error}</p>}
            <label>
              Scope
              <select
                disabled={busy}
                value={scope}
                onChange={(e) => choose(Number(e.target.value))}
              >
                <option value="-1">Shipment</option>
                {labels.map((label, j) => (
                  <option key={label} value={j}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {configured && (
              <label className="external">
                <input
                  type="checkbox"
                  checked={external}
                  disabled={busy}
                  onChange={(e) => allow(e.target.checked)}
                />
                Send the next question only to OpenAI for topic selection
              </label>
            )}
            <div className="compose">
              <input
                aria-label="Ask a question"
                maxLength={600}
                disabled={busy}
                placeholder="Ask about a finding or document…"
                value={text}
                onChange={(e) => write(e.target.value)}
              />
              <button disabled={!text.trim() || busy}>
                <Send />
                {busy ? "Reading…" : "Ask"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
export function BellButton({
  alerts,
  show,
}: {
  alerts: Notice[];
  show: () => void;
}) {
  const count = alerts.filter((a) => !a.seen).length;
  return (
    <button
      className="light bell"
      aria-label={"Notifications, " + count + " unread"}
      onClick={show}
    >
      <Bell />
      {count > 0 && <b>{count}</b>}
    </button>
  );
}
