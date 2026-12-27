import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { createTransport } from "nodemailer";
import {
  categories,
  Category,
  Preferences,
} from "../../packages/shared/alerts";
export function inbox(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS notice(id TEXT PRIMARY KEY,owner TEXT,ship TEXT,category TEXT,message TEXT,created TEXT,seen INTEGER DEFAULT 0,delivery TEXT,tries INTEGER DEFAULT 0,due INTEGER DEFAULT 0);
 CREATE INDEX IF NOT EXISTS notice_owner ON notice(owner);
 CREATE TABLE IF NOT EXISTS preferences(owner TEXT PRIMARY KEY,settings TEXT);
 CREATE TABLE IF NOT EXISTS question(id TEXT PRIMARY KEY,ship TEXT,owner TEXT,report TEXT,question TEXT,scope INTEGER,answer TEXT,created TEXT,mode TEXT,tokens INTEGER,rating INTEGER DEFAULT 0);
 CREATE INDEX IF NOT EXISTS chat_ship ON question(ship,owner)`);
  function preferences(owner: string): Preferences {
    const row = db
      .prepare("SELECT settings FROM preferences WHERE owner=?")
      .get(owner);
    return row
      ? JSON.parse(String(row.settings))
      : { enabled: [...categories], email: false, extraction: false };
  }
  function notify(ship: string, category: Category, message: string) {
    const row = db.prepare("SELECT owner FROM ship WHERE id=?").get(ship);
    if (!row) return;
    const owner = String(row.owner),
      prefs = preferences(owner);
    if (!prefs.enabled.includes(category)) return;
    db.prepare(
      "INSERT INTO notice(id,owner,ship,category,message,created,delivery) VALUES(?,?,?,?,?,?,?)",
    ).run(
      randomUUID(),
      owner,
      ship,
      category,
      message,
      new Date().toISOString(),
      prefs.email ? "Queued" : "Off",
    );
  }
  const smtp = createTransport({
    host: "127.0.0.1",
    port: 1025,
    ignoreTLS: true,
    connectionTimeout: 3000,
    greetingTimeout: 3000,
    socketTimeout: 5000,
  });
  let busy = false;
  setInterval(async () => {
    if (busy) return;
    const row = db
      .prepare(
        "SELECT n.*,u.email,s.ref FROM notice n JOIN user u ON n.owner=u.id JOIN ship s ON s.id=n.ship AND s.owner=n.owner WHERE delivery='Queued' AND due<=? ORDER BY n.rowid LIMIT 1",
      )
      .get(Date.now());
    if (!row) return;
    busy = true;
    try {
      const prefs = preferences(String(row.owner));
      if (!prefs.email || !prefs.enabled.includes(row.category as Category)) {
        db.prepare("UPDATE notice SET delivery='Off' WHERE id=?").run(row.id);
        return;
      }
      await smtp.sendMail({
        from: "ExportLens <updates@exportlens.test>",
        to: String(row.email),
        subject: "ExportLens · " + row.category,
        text: [
          "ExportLens AI",
          row.category,
          "Shipment " + row.ref,
          row.message,
          "Open your local workspace at http://127.0.0.1:3000",
        ].join("\n\n"),
      });
      db.prepare("UPDATE notice SET delivery='Delivered' WHERE id=?").run(
        row.id,
      );
    } catch {
      const tries = Number(row.tries) + 1;
      db.prepare("UPDATE notice SET tries=?,due=?,delivery=? WHERE id=?").run(
        tries,
        Date.now() + 3000 * 2 ** tries,
        tries >= 4 ? "Failed" : "Queued",
        row.id,
      );
    } finally {
      busy = false;
    }
  }, 800);
  return { preferences, notify };
}
