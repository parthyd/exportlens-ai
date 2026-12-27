import Fastify from "fastify";
import multipart from "@fastify/multipart";
import { DatabaseSync } from "node:sqlite";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { fromNodeHeaders } from "better-auth/node";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import fs from "node:fs";
import { z } from "zod";
import { review } from "../../packages/compliance-engine/index";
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
const api = Fastify();
await api.register(multipart, {
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
});
api.setErrorHandler((err: Error, req, res) => {
  console.error(err.message);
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
function analyze(id: string) {
  const all = docs(id),
    current = [0, 1, 2].map((k) => all.find((d) => d.kind === k));
  const duplicate = !!db
    .prepare(
      `SELECT 1 FROM doc d JOIN ship s ON s.id=d.ship WHERE s.owner=(SELECT owner FROM ship WHERE id=?) AND d.ship!=? AND kind=1 AND d.rowid=(SELECT max(rowid) FROM doc WHERE ship=d.ship AND kind=1) AND json_extract(fields,'$.Invoice')=?`,
    )
    .get(id, id, current[1]?.fields.Invoice || null);
  const result = {
    ...review(
      current.map((d) => d?.fields),
      current.every((d) => d?.state === "Confirmed"),
      duplicate,
    ),
    versions: current.map((d) => d?.id),
    ack: {},
  };
  db.prepare("INSERT INTO report VALUES(?,?,?,?)").run(
    randomUUID(),
    id,
    JSON.stringify(result),
    now(),
  );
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
    const response = await fetch("http://127.0.0.1:8010/extract", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(60000),
    });
    if (!response.ok) throw Error();
    const source = await response.json();
    db.prepare(
      "UPDATE doc SET state='Review', fields=?, source=? WHERE id=?",
    ).run(JSON.stringify(source.values), JSON.stringify(source), d.id);
  } catch {
    db.prepare("UPDATE doc SET state='Manual' WHERE id=?").run(d.id);
  } finally {
    busy = false;
    analyze(String(d.ship));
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
      ships: db
        .prepare(
          "SELECT *, (SELECT result FROM report WHERE ship=ship.id ORDER BY rowid DESC LIMIT 1) AS latest FROM ship WHERE owner=? ORDER BY rowid DESC",
        )
        .all(owner)
        .map((s) => ({
          ...s,
          latest: s.latest && JSON.parse(String(s.latest)),
        })),
    };
  if (post && op === "org") {
    const { name, city } = z.object({ name: str, city: str }).parse(req.body);
    db.prepare("INSERT INTO org VALUES(?,?,?)").run(owner, name, city);
    return {};
  }
  if (!org) return res.code(403).send();
  if (post && op === "create") {
    const { ref, buyer, destination } = z
      .object({ ref: str, buyer: str, destination: str })
      .parse(req.body);
    const sid = randomUUID();
    db.prepare("INSERT INTO ship VALUES(?,?,?,?,?,?)").run(
      sid,
      owner,
      ref,
      buyer,
      destination,
      now(),
    );
    event(sid, "Shipment created");
    analyze(sid);
    return { id: sid };
  }
  const missing = () => res.code(404).send();
  if (
    !id ||
    !db.prepare("SELECT 1 FROM ship WHERE id=? AND owner=?").get(id, owner)
  )
    return missing();
  if (op === "detail")
    return {
      docs: docs(id),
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
  if (post && op === "ack") {
    const { note, rid } = z.object({ note: str, rid: str }).parse(req.body);
    const row = db
      .prepare("SELECT * FROM report WHERE ship=? ORDER BY rowid DESC LIMIT 1")
      .get(id)!;
    if (row.id !== rid) return missing();
    const report = JSON.parse(String(row.result));
    if (!report.checks.some((c: { id: string }) => c.id === arg))
      return missing();
    report.ack[arg] = note;
    db.prepare("UPDATE report SET result=? WHERE id=?").run(
      JSON.stringify(report),
      rid,
    );
    event(id, arg + " acknowledged · " + note);
    return {};
  }
  const doc = docs(id).find((d) => d.id === arg);
  if (!doc) return missing();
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
    op === "confirm" &&
    !["Reading", "Queued"].includes(String(doc.state)) &&
    docs(id).find((d) => d.kind === doc.kind)?.id === arg
  ) {
    const fields = z
      .record(z.string().regex(/^[A-Za-z]+$/), z.string().trim().max(180))
      .parse(req.body);
    db.prepare("UPDATE doc SET fields=?,state='Confirmed' WHERE id=?").run(
      JSON.stringify(fields),
      arg,
    );
    event(id, "Confirmed " + doc.filename);
    analyze(id);
    return {};
  }
  return missing();
});
await api.listen({ port: 4000, host: "127.0.0.1" });
