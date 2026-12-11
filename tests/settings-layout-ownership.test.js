const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, "src/renderer/css", file), "utf8");

test("settings lists preserve their shared minimum width and scroll frame on phones", () => {
  const css = read("components.css");
  assert.match(css, /\.member-settings-modal \.member-table \{\s*--settings-table-min-width: 980px/);
  assert.match(css, /\.catalog-settings-modal \.settings-table \{\s*--settings-table-min-width: 920px/);
  assert.match(css, /\.department-settings-modal \.department-settings-table \{\s*--settings-table-min-width: 720px/);
  assert.match(css, /min-width: var\(--settings-table-min-width\)/);
  assert.match(css, /\.department-settings-modal \.department-settings-table-wrap \{[^}]*overflow: auto/);
  assert.match(css, /\.member-table-row,\s*\.catalog-settings-modal \.settings-table-row,\s*\.department-settings-modal \.department-settings-row \{[^}]*width: 100%/);
  assert.doesNotMatch(read("pages.css"), /\.member-settings-modal \.member-table-row|\.catalog-settings-modal \.settings-table-row-shift/);
  const audit = spawnSync(process.execPath, ["scripts/audit-css-duplicates.js", "--check"], { cwd: root, encoding: "utf8" });
  assert.equal(audit.status, 0, audit.stdout + audit.stderr);
});
