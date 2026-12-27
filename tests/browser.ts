import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
import { labels } from "../packages/compliance-engine/index";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
page.setDefaultTimeout(8000);
page.on("pageerror", (e) => console.error(e.message));
const base = "http://127.0.0.1:3000";
const click = (name: string) =>
  page.getByRole("button", { name, exact: true }).click();
const field = (name: string, value: string) =>
  page.locator('input[name="' + name + '"]').fill(value);
const desk = page.getByRole("dialog", { name: "Document review" });
const password = crypto.randomUUID();
async function account() {
  const email = crypto.randomUUID() + "@example.com";
  await click("Create workspace");
  await field("name", "Fictional exporter");
  await field("email", email);
  await field("password", password);
  await click("Register");
  await page.getByText(/latest verification/).waitFor();
  const url = fs
    .readFileSync(".data/mail.txt", "utf8")
    .split("\n")
    .find((x) => x.startsWith(email))!
    .split(" ")[1];
  await page.goto(url);
  await field("name", "Aarav Global Textiles Pvt Ltd (fictional)");
  await field("city", "Panipat");
  await click("Create organization");
  await page.getByText("New shipment").waitFor();
  return email;
}
try {
  await page.goto(base, { timeout: 30000 });
  await page.getByText("Create workspace").waitFor();
  await page.screenshot({ path: "docs/home.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  await page.setViewportSize({ width: 1280, height: 850 });
  const demo = await account();
  const localMail = fs.existsSync(".tools/mailpit");
  const alerts = page.getByRole("dialog", { name: "Notifications" });
  const bell = page.getByRole("button", { name: /^Notifications,/ });
  await bell.click();
  await alerts.getByText("Notification and privacy settings").click();
  if (localMail) await alerts.getByLabel("Local email copies").check();
  await click("Save preferences");
  await alerts.getByText("Preferences saved.").waitFor();
  await click("Close notifications");
  let messageId = "",
    noticeId = "";

  await click("Buyers");
  await click("New buyer");
  await field("buyer", "Northstar Home Retail Ltd");
  await field("destination", "United Kingdom");
  await field("currency", "usd");
  await click("Save changes");
  await page.getByText("Directory updated.").waitFor();
  await click("Shipments");
  await click("Products");
  await page.getByText("Import CSV").click();
  await page.locator("input[type=file]").setInputFiles({
    name: "fictional.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("product,sku,unit\nCotton Bedsheet Set,CBS-001,sets"),
  });
  await page.getByText("Directory updated.").waitFor();
  await click("Shipments");
  await click("New shipment");
  await field("ref", "EXP-2026-001");
  await page.getByLabel("Saved buyers").selectOption({ index: 1 });
  await page.getByLabel("Saved products").selectOption({ index: 1 });
  assert.equal(await page.locator("[name=sku]").inputValue(), "CBS-001");
  assert.equal(await page.locator("[name=currency]").inputValue(), "USD");
  await click("New shipment");
  const state = async () =>
    await (await page.request.get(base + "/api/work/state")).json();

  const post = async (path: string, data: object) =>
    page.request.post(base + "/api/work/" + path, {
      headers: { origin: base },
      data,
    });
  await click("Trade intelligence");
  await page.locator("select[name=family]").selectOption("Bed linen");
  await page
    .locator("select[name=construction]")
    .selectOption("Other construction");
  await page.locator("select[name=cotton]").selectOption("Yes");
  assert.equal(
    await page.getByRole("button", { name: "Save classification" }).count(),
    0,
  );
  await page.locator("select[name=printed]").selectOption("No");
  await page.getByText(/630231 · Other cotton/).waitFor();
  assert.ok(
    await page
      .getByRole("button", { name: "Save classification" })
      .isDisabled(),
  );
  await page.getByLabel(/I reviewed this candidate/).check();
  const submitted = page.waitForRequest((r) =>
    r.url().includes("/api/work/classify/"),
  );
  await click("Save classification");
  await page.getByText(/Classification saved/).waitFor();
  assert.equal(
    (await state()).entries.find((x: { kind: string }) => x.kind === "Products")
      .values.classification,
    "630231",
  );
  const request = await submitted;
  const shipment = (await state()).ships[0].id;
  assert.equal(
    (await post("classify/" + shipment, request.postDataJSON())).status(),
    409,
  );
  await page.screenshot({ path: "docs/classification.png", fullPage: true });
  await click("Duty calculator");
  for (const [key, value] of Object.entries({
    code: "630231",
    invoiceValue: "1000",
    freight: "45",
    insurance: "5",
    customsValue: "975.00",
    rate: "4",
    charges: "1.50",
    source: "Fictional test rate",
    effective: "2026-01-01",
    shipmentDate: "2026-10-01",
  }))
    await field(key, value);
  await page.getByLabel(/I checked the customs/).check();
  await page.getByText("USD 40.50").waitFor();
  await click("Save estimate");
  await page.getByText(/Estimate saved/).waitFor();
  await page.screenshot({ path: "docs/duty.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  await page.setViewportSize({ width: 1280, height: 850 });
  await click("Data library");
  await page.getByLabel("JSON dataset").setInputFiles({
    name: "fictional.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify([
        {
          system: "Destination",
          jurisdiction: "United Kingdom",
          code: "00123456",
          description: "Fictional linen",
          source: "https://example.com/fictional",
          version: "Test",
          effective: "2024-01-01",
          keywords: ["bedsheet"],
        },
      ]),
    ),
  });
  await page.getByLabel(/permission to use/).check();
  await click("Import library");
  await page.getByText("Workspace library imported.").waitFor();
  await click("Classification");
  await page.getByText(/00123456 · Fictional/).waitFor();
  await click("EXP-2026-001");
  for (const folder of ["original", "corrected"]) {
    for (let k = folder === "original" ? 0 : 1; k < 3; k++) {
      const card = page
        .locator("article")
        .filter({ has: page.locator("b").filter({ hasText: labels[k] }) })
        .first();
      await page
        .getByLabel(labels[k], { exact: true })
        .setInputFiles(
          "fixtures/documents/" + folder + "/" + labels[k] + ".pdf",
        );
      await card
        .getByText("Review · v" + (folder === "original" ? 1 : 2))
        .waitFor();
      await card.getByText("Review fields").click();
      if (k === 0) {
        await desk.locator("[name=Buyer]").focus();
        await desk.locator("canvas").waitFor({ timeout: 20000 });
        await desk.locator("mark").waitFor();
        await page.screenshot({ path: "docs/evidence.png" });
        await click("Zoom in");
        await desk.getByText("125%").waitFor();
      }
      await desk.getByText("Confirm fields").click();
      await card.getByText("Confirmed ·").waitFor();
    }
    if (folder === "original") {
      await page.getByText(/40\/100 · Critical/).waitFor();
      await page.getByText(/Difference 500/).waitFor();
      await page.screenshot({ path: "docs/review.png", fullPage: true });
      const shipment = (await state()).ships[0].id;
      const detail = async () =>
        (
          await (
            await page.request.get(base + "/api/work/detail/" + shipment)
          ).json()
        ).history[0];
      const first = await detail();
      assert.equal(
        (await state()).alerts.filter(
          (n: { category: string }) => n.category === "Critical finding",
        ).length,
        1,
      );
      await bell.click();
      await alerts
        .getByRole("heading", { name: "Critical finding", exact: true })
        .waitFor();
      await page.screenshot({ path: "docs/inbox.png" });
      await click("Mark all read");
      await alerts.getByText("Mark all read").evaluate((el) => el.blur());
      await click("Close notifications");
      await page
        .getByRole("button", { name: "Notifications, 0 unread" })
        .waitFor();
      noticeId = (await state()).alerts[0].id;
      await click("Copilot");
      await click("Why is the shipment score low?");
      await page.getByText(/deductions total 60/).waitFor();
      const helpful = page.getByRole("button", {
        name: "Helpful",
        exact: true,
      });
      await helpful.click();
      await page.locator('[aria-label="Helpful"][aria-pressed=true]').waitFor();
      await page.locator(".turns").evaluate((el) => (el.scrollTop = 0));
      await page.screenshot({ path: "docs/copilot.png" });
      await page
        .getByRole("button", { name: /Packing list.pdf page 1/ })
        .first()
        .click();
      await desk.locator("[name=Gross]:focus").waitFor();
      await click("Close");
      await page
        .getByLabel("Ask a question")
        .fill("Which verified requirements apply to this shipment?");
      await click("Ask");
      await page.getByText(/No verified shipment-specific/).waitFor();
      await page
        .getByRole("button", { name: "Helpful", exact: true })
        .nth(1)
        .waitFor();
      await page
        .getByLabel("Ask a question")
        .fill("What is the invoice number?");
      await click("Ask");
      await page
        .locator("blockquote")
        .filter({ hasText: /^INV-001$/ })
        .waitFor();
      await page.setViewportSize({ width: 390, height: 844 });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        390,
      );
      await page.setViewportSize({ width: 1280, height: 850 });
      await click("EXP-2026-001");
      await click("Copilot");
      await page.getByText(/deductions total 60/).waitFor();
      const chats = (
        await (
          await page.request.get(base + "/api/work/detail/" + shipment)
        ).json()
      ).messages;
      assert.equal(chats.length, 3);
      assert.equal(chats[0].rating, 1);
      messageId = chats[0].id;
      await click("EXP-2026-001");
      if (localMail) {
        const mail = await (
          await page.request.get("http://127.0.0.1:8025/api/v1/messages")
        ).json();
        assert.ok(
          mail.messages.some((m: { To: { Address: string }[] }) =>
            m.To.some((to) => to.Address === demo),
          ),
        );
      }

      const saveDecision = (changes: object) =>
        post("decision/" + shipment + "/R022", {
          rid: first.id,
          reviewer: "Fictional reviewer",
          note: "Test",
          status: "In review",
          revision: 0,
          ...changes,
        });
      assert.equal((await saveDecision({ status: "Resolved" })).status(), 400);
      assert.equal(
        (
          await saveDecision({ status: "Accepted exception", note: "  " })
        ).status(),
        400,
      );
      assert.equal(
        (await saveDecision({ status: "False positive" })).status(),
        400,
      );
      await click("Shipments");
      await page.getByLabel("Activity chart").selectOption("Findings");
      assert.equal(
        await page
          .locator(".kpis b")
          .allTextContents()
          .then((x) => x.join("/")),
        "1/1/1/3/40/100/1",
      );
      await page.screenshot({ path: "docs/analytics.png", fullPage: true });
      await click("Discrepancies");
      await page.getByLabel("Severity").selectOption("Critical");
      assert.equal(await page.locator(".issueRow").count(), 1);
      await page.locator(".issueRow").click();
      const panel = page.getByRole("dialog", { name: "Finding details" });
      await panel.getByLabel("Status").selectOption("In review");
      await panel.getByLabel("Reviewer").fill("Fictional reviewer");
      await panel.locator("textarea").fill("Reweigh the packed shipment.");
      await click("Save decision");
      await panel.waitFor({ state: "hidden" });
      assert.equal((await saveDecision({})).status(), 409);
      await page
        .locator(".issueRow")
        .filter({ hasText: "Gross versus net" })
        .click();
      await panel.getByText("Reweigh the packed shipment.").waitFor();
      await page.screenshot({ path: "docs/decision.png" });
      await page.setViewportSize({ width: 390, height: 844 });
      assert.ok(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth));
      await page.setViewportSize({ width: 1280, height: 850 });
      await panel.getByRole("button", { name: "Packing list" }).click();
      await desk.locator("[name=Gross]:focus").waitFor();
      await click("Close");
      await page
        .locator(".issueRow")
        .filter({ hasText: "Price comparison" })
        .click();
      await panel.getByLabel("Status").selectOption("Accepted exception");
      await panel
        .locator("textarea")
        .fill("Fictional buyer approved a revised price.");
      await click("Save decision");
      await panel.waitFor({ state: "hidden" });
      const rerun = page.waitForResponse((r) =>
        r.url().includes("/work/detail/"),
      );
      await click("Run review");
      await rerun;
      const latest = await detail();
      assert.equal(latest.decisions.R016[0].status, "Accepted exception");
      assert.equal(latest.score, 40);
      assert.equal((await saveDecision({ revision: 1 })).status(), 409);
      const download = page.waitForEvent("download");
      await click("PDF report");
      assert.ok(fs.statSync(await (await download).path()).size > 1000);
    } else await page.getByText(/100\/100 · Low/).waitFor();
  }
  await page.getByText(/Finding history/).click();
  await page.getByText("Resolved · Gross versus net").waitFor();
  const sid = (await (await page.request.get(base + "/api/work/state")).json())
    .ships[0].id;
  const entry = (await state()).entries[0].id;
  assert.equal(
    (
      await post("directory/Products", {
        action: "import",
        csv: "product,sku\nSecond,ABC\nDuplicate,CBS-001",
      })
    ).status(),
    400,
  );
  assert.equal((await state()).entries.length, 2);
  await click("Edit shipment");
  await field("reviewer", "Test reviewer");
  await field("origin", "Fictional origin");
  await field("ref", "EXP-2026-002");
  await click("Save changes");
  await page.getByRole("heading", { name: "EXP-2026-002" }).waitFor();
  await page
    .getByText(/Fictional origin → United Kingdom · Review completed/)
    .waitFor();
  const history = (
    await (await page.request.get(base + "/api/work/detail/" + sid)).json()
  ).history;
  assert.equal(history[0].snapshot.ref, "EXP-2026-002");
  assert.equal(history[1].snapshot.ref, "EXP-2026-001");
  await click("Duplicate");
  await field("ref", "DRAFT-COPY");
  assert.equal(
    await page.locator("[name=reviewer]").inputValue(),
    "Test reviewer",
  );
  await click("Save changes");
  await page.getByRole("heading", { name: "DRAFT-COPY" }).waitFor();
  assert.equal(await page.getByText("Awaiting upload").count(), 3);
  await click("Archive");
  await page.getByText(/Archived · Read only/).waitFor();
  const copy = (await state()).ships[0];
  assert.equal((await post("run/" + copy.id, {})).status(), 409);
  await click("Restore");
  await page.getByRole("button", { name: "Archive", exact: true }).waitFor();
  await click("Archive");
  await page.getByText(/Archived · Read only/).waitFor();
  await click("Shipments");
  await page.getByText("DRAFT-COPY", { exact: true }).waitFor();
  await click("Clear filters");
  await page.getByText("EXP-2026-002", { exact: true }).waitFor();
  const csv = page.waitForEvent("download");
  await click("Export CSV");
  const exported = fs.readFileSync(await (await csv).path(), "utf8");
  assert.ok(
    exported.includes("EXP-2026-002") && !exported.includes("DRAFT-COPY"),
  );
  await click("Products");
  page.once("dialog", (d) => d.accept());
  await click("Remove");
  await page.getByText("Directory updated.").waitFor();
  assert.equal((await state()).ships[1].metadata.sku, "CBS-001");
  await click("Sign out");
  await account();
  assert.equal((await state()).usage.questions, 0);
  assert.equal((await state()).alerts.length, 0);
  assert.equal(
    (await post("ask/" + sid, { question: "Why?", scope: -1 })).status(),
    404,
  );
  assert.equal(
    (await post("rate/" + sid + "/" + messageId, { rating: 1 })).status(),
    404,
  );
  assert.equal((await post("seen/" + noticeId, {})).status(), 404);
  assert.equal(
    (await page.request.get(base + "/api/work/detail/" + sid)).status(),
    404,
  );
  assert.equal((await state()).entries.length, 0);
  assert.equal((await post("decision/" + sid + "/R022", {})).status(), 404);
  assert.equal(
    (await post("directory/Buyers", { action: "remove", id: entry })).status(),
    404,
  );
  assert.equal(
    (await post("archive/" + sid, { archived: true })).status(),
    404,
  );
  await click("New shipment");
  await field("ref", "MULTI-001");
  await field("buyer", "Fictional Home Retail");
  await field("destination", "United Kingdom");
  await click("New shipment");
  await click("Trade intelligence");
  await page.getByText(/0 workspace records/).waitFor();
  assert.equal((await post("estimate/" + sid, {})).status(), 404);
  await click("MULTI-001");
  for (const [n, file] of [
    "Purchase order.csv",
    "Ruled invoice.pdf",
    "Packing list.xlsx",
  ].entries()) {
    const card = page
      .locator("article")
      .filter({ has: page.locator("b").filter({ hasText: labels[n] }) })
      .first();
    await page
      .getByLabel(labels[n], { exact: true })
      .setInputFiles("fixtures/documents/multiple/" + file);
    await card.getByText("Review · v1").waitFor();
    await card.getByText("Review fields").click();
    assert.equal(await desk.locator("fieldset").count(), n === 2 ? 3 : 2);
    await desk.getByText("Confirm fields").click();
    await card.getByText("Confirmed ·").waitFor();
  }
  await page
    .getByText("TWL-002 · packed quantity", { exact: true })
    .first()
    .waitFor();
  await page.getByText(/85\/100 · Review recommended/).waitFor();
  await page.screenshot({ path: "docs/multiple.png", fullPage: true });
  const packing = page
    .locator("article")
    .filter({ has: page.locator("b").filter({ hasText: "Packing list" }) })
    .first();
  await packing.getByText("Review fields").click();
  await desk.locator("[name=Quantity2]").fill("5");
  await desk.locator(".selectedCell").filter({ hasText: /^4$/ }).waitFor();
  await click("Save draft");
  await desk.getByText("Draft saved").waitFor();
  await click("Previous");
  await desk.getByRole("heading", { name: "Commercial invoice" }).waitFor();
  await click("Next");
  assert.equal(await desk.locator("[name=Quantity2]").inputValue(), "5");
  await desk.getByText(/Saved versions/).click();
  await desk.getByText("Quantity2 · 4 → 5").waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await desk.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.setViewportSize({ width: 1280, height: 850 });

  await desk.getByText("Confirm fields").click();
  await page.getByText(/100\/100 · Low/).waitFor();
  assert.equal(
    (
      await (
        await page.request.get(
          base + "/api/work/detail/" + (await state()).ships[0].id,
        )
      ).json()
    ).docs[0].source.values.Quantity2,
    "4",
  );
  if (!fs.existsSync(".data/demo.txt"))
    fs.writeFileSync(".data/demo.txt", demo + " " + password + "\n", {
      mode: 0o600,
    });
  console.log("Browser workflow and isolation passed");
} catch (e) {
  console.error((await page.locator("body").innerText()).slice(0, 650));
  throw e;
} finally {
  await browser.close();
}
