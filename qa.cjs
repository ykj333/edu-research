const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs"),
  assert = require("node:assert/strict");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const dir = fs.mkdtempSync(path.join(require("os").tmpdir(), "edu-check-"));
const db = path.join(dir, "test.db");
const master = new DatabaseSync("prisma/research.db", { readOnly: true });
const copy = new DatabaseSync(db);
for (const row of master
  .prepare(
    "select sql from sqlite_master where sql is not null and name not like 'sqlite_%'",
  )
  .all())
  copy.exec(row.sql);
master.close();
copy.close();
const secret = "probe" + crypto.randomUUID();
const origin = "http://127.0.0.1:3469";
const child = spawn(
  process.execPath,
  [
    "-r",
    "./qa-mock.cjs",
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "3469",
  ],
  {
    windowsHide: true,
    env: {
      ...process.env,
      SCISPACE_API_KEY: "mock" + crypto.randomUUID(),
      PRISMA_DB_URL: "file:" + db,
    },
  },
);
let log = "";
for (const stream of [child.stderr, child.stdout])
  stream.on("data", (x) => (log += x));
let browser;
async function main() {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(origin)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({
    viewport: { width: 1360, height: 900 },
  });
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => {
    console.log("page error", e.name);
    log += e.message;
  });
  page.on("console", (m) => (log += m.text()));
  page.on("dialog", (d) => d.accept());
  page.on("response", async (res) => {
    if (res.url().endsWith("/api")) log += await res.text().catch(() => "");
  });
  await page.goto(origin);
  await page.getByText("처음 사용하시나요?", { exact: false }).click();
  await page.locator("[name=name]").fill("qa" + Date.now());
  await page.locator("[name=password]").fill(crypto.randomUUID());
  await page.getByRole("button", { name: "계정 만들기" }).click();
  await page.getByRole("heading", { name: "대시보드" }).waitFor();
  await page.screenshot({ path: path.resolve("qa-home.png") });
  console.log(dir, "login OK");
  const api = page.request;
  async function post(action, b = {}, client = api) {
    const res = await client.post(origin + "/api", {
      headers: { "x-research": "1" },
      data: { action, ...b },
    });
    const txt = await res.text();
    assert(!txt.includes(secret));
    return JSON.parse(txt);
  }
  const initial = await (await api.get(origin + "/api")).json();
  const p = initial.projects[0];
  const search = (query) =>
    post("search", { project: p.id, params: { query, page_size: 3 } });
  assert((await search("error")).error);
  assert.equal((await post("quota")).used, 0);
  const results = await Promise.all(["one", "two", "three"].map(search));
  console.log(results.map((v) => v.error || v[0].title));
  assert.equal(results.filter((x) => x.error).length, 1);
  const first = results.find((x) => !x.error)[0];
  assert((await search(first.title.split(" ")[1]))[0]);
  assert((await search("limit")).error);
  const client = (await browser.newContext()).request;
  await post(
    "register",
    { name: "other" + Date.now(), password: crypto.randomUUID() },
    client,
  );
  assert.equal((await post("quota", {}, client)).used, 0);
  assert((await post("history", { project: p.id }, client)).error);
  await page.reload();
  await page.getByText("학술논문 검색", { exact: true }).click();
  await page.getByPlaceholder("개인 SciSpace API 키").fill(secret);
  await page.getByText("세션에 연결").click();
  await page.getByText("개인 키 연결 해제").waitFor();
  assert((await search("private"))[0].title.startsWith("Private"));
  assert((await search("echo")).error);
  assert.equal((await post("quota")).used, 2);
  assert.equal((await post("quota", {}, client)).personal, false);
  assert(!JSON.stringify(await page.context().storageState()).includes(secret));
  await page.getByText("개인 키 연결 해제").click();
  await page.getByPlaceholder("개인 SciSpace API 키").waitFor();
  assert((await search("blocked")).error);
  console.log("quota, failure rollback, cache, personal key, isolation OK");
  await post("personal", { secret });
  await page.getByLabel("검색어", { exact: true }).fill("kindergarten");
  await page.locator("form.search button").click();
  await page.getByText("Private kindergarten", { exact: true }).waitFor();
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await page.getByText("저장됨", { exact: true }).first().waitFor();
  await page.reload();
  await page
    .getByText("Private kindergarten", { exact: true })
    .first()
    .waitFor();
  await page.getByText("논문 작성", { exact: true }).first().click();
  await page.locator(".tiptap").fill("문서 내용 저장 테스트");
  await page.waitForTimeout(500);
  await page.reload();
  await page.getByText("논문 작성", { exact: true }).first().click();
  await page.getByText("문서 내용 저장 테스트").waitFor();
  await page.getByText("내보내기", { exact: true }).click();
  for (const k of ["DOCX", "XLSX", "BIB", "RIS", "CSV", "MD"]) {
    const file = page.waitForEvent("download");
    await page.getByText(k, { exact: true }).click();
    const loc = await (await file).path();
    assert(fs.statSync(loc).size > 10);
  }
  console.log("save, reload and 6 downloads OK");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("메뉴", { exact: true }).click();
  await page.getByText("대시보드", { exact: true }).click();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await post("logout");
  assert((await (await api.get(origin + "/api")).json()).login);
  assert(!log.includes(secret));
  assert(!fs.readFileSync(db).includes(secret));
  console.log("mobile, logout, key leak checks OK");
}
main()
  .catch(async (e) => {
    console.log(e.message.replaceAll(secret, "[masked]").slice(0, 500));
    console.log(
      log.includes(secret)
        ? "CHECK LOG"
        : log.match(/Error.{0,130}/g)?.slice(0, 3),
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    child.kill();
  });
