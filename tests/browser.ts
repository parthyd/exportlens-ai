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
  await click("New shipment");
  await field("ref", "EXP-2026-001");
  await field("buyer", "Northstar Home Retail Ltd");
  await field("destination", "United Kingdom");
  await click("New shipment");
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
      await card.locator("summary").click();
      await card.getByText("Confirm fields").click();
      await card.getByText("Confirmed ·").waitFor();
    }
    if (folder === "original") {
      await page.getByText(/40\/100 · Critical/).waitFor();
      await page.getByText(/Difference 500/).waitFor();
      await page.screenshot({ path: "docs/review.png", fullPage: true });
      const download = page.waitForEvent("download");
      await click("PDF report");
      assert.ok(fs.statSync(await (await download).path()).size > 1000);
    } else await page.getByText(/100\/100 · Low/).waitFor();
  }
  const sid = (await (await page.request.get(base + "/api/work/state")).json())
    .ships[0].id;
  await click("Sign out");
  await account();
  assert.equal(
    (await page.request.get(base + "/api/work/detail/" + sid)).status(),
    404,
  );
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
