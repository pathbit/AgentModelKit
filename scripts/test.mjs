import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const nativeGateways = process.argv.includes("--native-gateways");
const files = readdirSync(new URL("../tests/", import.meta.url))
  .filter((name) => name.endsWith(".test.mjs"))
  .sort()
  .map((name) => `tests/${name}`);

if (!files.length) throw new Error("No AgentModelKit tests found.");
// The tests must not read the developer's profile or catalog cache.
const home = mkdtempSync(join(tmpdir(), "amk-test-home-"));
const env = {
  ...process.env,
  HOME: home,
  USERPROFILE: home,
  XDG_CONFIG_HOME: join(home, ".config"),
  XDG_CACHE_HOME: join(home, ".cache"),
  APPDATA: join(home, "AppData", "Roaming"),
  LOCALAPPDATA: join(home, "AppData", "Local"),
  ...(nativeGateways && { AMK_TEST_NATIVE_GATEWAYS: "1" }),
};
delete env.AGENTMODELKIT_CATALOG_DIR;
// On GitHub Actions, failed tests are also reported as annotations.
const reporters = process.env.GITHUB_ACTIONS === "true"
  ? ["--test-reporter=spec", "--test-reporter-destination=stdout",
    "--test-reporter=./scripts/ci-annotations.mjs", "--test-reporter-destination=stdout"]
  : [];
let result;
try {
  result = spawnSync(process.execPath, ["--test", ...reporters, ...files], { cwd: root, stdio: "inherit", env });
} finally {
  rmSync(home, { recursive: true, force: true });
}
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
