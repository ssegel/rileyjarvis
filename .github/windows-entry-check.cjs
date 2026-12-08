const assert = require("node:assert/strict");
const { _electron } = require("playwright-core");
const { mkdtempSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");

async function run() {
  const profile = mkdtempSync(path.join(tmpdir(), "jarvis-review-"));
  const entry = "Windows review priority";
  for (const firstLaunch of [true, false]) {
    const app = await _electron.launch({
      executablePath: require("electron"),
      args: [process.cwd(), "--user-data-dir=" + profile],
    });
    try {
      const page = await app.firstWindow();
      await page.getByRole("button", { name: "Current briefing" }).click();
      const panel = page.locator(".artifact-body");
      await panel.getByText(/Source: today/).waitFor();
      if (firstLaunch) {
        assert.ok(!(await panel.innerText()).includes(entry));
        await page.getByLabel("Item type").selectOption("Priority");
        await page.getByLabel("New item").fill(entry);
        await page.getByRole("button", { name: "Add to today" }).click();
      }
      await panel.getByText(/Windows review priority/).waitFor();
      assert.match(await panel.innerText(), /Open priorities\s+- Windows review priority/);
      console.log(firstLaunch ? "Saved via the UI." : "Retrieved through the UI after restart.");
    } finally {
      await app.close();
    }
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
