const { spawnSync } = require("node:child_process");
const { existsSync } = require("node:fs");
const path = require("node:path");

const suites = [
  "tests/flood-area.service.test.js",
  "tests/flood-area.controller.test.js",
  "tests/admin-flood-area-management.test.js",
  "tests/admin-flood-area-summary-statistics.test.js",
  "tests/flood-warning-v2.http.test.js",
  "tests/flood-warning-v2.lifecycle.test.js",
  "tests/active-flood-alerts.test.js",
  "tests/flood-alert-filtering.test.js",
  "tests/flood-warning-notification-rule.test.js",
  "tests/audit-log.service.test.js",
  "tests/audit-logging.service.test.js",
];

const backendRoot = path.resolve(__dirname, "..");
const missing = suites.filter(
  (suite) => !existsSync(path.resolve(backendRoot, suite)),
);

if (missing.length > 0) {
  console.error("Missing required test suites:\n" + missing.join("\n"));
  process.exitCode = 1;
} else {
  const result = spawnSync(process.execPath, ["--test", ...suites], {
    cwd: backendRoot,
    stdio: "inherit",
    shell: false,
  });
  if (result.error) console.error(result.error.message);
  process.exitCode = result.status ?? 1;
}
