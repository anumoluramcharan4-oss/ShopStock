import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
p.setDefaultTimeout(3500);
const errors = [];
p.on("pageerror", (e) => {
  errors.push(e);
  console.log(e);
});
p.on("dialog", (d) => {
  console.log(d.message());
  return d.accept();
});
const touch = async (s) => p.getByText(s, { exact: true }).first().click();
const snap = async (name) => {
  await p.waitForTimeout(220);
  await p.screenshot({ path: "/tmp/" + name + ".png" });
  console.log((await p.locator("body").innerText()).slice(0, 700));
};
try {
  await p.goto(process.env.URL || "http://127.0.0.1:8078");
  await touch("Enter demo as owner");
  await snap("Home");
  await touch("Check customer request");
  await snap("Check");
  const has = async (pattern) =>
    assert.match(await p.locator("body").innerText(), pattern);
  await has(/Shortage 20/);
  await touch("Transfer 8 to shop");
  await snap("Transferred");
  await has(/38 packs/);
  await touch("Home");
  await touch("Price Match");
  await snap("Compare");
  await has(/100\.00/);
  await touch("Home");
  await touch("Check customer request");
  await touch("Create purchase order");
  await snap("NewOrder");
  await touch("Create purchase order");
  await touch("Receive goods");
  await p.getByLabel(/Received now/).fill("7");
  await touch("Record receipt");
  await snap("Receipt");
  await has(/Part received/);
  await p.reload();
  await touch("Check customer request");
  await has(/45 packs/);
  await has(/On order · 5/);
  await touch("Home");
  await touch("Due today");
  await snap("Expiry");
  await touch("Reports");
  await touch("తెలుగు");
  await snap("Telugu");
  await p.reload();
  await p.getByText("English", { exact: true }).waitFor();
  await touch("English");
  await touch("Inventory");
  await snap("Inventory");
  await touch("+ Add product");
  const fill = async (label, value) => p.getByLabel(label).fill(value);
  await fill(/Product name/, "Jowar");
  await fill(/Purchase price/, "35");
  await fill(/Selling price/, "40");
  await touch("Save product");
  await touch("Edit product");
  await fill(/Product name/, "Jowar flour");
  await touch("Save product");
  await has(/Jowar flour/);
  await touch("Purchase");
  await touch("Select");
  await touch("A · Annapurna Traders");
  await fill(/Quantity · packs/, "10");
  await p.getByLabel("Expiry · optional").click();
  await touch("Today");
  await touch("Record · Purchase");
  await has(/Shop\s+10/);
  await touch("Sale");
  await fill(/Quantity · packs/, "11");
  await touch("Record · Sale");
  await has(/Record · Sale/);
  await fill(/Quantity · packs/, "3");
  await touch("Record · Sale");
  await has(/Shop\s+7/);
  await touch("Reports");
  const download = p.waitForEvent("download");
  await touch("Export stock & expiry CSV");
  assert.equal((await download).suggestedFilename(), "ShopStock.csv");
  await touch("Home");
  await touch("Price Match");
  await touch("Add quotation");
  await fill(/Grade or exact/, "A");
  await fill(/Quantity per offer/, "20");
  await fill(/Total quote/, "1460");
  await fill(/Minimum order/, "20");
  await fill(/Delivery terms/, "Next day");
  await fill(/Order delivery/, "0");
  await touch("Save new quotation");
  await touch("Price history");
  await has(/1,460/);
  await touch("Home");
  await touch("Losses this month");
  await has(/Biscuits/);
  await touch("Suppliers");
  await snap("Suppliers");
  await touch("More");
  await touch("Sign out");
  await p.reload();
  await p.getByText("Enter demo as owner").waitFor();
  assert.deepEqual(errors, []);
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(0, 750));
  throw e;
} finally {
  await browser.close();
}
