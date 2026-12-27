import { inbox } from "./inbox";
import { categories } from "../../packages/shared/alerts";
import { answer, intent, topics, Context } from "../../packages/shared/copilot";
import { Readable } from "node:stream";
import { isDeepStrictEqual } from "node:util";
import {
  canConfirm,
  attributes,
  candidates,
  Classification,
  dutyForm,
  estimate,
  importSchema,
} from "../../packages/shared/trade";
import {
  actions,
  carry,
  isFinding,
  RecordOfChecks,
} from "../../packages/shared/findings";
import { validate, importRows } from "./records";
import Fastify from "fastify";
import multipart from "@fastify/multipart";
import { DatabaseSync } from "node:sqlite";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { fromNodeHeaders } from "better-auth/node";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import fs from "node:fs";
import { z } from "zod";
import {
  itemCount,
  itemKeys,
  fieldKey,
} from "../../packages/compliance-engine/items";
import { keys, review } from "../../packages/compliance-engine/index";
process.umask(0o077);
fs.mkdirSync(".data", { recursive: true });
if (!fs.existsSync(".data/key"))
  fs.writeFileSync(".data/key", randomBytes(40).toString("hex"));
const db = new DatabaseSync(".data/lens.db");
const mail = async ({
  url,
  user,
}: {
  url: string;
  user: { email: string };
}) => {
  fs.appendFileSync(".data/mail.txt", user.email + " " + url + "\n");
  console.log("Local mail delivered to .data/mail.txt");
};
const origin = "http://127.0.0.1:3000";
const auth = betterAuth({
  database: db,
  secret: fs.readFileSync(".data/key", "utf8"),
  baseURL: origin,
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    sendResetPassword: mail,
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: mail,
    autoSignInAfterVerification: true,
  },
});
await (await getMigrations(auth.options)).runMigrations();
db.exec(`CREATE TABLE IF NOT EXISTS org(owner TEXT PRIMARY KEY,name TEXT,city TEXT);
CREATE TABLE IF NOT EXISTS ship(id TEXT PRIMARY KEY,owner TEXT,ref TEXT,buyer TEXT,destination TEXT,created TEXT,unique(owner,ref));
CREATE TABLE IF NOT EXISTS doc(id TEXT PRIMARY KEY,ship TEXT,kind INTEGER,filename TEXT,hash TEXT,state TEXT,fields TEXT,source TEXT,created TEXT,unique(ship,hash));
CREATE TABLE IF NOT EXISTS report(id TEXT PRIMARY KEY,ship TEXT,result TEXT,created TEXT);
CREATE TABLE IF NOT EXISTS event(ship TEXT,message TEXT,created TEXT);
UPDATE doc SET state='Queued' WHERE state='Reading'`);
db.exec(
  "CREATE TABLE IF NOT EXISTS directory(id TEXT PRIMARY KEY,owner TEXT,kind TEXT,identity TEXT,fields TEXT,UNIQUE(owner,kind,identity))",
);
function atomic<T>(fn: () => T) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const value = fn();
    db.exec("COMMIT");
    return value;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
if (
  !db
    .prepare("PRAGMA table_info(ship)")
    .all()
    .some((c) => c.name === "metadata")
)
  atomic(() => {
    db.exec(`ALTER TABLE ship ADD COLUMN metadata TEXT NOT NULL DEFAULT '{}';
 ALTER TABLE ship ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
 ALTER TABLE ship ADD COLUMN updated TEXT;
 UPDATE ship SET updated=created;
 UPDATE report SET result=json_set(result,'$.snapshot',json((SELECT json_object('ref',ref,'buyer',buyer,'destination',destination) FROM ship WHERE id=report.ship)))`);
  });
db.exec(
  "CREATE INDEX IF NOT EXISTS doc_kind ON doc(ship,kind); CREATE INDEX IF NOT EXISTS report_ship ON report(ship)",
);
db.exec(
  "CREATE TABLE IF NOT EXISTS revision(doc TEXT, changes TEXT, state TEXT, created TEXT)",
);
db.exec(`CREATE TABLE IF NOT EXISTS tradeRecord(id TEXT PRIMARY KEY,ship TEXT,kind TEXT,payload TEXT,created TEXT);
CREATE INDEX IF NOT EXISTS trade_ship ON tradeRecord(ship);
CREATE TABLE IF NOT EXISTS tradeLibrary(owner TEXT PRIMARY KEY,records TEXT);`);
function library(owner: string): Classification[] {
  return JSON.parse(
    String(
      db.prepare("SELECT records FROM tradeLibrary WHERE owner=?").get(owner)
        ?.records || "[]",
    ),
  );
}
const api = Fastify();
api.get("/api/pdf-worker.mjs", async (_, res) =>
  res
    .type("text/javascript")
    .send(
      fs.createReadStream("node_modules/pdfjs-dist/build/pdf.worker.min.mjs"),
    ),
);
await api.register(multipart, {
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
});
api.setErrorHandler((err: Error, req, res) => {
  console.error("Request rejected", err.name);
  res
    .code(400)
    .send({ message: "Check input, file size and duplicate references." });
});
api.all("/api/auth/*", async (req, res) => {
  const response = await auth.handler(
    new Request(origin + req.url, {
      method: req.method,
      headers: fromNodeHeaders(req.headers),
      body: req.body ? JSON.stringify(req.body) : undefined,
    }),
  );
  res.status(response.status);
  response.headers.forEach((v, k) => {
    if (k !== "set-cookie") res.header(k, v);
  });
  for (const cookie of response.headers.getSetCookie())
    res.header("set-cookie", cookie);
  return res.send(await response.text());
});
const now = () => new Date().toISOString();
const event = (id: string, msg: string) =>
  db.prepare("INSERT INTO event VALUES(?,?,?)").run(id, msg, now());
const docs = (id: string) =>
  db
    .prepare("SELECT * FROM doc WHERE ship=? ORDER BY rowid DESC")
    .all(id)
    .map((d) => ({
      ...d,
      state: String(d.state),
      filename: String(d.filename),
      id: String(d.id),
      kind: Number(d.kind),
      fields: JSON.parse(String(d.fields)),
      source: JSON.parse(String(d.source)),
    }));
const { notify, preferences } = inbox(db);
const configured = Boolean(
  process.env.ENABLE_EXTERNAL_AI === "true" &&
  process.env.AI_PROVIDER === "openai" &&
  process.env.OPENAI_API_KEY &&
  process.env.OPENAI_MODEL,
);
function messages(owner: string, ship: string) {
  return db
    .prepare(
      "SELECT * FROM (SELECT rowid AS seq,* FROM question WHERE ship=? AND owner=? ORDER BY rowid DESC LIMIT 50) ORDER BY seq",
    )
    .all(ship, owner)
    .map(({ answer, ...row }) => ({ ...row, ...JSON.parse(String(answer)) }));
}
function analyze(id: string) {
  const all = docs(id),
    current = [0, 1, 2].map((k) => all.find((d) => d.kind === k));
  const duplicate = !!db
    .prepare(
      `SELECT 1 FROM doc d JOIN ship s ON s.id=d.ship WHERE s.owner=(SELECT owner FROM ship WHERE id=?) AND d.ship!=? AND kind=1 AND d.rowid=(SELECT max(rowid) FROM doc WHERE ship=d.ship AND kind=1) AND json_extract(fields,'$.Invoice')=?`,
    )
    .get(id, id, current[1]?.fields.Invoice || null);
  const prior = db
    .prepare(
      "SELECT result FROM report WHERE ship=? ORDER BY rowid DESC LIMIT 1",
    )
    .get(id);
  const result = {
    ruleset: "1.1",
    inputKey: createHash("sha256")
      .update(
        JSON.stringify(
          current.map(
            (d) =>
              d && [
                d.state,
                Object.entries(d.fields)
                  .filter(([, v]) => v)
                  .sort(),
              ],
          ),
        ),
      )
      .digest("hex"),
    ...review(
      current.map((d) => d?.fields),
      current.every((d) => d?.state === "Confirmed"),
      duplicate,
    ),
    snapshot: db
      .prepare("SELECT ref,buyer,destination FROM ship WHERE id=?")
      .get(id),
    versions: current.map((d) => d?.id),
    ack: {},
  };
  db.prepare("INSERT INTO report VALUES(?,?,?,?)").run(
    randomUUID(),
    id,
    JSON.stringify({
      ...result,
      decisions: carry(
        prior ? JSON.parse(String(prior.result)) : undefined,
        result,
      ),
    }),
    now(),
  );
  const confirmed = current.every((d) => d?.state === "Confirmed");
  if (confirmed) {
    const before: Context | undefined = prior
      ? JSON.parse(String(prior.result))
      : undefined;
    const critical = result.checks.filter((c) => c.points === 30);
    if (
      critical.some(
        (c) =>
          !before?.checks.some(
            (p) =>
              p.id === c.id && p.evidence === c.evidence && p.points === 30,
          ),
      ) ||
      (critical.length &&
        !before?.checks.some((c) => c.id === "R030" && c.status === "Pass"))
    ) {
      notify(
        id,
        "Critical finding",
        critical.map((c) => c.title).join(", ") +
          ". Review the source documents.",
      );
    }
    notify(
      id,
      "Analysis completed",
      result.score +
        "/100 · " +
        result.band +
        " · " +
        result.done +
        "/" +
        result.total +
        " checks completed.",
    );
  }
}
let busy = false;
setInterval(async () => {
  if (busy) return;
  const d = db
    .prepare("SELECT * FROM doc WHERE state='Queued' ORDER BY rowid LIMIT 1")
    .get();
  if (!d) return;
  busy = true;
  db.prepare("UPDATE doc SET state='Reading' WHERE id=?").run(d.id);
  try {
    const form = new FormData();
    form.append(
      "file",
      new Blob([new Uint8Array(fs.readFileSync(".data/" + d.id))]),
      String(d.filename),
    );
    const owner = db
      .prepare("SELECT owner FROM ship WHERE id=?")
      .get(d.ship)?.owner;
    const external =
      configured && owner && preferences(String(owner)).extraction;
    const response = await fetch(
      "http://127.0.0.1:8010/extract" + (external ? "?external=true" : ""),
      {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(60000),
      },
    );
    if (!response.ok) throw Error();
    const source = z
      .object({
        values: z.record(
          z.string().regex(/^[A-Za-z]+[0-9]{0,2}$/),
          z.string().max(180),
        ),
        pages: z.record(z.string(), z.number().int().positive()),
        boxes: z.record(
          z.string(),
          z.array(z.number().min(0).max(1)).length(4),
        ),
        columns: z.record(z.string(), z.number().int().min(1).max(32)),
        uncertain: z.array(z.string()),
        location: z.enum(["row", "page"]),
        note: z.string(),
        tokens: z.number().nonnegative(),
      })
      .parse(await response.json());
    db.prepare(
      "UPDATE doc SET state='Review', fields=?, source=? WHERE id=?",
    ).run(JSON.stringify(source.values), JSON.stringify(source), d.id);
  } catch {
    db.prepare("UPDATE doc SET state='Manual' WHERE id=?").run(d.id);
  } finally {
    busy = false;
    analyze(String(d.ship));
    const latest = db
      .prepare(
        "SELECT id,state FROM doc WHERE ship=? AND kind=? ORDER BY rowid DESC LIMIT 1",
      )
      .get(d.ship, d.kind);
    if (latest?.id === d.id) {
      const failed = latest.state === "Manual";
      notify(
        String(d.ship),
        failed ? "Processing failed" : "Document ready",
        String(d.filename) +
          (failed
            ? " · Enter missing fields manually or replace the file."
            : " · Review and confirm the extracted fields."),
      );
    }
  }
}, 450);
const str = z.string().trim().min(1).max(180);
api.all("/api/work/*", async (req, res) => {
  if (req.method !== "GET" && req.headers.origin !== origin)
    return res.code(403).send();
  res.header("cache-control", "no-store");
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  if (!session?.user.emailVerified) return res.code(401).send();
  const owner = session.user.id;
  const [op, id, arg] = (req.params as { "*": string })["*"].split("/");
  const org = db.prepare("SELECT * FROM org WHERE owner=?").get(owner);
  const post = req.method === "POST";
  if (op === "state")
    return {
      org,
      user: session.user.email,
      aiEnabled: configured && preferences(owner).extraction,
      configured,
      preferences: preferences(owner),
      alerts: db
        .prepare(
          "SELECT n.id,n.ship,s.ref,n.category,n.message,n.created,n.seen,n.delivery FROM notice n JOIN ship s ON n.ship=s.id AND s.owner=n.owner WHERE n.owner=? ORDER BY n.rowid DESC",
        )
        .all(owner),
      usage: db
        .prepare(
          "SELECT count(*) AS questions,coalesce(sum(tokens),0) AS tokens FROM question WHERE owner=?",
        )
        .get(owner),
      entries: db
        .prepare(
          "SELECT id,kind,fields FROM directory WHERE owner=? ORDER BY identity",
        )
        .all(owner)
        .map((x) => ({
          id: x.id,
          kind: x.kind,
          values: JSON.parse(String(x.fields)),
        })),
      ships: db
        .prepare(
          "SELECT *, (SELECT json_group_array(json_object('created',created,'filename',filename,'state',state)) FROM doc WHERE ship=ship.id) AS files, (SELECT json_group_array(state) FROM doc WHERE rowid IN (SELECT MAX(rowid) FROM doc WHERE ship=ship.id GROUP BY kind)) AS stages, (SELECT result FROM report WHERE ship=ship.id ORDER BY rowid DESC LIMIT 1) AS latest FROM ship WHERE owner=? ORDER BY rowid DESC",
        )
        .all(owner)
        .map((s) => ({
          ...s,
          metadata: JSON.parse(String(s.metadata)),
          files: JSON.parse(String(s.files)),
          stages: JSON.parse(String(s.stages)),
          latest: s.latest && JSON.parse(String(s.latest)),
        })),
    };
  if (post && op === "org") {
    const { name, city } = z.object({ name: str, city: str }).parse(req.body);
    db.prepare("INSERT INTO org VALUES(?,?,?)").run(owner, name, city);
    return {};
  }
  if (!org) return res.code(403).send();
  const missing = () => res.code(404).send();
  if (post && op === "seen") {
    if (id === "all")
      db.prepare("UPDATE notice SET seen=1 WHERE owner=?").run(owner);
    else if (
      !db
        .prepare("UPDATE notice SET seen=1 WHERE id=? AND owner=?")
        .run(id, owner).changes
    )
      return missing();
    return {};
  }
  if (post && op === "preferences") {
    const settings = z
      .object({
        enabled: z.array(z.enum(categories)).max(categories.length),
        email: z.boolean(),
        extraction: z.boolean(),
      })
      .parse(req.body);
    if (settings.extraction && !configured)
      return res.code(400).send({ message: "AI provider unavailable." });
    db.prepare(
      "INSERT INTO preferences VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET settings=excluded.settings",
    ).run(owner, JSON.stringify(settings));
    return {};
  }
  if (post && op === "library") {
    const parsed = z
      .object({ authorized: z.literal(true), records: importSchema })
      .safeParse(req.body);
    if (!parsed.success)
      return res.code(400).send({
        message:
          "Invalid dataset. Check dates, jurisdictions, HTTPS sources, codes and keywords.",
      });
    db.prepare(
      "INSERT INTO tradeLibrary VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET records=excluded.records",
    ).run(owner, JSON.stringify(parsed.data.records));
    return { count: parsed.data.records.length };
  }
  if (post && op === "directory") {
    const kind = z.enum(["Buyers", "Products"]).parse(id);
    const body = z
      .object({
        action: z.enum(["save", "remove", "import"]),
        id: z.uuid().optional(),
        values: z.unknown().optional(),
        csv: z.string().max(500000).optional(),
      })
      .parse(req.body);
    if (
      body.id &&
      !db
        .prepare("SELECT 1 FROM directory WHERE owner=? AND kind=? AND id=?")
        .get(owner, kind, body.id)
    )
      return missing();
    if (body.action === "remove") {
      if (!body.id) return missing();
      db.prepare("DELETE FROM directory WHERE owner=? AND id=?").run(
        owner,
        body.id,
      );
      return {};
    }
    try {
      const rows =
        body.action === "import"
          ? importRows(kind, body.csv || "")
          : [validate(kind, body.values)];
      atomic(() => {
        for (const fields of rows) {
          const identity = (
            kind === "Buyers" ? fields.buyer : fields.sku
          ).toLowerCase();
          if (body.action === "save" && body.id)
            db.prepare(
              "UPDATE directory SET identity=?,fields=? WHERE owner=? AND id=?",
            ).run(identity, JSON.stringify(fields), owner, body.id);
          else
            db.prepare("INSERT INTO directory VALUES(?,?,?,?,?)").run(
              randomUUID(),
              owner,
              kind,
              identity,
              JSON.stringify(fields),
            );
        }
      });
      return { count: rows.length };
    } catch {
      return res.code(400).send({
        message:
          "Check columns, dates, contact details and duplicate buyer names or SKUs. No records saved.",
      });
    }
  }
  if (post && op === "create") {
    const { ref, buyer, destination, ...metadata } = validate(
      "Shipment",
      req.body,
    );
    const sid = randomUUID(),
      date = now();
    return atomic(() => {
      db.prepare(
        "INSERT INTO ship(id,owner,ref,buyer,destination,created,metadata,updated) VALUES(?,?,?,?,?,?,?,?)",
      ).run(
        sid,
        owner,
        ref,
        buyer,
        destination,
        date,
        JSON.stringify(metadata),
        date,
      );
      event(sid, "Shipment created");
      analyze(sid);
      return { id: sid };
    });
  }
  if (!id) return missing();
  const shipment = db
    .prepare("SELECT * FROM ship WHERE id=? AND owner=?")
    .get(id, owner);
  if (!shipment) return missing();
  if (post && op === "rate") {
    const { rating } = z
      .object({ rating: z.union([z.literal(-1), z.literal(1), z.literal(0)]) })
      .parse(req.body);
    if (
      !db
        .prepare(
          "UPDATE question SET rating=? WHERE id=? AND ship=? AND owner=?",
        )
        .run(rating, arg, id, owner).changes
    )
      return missing();
    return {};
  }
  if (post && op === "ask") {
    const input = z
      .object({
        question: z.string().trim().min(1).max(600),
        scope: z.number().int().min(-1).max(2),
        external: z.boolean().default(false),
      })
      .parse(req.body);
    let mode = "Local",
      tokens = 0;
    const previous = db
      .prepare(
        "SELECT json_extract(answer,'$.topic') AS topic FROM question WHERE owner=? AND ship=? ORDER BY rowid DESC LIMIT 1",
      )
      .get(owner, id);
    let topic = intent(
      input.question,
      z.enum(topics).optional().parse(previous?.topic),
    );
    if (input.external) {
      if (!configured)
        return res.code(400).send({ message: "AI provider unavailable." });
      try {
        const response = await fetch("http://127.0.0.1:8010/topic", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: input.question }),
          signal: AbortSignal.timeout(18000),
        });
        if (!response.ok) throw Error();
        const result = z
          .object({
            topic: z.enum(topics),
            tokens: z.number().int().nonnegative(),
          })
          .parse(await response.json());
        if (topic === "other") topic = result.topic;
        mode = "AI-assisted routing";
        tokens = result.tokens;
      } catch {
        mode = "Local · AI unavailable";
      }
    }
    const latest = db
      .prepare("SELECT * FROM report WHERE ship=? ORDER BY rowid DESC LIMIT 1")
      .get(id);
    if (!latest) return missing();
    const context: Context = JSON.parse(String(latest.result));
    const reply = {
      ...answer(input.question, topic, input.scope, context, docs(id)),
      decisions: Object.values(context.decisions || {}).reduce(
        (n, list) => n + list.length,
        0,
      ),
    };
    const key = randomUUID(),
      created = now();
    db.prepare(
      "INSERT INTO question(id,ship,owner,report,question,scope,answer,created,mode,tokens) VALUES(?,?,?,?,?,?,?,?,?,?)",
    ).run(
      key,
      id,
      owner,
      latest.id,
      input.question,
      input.scope,
      JSON.stringify(reply),
      created,
      mode,
      tokens,
    );
    const { parts, ...meta } = reply;
    async function* stream() {
      yield (
        JSON.stringify({
          start: {
            ...meta,
            id: key,
            created,
            report: latest!.id,
            scope: input.scope,
            mode,
            question: input.question,
            rating: 0,
          },
        }) + "\n"
      );
      for (const part of parts) yield JSON.stringify({ part }) + "\n";
    }
    return res.type("application/x-ndjson").send(Readable.from(stream()));
  }
  if (post && op === "archive") {
    if (
      db
        .prepare(
          "SELECT 1 FROM doc WHERE ship=? AND state IN ('Queued','Reading')",
        )
        .get(id)
    )
      return res.code(409).send({
        message: "Wait for document processing to finish before archiving.",
      });
    const { archived } = z.object({ archived: z.boolean() }).parse(req.body);
    return atomic(() => {
      db.prepare("UPDATE ship SET archived=?,updated=? WHERE id=?").run(
        Number(archived),
        now(),
        id,
      );
      event(id, archived ? "Shipment archived" : "Shipment restored");
      return {};
    });
  }
  if (post && shipment.archived)
    return res
      .code(409)
      .send({ message: "Restore this shipment to make changes." });
  if (post && op === "edit") {
    const { ref, buyer, destination, ...metadata } = validate(
      "Shipment",
      req.body,
    );
    return atomic(() => {
      db.prepare(
        "UPDATE ship SET ref=?,buyer=?,destination=?,metadata=?,updated=? WHERE id=?",
      ).run(ref, buyer, destination, JSON.stringify(metadata), now(), id);
      event(id, "Shipment edited · " + ref);
      analyze(id);
      return { id };
    });
  }
  if (post && (op === "estimate" || op === "classify")) {
    const metadata = JSON.parse(String(shipment.metadata));
    const created = now(),
      origin = metadata.origin || "India",
      destination = String(shipment.destination);
    const record = (payload: object, message: string) => {
      db.prepare("INSERT INTO tradeRecord VALUES(?,?,?,?,?)").run(
        randomUUID(),
        id,
        op,
        JSON.stringify({ ...payload, author: session.user.email }),
        created,
      );
      event(id, message);
      return {};
    };
    if (op === "estimate") {
      const parsed = dutyForm.safeParse(req.body);
      if (!parsed.success)
        return res.code(400).send({
          message:
            "Confirm the customs value and check the rate, dates and amounts.",
        });
      const data = estimate(parsed.data);
      if (
        data.fields.origin !== origin ||
        data.fields.destination !== destination
      )
        return res
          .code(409)
          .send({ message: "Shipment route changed. Reopen the shipment." });
      return atomic(() =>
        record(
          data,
          "Manual duty estimate · " + data.fields.currency + " " + data.duty,
        ),
      );
    }
    const {
      entryId,
      profile,
      candidate,
      confirmed,
      expectedProduct,
      record: submitted,
    } = z
      .object({
        entryId: z.uuid(),
        expectedProduct: z.record(z.string(), z.string()),
        profile: attributes,
        candidate: z.number().int().min(0).max(2),
        confirmed: z.literal(true),
        record: z.unknown(),
      })
      .parse(req.body);
    const entry = db
      .prepare(
        "SELECT fields FROM directory WHERE owner=? AND kind='Products' AND id=?",
      )
      .get(owner, entryId);
    if (!entry) return missing();
    const fields = JSON.parse(String(entry.fields));
    const asOf = metadata.shipmentDate || created.slice(0, 10);
    const match = candidates(profile, asOf, library(owner))[candidate];
    if (
      !confirmed ||
      !isDeepStrictEqual(fields, expectedProduct) ||
      profile.product !== fields.product ||
      profile.destination !== destination ||
      profile.origin !== origin ||
      !match ||
      !canConfirm(profile, match) ||
      !isDeepStrictEqual(match.record, submitted)
    )
      return res.code(409).send({
        message:
          "Product, route or reference data changed. Refresh and review again.",
      });
    return atomic(() => {
      const { code, jurisdiction, description } = match.record;
      const updated = {
        ...fields,
        candidates: code + " · " + description,
        classification: code,
        jurisdiction,
        reviewDate: created.slice(0, 10),
      };
      db.prepare("UPDATE directory SET fields=? WHERE id=? AND owner=?").run(
        JSON.stringify(updated),
        entryId,
        owner,
      );
      return record(
        {
          ...match,
          profile,
          asOf,
          entryId,
          sku: fields.sku,
          status: "Human confirmed",
        },
        "Classification saved · " + fields.sku + " · " + code,
      );
    });
  }
  if (op === "detail")
    return {
      docs: docs(id),
      messages: messages(owner, id),
      library: library(owner),
      trade: db
        .prepare("SELECT * FROM tradeRecord WHERE ship=? ORDER BY rowid DESC")
        .all(id)
        .map((r) => ({ ...r, payload: JSON.parse(String(r.payload)) })),
      revisions: db
        .prepare(
          "SELECT revision.* FROM revision JOIN doc ON doc.id=revision.doc WHERE doc.ship=? ORDER BY revision.rowid DESC",
        )
        .all(id)
        .map((r) => ({ ...r, changes: JSON.parse(String(r.changes)) })),
      history: db
        .prepare("SELECT * FROM report WHERE ship=? ORDER BY rowid DESC")
        .all(id)
        .map((r) => ({
          ...r,
          ...JSON.parse(String(r.result)),
          result: undefined,
        })),
      events: db
        .prepare("SELECT * FROM event WHERE ship=? ORDER BY rowid DESC")
        .all(id),
    };
  if (post && op === "upload" && /^[012]$/.test(arg)) {
    const f = await req.file();
    if (!f || !/[.](pdf|csv|xlsx|png|jpe?g)$/i.test(f.filename))
      return res.code(400).send();
    const bytes = await f.toBuffer(),
      hash = createHash("sha256").update(bytes).digest("hex"),
      did = randomUUID();
    if (
      !bytes.length ||
      db.prepare("SELECT 1 FROM doc WHERE ship=? AND hash=?").get(id, hash)
    )
      return res.code(409).send({ message: "Empty or duplicate document." });
    if (db.prepare("SELECT archived FROM ship WHERE id=?").get(id)?.archived)
      return res.code(409).send();
    fs.writeFileSync(".data/" + did, bytes);
    db.prepare("INSERT INTO doc VALUES(?,?,?,?,?,'Queued','{}','{}',?)").run(
      did,
      id,
      Number(arg),
      f.filename,
      hash,
      now(),
    );
    event(id, "Uploaded " + f.filename);
    analyze(id);
    return {};
  }
  if (post && op === "run") {
    analyze(id);
    event(id, "Review rerun");
    return {};
  }
  if (post && op === "decision") {
    const parsed = z
      .object({
        status: z.enum(actions),
        reviewer: z.string().trim().max(100),
        note: z.string().trim().min(1).max(600),
        rid: z.uuid(),
        revision: z.number().int().min(0),
      })
      .safeParse(req.body);
    if (!parsed.success)
      return res
        .code(400)
        .send({ message: "Choose a valid review status and provide a note." });
    const { status, reviewer, note, rid, revision } = parsed.data;
    return atomic(() => {
      const row = db
        .prepare(
          "SELECT id,result FROM report WHERE ship=? ORDER BY rowid DESC LIMIT 1",
        )
        .get(id);
      if (!row || row.id !== rid)
        return res.code(409).send({
          message: "A newer report is available. Reopen the shipment.",
        });
      const report: RecordOfChecks = JSON.parse(String(row.result));
      const check = report.checks.find((c) => c.id === arg && isFinding(c));
      if (!check) return missing();
      if (status === "False positive" && check.status !== "Review")
        return res.code(400).send({
          message:
            "A measured mismatch requires a recheck or documented exception.",
        });
      if (!report.checks.some((c) => c.id === "R030" && c.status === "Pass"))
        return res.code(409).send({
          message: "Confirm all documents before recording a decision.",
        });
      const history = ((report.decisions ??= {})[arg] ??= []);
      if (history.length !== revision)
        return res.code(409).send({
          message: "Another decision was saved. Reopen the shipment.",
        });
      if (reviewer && reviewer !== history.at(-1)?.reviewer)
        notify(
          id,
          "Reviewer assigned",
          arg + " · " + reviewer + " assigned to " + check.title,
        );
      history.push({
        status,
        reviewer,
        note,
        author: session.user.email,
        created: now(),
      });
      db.prepare("UPDATE report SET result=? WHERE id=? AND ship=?").run(
        JSON.stringify(report),
        rid,
        id,
      );
      event(
        id,
        arg + " · " + status + " · " + session.user.email + " · " + note,
      );
      return {};
    });
  }
  const doc = docs(id).find((d) => d.id === arg);
  if (!doc) return missing();
  if (op === "sheet" && /\.(csv|xlsx)$/i.test(doc.filename)) {
    const form = new FormData();
    form.append(
      "file",
      new Blob([new Uint8Array(fs.readFileSync(".data/" + arg))]),
      doc.filename,
    );
    const result = await fetch("http://127.0.0.1:8010/sheet", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(20000),
    });
    if (!result.ok)
      return res.code(422).send({ message: "Sheet preview unavailable" });
    return await result.json();
  }
  if (op === "file") {
    res.header(
      "Content-Disposition",
      "attachment; filename*=UTF-8''" +
        encodeURIComponent(String(doc.filename)),
    );
    return res
      .type("application/octet-stream")
      .send(fs.readFileSync(".data/" + arg));
  }
  if (
    post &&
    (op === "confirm" || op === "draft") &&
    !["Reading", "Queued"].includes(String(doc.state)) &&
    docs(id).find((d) => d.kind === doc.kind)?.id === arg
  ) {
    const fields = z
      .record(
        z.string().regex(/^[A-Za-z]+[0-9]{0,2}$/),
        z.string().trim().max(180),
      )
      .parse(req.body);
    const count = itemCount(fields);
    const allowed = new Set(keys(doc.kind));
    if (count > 50 || count < itemCount(doc.fields))
      return res
        .code(400)
        .send({ message: "Keep all extracted rows, up to 50 lines." });
    for (let index = 1; index < count; index++) {
      if (!Object.hasOwn(fields, fieldKey("SKU", index)))
        return res.code(400).send();
      for (const key of itemKeys)
        if (allowed.has(key)) allowed.add(fieldKey(key, index));
    }
    if (Object.keys(fields).some((k) => !allowed.has(k)))
      return res.code(400).send();
    const changes = Object.entries(fields)
      .filter(([k, v]) => v !== (doc.fields[k] || ""))
      .map(([field, value]) => ({
        field,
        previous: doc.fields[field] || "",
        value,
      }));
    if (
      Object.keys(doc.fields).some(
        (k) => allowed.has(k) && !Object.hasOwn(fields, k),
      )
    )
      return res
        .code(400)
        .send({ message: "Save all current fields together." });
    const next = op === "confirm" ? "Confirmed" : "Review";
    return atomic(() => {
      db.prepare("UPDATE doc SET fields=?,state=? WHERE id=?").run(
        JSON.stringify(fields),
        next,
        arg,
      );
      db.prepare("INSERT INTO revision VALUES(?,?,?,?)").run(
        arg,
        JSON.stringify(changes),
        next,
        now(),
      );
      event(
        id,
        (op === "confirm" ? "Confirmed " : "Saved draft · ") +
          doc.filename +
          " · " +
          changes.length +
          " changes",
      );
      analyze(id);
      return {};
    });
  }
  return missing();
});
await api.listen({ port: 4000, host: "127.0.0.1" });
