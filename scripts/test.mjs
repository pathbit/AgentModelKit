import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const nativeGateways = process.argv.includes("--native-gateways");
const files = readdirSync(new URL("../tests/", import.meta.url))
  .filter((name) => name.endsWith(".test.mjs"))
  .sort()
  .map((name) => `tests/${name}`);

if (!files.length) throw new Error("No AgentModelKit tests found.");
const result = spawnSync(process.execPath, ["--test", ...files], {
  cwd: root,
  stdio: "inherit",
  env: nativeGateways ? { ...process.env, AMK_TEST_NATIVE_GATEWAYS: "1" } : process.env,
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
