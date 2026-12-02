import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

import {
  getCopilotDir,
  getCopilotProvidersPath,
  getKeyFilePath,
  getVSCodeChatModelsPath,
  getVSCodeUserDir,
} from "../src/utils/paths.mjs";
import { readSavedKey, resolveProviderApiKey } from "../src/keys.mjs";
import { normalizeOpenCodeTiers, opencodeProvider } from "../src/providers/opencode.mjs";
import { filterResolvedProvidersByModelIds, parseCliArgs, runCli } from "../src/cli.mjs";

function makeTempEnv() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "amk-cli-test-"));
  const copilotHome = path.join(root, ".copilot");
  const vscodeUser = path.join(root, "vscode-user");
  const env = {
    ...process.env,
    COPILOT_HOME: copilotHome,
    VSCODE_USER_DIR: vscodeUser,
  };
  delete env.COPILOT_PROVIDERS_CONFIG;
  delete env.OPENCODE_API_KEY;
  delete env.FREELLMAPI_API_KEY;
  delete env.FREELLMAPI_URL;
  delete env.FREELLMAPI_PORT;
  delete env.FREELLMAPI_CONFIG_PATH;
  return { root, copilotHome, vscodeUser, env };
}

test("paths resolve cleanly across Windows, macOS, and Linux", () => {
  assert.equal(getCopilotDir({ COPILOT_HOME: "/tmp/custom-cop" }), "/tmp/custom-cop");
  assert.equal(
    getCopilotProvidersPath({ COPILOT_HOME: "/tmp/custom-cop" }),
    path.join("/tmp/custom-cop", "providers.json")
  );
  assert.equal(
    getCopilotProvidersPath({ COPILOT_PROVIDERS_CONFIG: "/tmp/override.json" }),
    "/tmp/override.json"
  );

  assert.equal(
    getVSCodeUserDir("darwin", {}, "/Users/dev"),
    path.join("/Users/dev", "Library", "Application Support", "Code", "User")
  );
  assert.equal(
    getVSCodeUserDir("win32", { APPDATA: "C:\\Users\\dev\\AppData\\Roaming" }, "C:\\Users\\dev"),
    path.join("C:\\Users\\dev\\AppData\\Roaming", "Code", "User")
  );
  assert.equal(
    getVSCodeUserDir("linux", { XDG_CONFIG_HOME: "/home/dev/.xdg" }, "/home/dev"),
    path.join("/home/dev/.xdg", "Code", "User")
  );
  assert.equal(
    getVSCodeChatModelsPath("linux", { VSCODE_USER_DIR: "/custom/vsc" }, "/home/dev"),
    path.join("/custom/vsc", "chatLanguageModels.json")
  );
});

test("OpenCode generates paid catalog entries with model-specific protocol", async () => {
  assert.deepEqual(normalizeOpenCodeTiers(), ["payg"]);
  assert.deepEqual(normalizeOpenCodeTiers("go,free"), ["go", "free"]);
  assert.deepEqual(normalizeOpenCodeTiers("all"), ["go", "free", "payg"]);
  assert.throws(() => normalizeOpenCodeTiers("all,invalid"), /Invalid OpenCode tier/);
  const all = await opencodeProvider.resolve({ tiers: "all" });
  assert.deepEqual(all.groups.map(({ id }) => id), ["opencode-go", "opencode-payg"]);
  assert.match(all.groups[0].copilotHeaders["x-opencode-session"], /^ses_[a-f0-9]{32}$/);
  assert.notEqual(all.groups[0].copilotHeaders["x-opencode-session"], all.groups[0].vscodeHeaders["x-opencode-session"]);
  assert.equal(all.groups[1].copilotHeaders, null);
  assert.ok(all.groups[1].models.some((model) => model.apiType === "responses"));
  assert.ok(all.groups[1].models.some((model) => model.apiType === "messages"));
});

test("resolveProviderApiKey persists 0600 .key file and readSavedKey reads it back", async (t) => {
  const { root, env } = makeTempEnv();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const resolved = await resolveProviderApiKey(
    opencodeProvider,
    { key: "oc_sk_example_123", nonInteractive: true },
    env
  );
  assert.equal(resolved.apiKey, "oc_sk_example_123");
  assert.equal(resolved.source, "cli-flag");

  const keyPath = getKeyFilePath("opencode.key", env);
  assert.equal(fs.existsSync(keyPath), true);
  if (process.platform !== "win32") {
    assert.equal(fs.statSync(keyPath).mode & 0o777, 0o600);
  }
  assert.equal(readSavedKey("opencode", env), "oc_sk_example_123");
  assert.throws(() => readSavedKey("", env), /Specify the provider name/);
});

test("generated clients use correct protocols and preserve user settings", async (t) => {
  const { root, vscodeUser, copilotHome, env } = makeTempEnv();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const vsFile = path.join(vscodeUser, "chatLanguageModels.json");
  const cpFile = path.join(copilotHome, "providers.json");
  const key = "fixture";
  const ollama = { name: "Local Ollama", vendor: "customendpoint", models: [] };
  const previousCopilot = { customProperty: ["keep"], providers: [{ name: "manual" }], models: [{ provider: "manual", id: "x" }] };
  fs.mkdirSync(vscodeUser);
  fs.mkdirSync(copilotHome);
  fs.writeFileSync(vsFile, JSON.stringify([ollama]));
  fs.writeFileSync(cpFile, JSON.stringify(previousCopilot));
  await runCli(["init", "-p", "opencode", "--tiers", "payg", "--powerful", "--targets", "vscode,copilot-cli", "--key", key, "--yes"], env);
  const vscode = JSON.parse(fs.readFileSync(vsFile, "utf8"));
  const copilot = JSON.parse(fs.readFileSync(cpFile, "utf8"));
  assert.deepEqual(vscode[0], ollama);
  assert.deepEqual(copilot.customProperty, previousCopilot.customProperty);
  assert.deepEqual(copilot.models[0], previousCopilot.models[0]);
  const open = vscode[1];
  assert.equal(open.vendor, "customendpoint");
  assert.match(open.apiKey, /^\$\{input:/);
  const gpt = open.models.find((model) => model.id === "gpt-6.2-astra");
  assert.match(gpt.url, /\/openai\/v1\/responses$/);
  assert.equal(gpt.statefulResponses, false);
  const anthropic = copilot.providers.find((provider) => provider.type === "anthropic");
  assert.match(anthropic.baseUrl, /\/inference\/anthropic$/);
  assert.equal(anthropic.apiKey, key);
  assert.equal(anthropic.apiKeyCommand, undefined);
  assert.deepEqual(JSON.parse(fs.readFileSync(vsFile + "-pbai4devs.bak")), [ollama]);
  assert.deepEqual(JSON.parse(fs.readFileSync(cpFile + "-pbai4devs.bak")), previousCopilot);
});

test("model filters match exact IDs and reject unknown selections", async (t) => {
  const { root, copilotHome, env } = makeTempEnv();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const all = [await opencodeProvider.resolve({ tiers: "all" })];
  const justGo = filterResolvedProvidersByModelIds(all, "opencode-go/glm-5.3");
  assert.deepEqual(justGo[0].groups.map(({ id, models }) => [id, models[0].id]), [["opencode-go", "glm-5.3"]]);
  assert.throws(() => filterResolvedProvidersByModelIds(all, "glm-5.3,does-not-exist"), /does-not-exist/);
  await runCli(["copilot", "-p", "opencode", "--tiers", "go", "--models", "glm-5.3,kimi-k3", "-k", "fixture", "--yes"], env);
  const config = JSON.parse(fs.readFileSync(path.join(copilotHome, "providers.json"), "utf8"));
  assert.deepEqual(config.models.map(({ id }) => id), ["glm-5.3", "kimi-k3"]);
});

test("parseCliArgs and runCli configure targets non-interactively and support --dry-run", async (t) => {
  const { root, vscodeUser, copilotHome, env } = makeTempEnv();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const parsed = parseCliArgs([
    "copilot",
    "-p",
    "opencode,freellmapi",
    "--tiers",
    "free",
    "--port",
    "31416",
    "--freellmapi-mode",
    "auto",
    "--models",
    "hungerg-free,auto",
    "--dry-run",
  ]);
  assert.equal(parsed.command, "copilot");
  assert.equal(parsed.targets, "copilot-cli");
  assert.equal(parsed.port, "31416");
  assert.equal(parsed.freellmapiMode, "auto");
  assert.equal(parsed.models, "hungerg-free,auto");
  assert.equal(parsed.dryRun, true);
  assert.throws(() => parseCliArgs(["--unknown-flag"]), /Unknown option/);

  const dryResults = await runCli(
    ["init", "-p", "opencode", "--tiers", "payg", "-t", "vscode,copilot-cli", "-k", "oc_dry", "--dry-run", "--yes"],
    env
  );
  assert.equal(dryResults.length, 2);
  assert.equal(dryResults[0].dryRun, true);
  assert.equal(fs.existsSync(path.join(vscodeUser, "chatLanguageModels.json")), false);
  assert.equal(fs.existsSync(path.join(copilotHome, "opencode.key")), false);

  await runCli(
    ["init", "-p", "opencode", "--tiers", "payg", "-t", "vscode,copilot-cli", "-k", "oc_real_123", "--no-default-model", "--yes"],
    env
  );
  assert.equal(fs.existsSync(path.join(vscodeUser, "chatLanguageModels.json")), true);
  assert.equal(fs.existsSync(path.join(copilotHome, "providers.json")), true);
  assert.equal(readSavedKey("opencode", env), "oc_real_123");

  const cliOutput = execFileSync(process.execPath, ["src/agentmodelkit.mjs", "list"], {
    encoding: "utf8",
    env,
  });
  assert.match(cliOutput, /opencode/);
  assert.match(cliOutput, /freellmapi/);

  const doctorOutput = execFileSync(process.execPath, ["src/agentmodelkit.mjs", "doctor"], {
    encoding: "utf8",
    env,
  });
  assert.match(doctorOutput, /AgentModelKit Doctor/);
  assert.match(doctorOutput, /Detected FreeLLMAPI URL/);
  assert.match(doctorOutput, /opencode.*OK/);
});

test("provider commands accept a client alias and reject competing selections", () => {
  assert.deepEqual(parseCliArgs(["opencode", "vscode"]), {
    command: "opencode", providerFiles: [], positional: [], providers: "opencode", targets: "vscode",
  });
  assert.equal(parseCliArgs(["freellmapi", "copilot", "--connection", "local"]).targets, "copilot");
  assert.equal(parseCliArgs(["freellmapi", "--targets", "all"]).targets, "all");
  assert.equal(parseCliArgs(["opencode", "vscode", "copilot"]).targets, "vscode,copilot");
  assert.equal(parseCliArgs(["freellmapi", "opencode,vscode", "copilot"]).targets, "opencode,vscode,copilot");
  assert.throws(() => parseCliArgs(["opencode", "vscode", "--targets", "copilot"]), /either positional clients or --targets/);
  assert.throws(() => parseCliArgs(["freellmapi", "--providers", "opencode"]), /already selects/);
});

test("named OpenCode setup authenticates VS Code and Copilot without replacing unrelated settings", async (t) => {
  const { root, env, vscodeUser, copilotHome } = makeTempEnv();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const auth = "opencode-fixture-key";
  const vsFile = path.join(vscodeUser, "chatLanguageModels.json");
  const cpFile = path.join(copilotHome, "providers.json");
  const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
  await assert.rejects(runCli(["opencode", "vscode", "--yes"], env), /Missing API key/);
  await runCli(["opencode", "vscode", "--yes", "--dry-run"], env);
  assert.deepEqual(fs.readdirSync(root), []);

  await runCli(["opencode", "vscode", "--tiers", "all", "--yes"], { ...env, OPENCODE_API_KEY: auth });
  const blocks = readJson(vsFile);
  assert.equal(blocks.length, 2);
  assert.equal(fs.existsSync(cpFile), false);
  for (const group of blocks) {
    assert.equal(group.apiKey, undefined);
    for (const model of group.models) {
      assert.equal(new URL(model.url).hostname, "opencode.ai");
      assert.equal(model.requestHeaders.Authorization, model.apiType === "messages" ? undefined : `Bearer ${auth}`);
      assert.equal(model.requestHeaders["x-api-key"], model.apiType === "messages" ? auth : undefined);
      if (group.name === "OpenCode Go") assert.match(model.requestHeaders["x-opencode-session"], /^ses_/);
    }
  }
  assert.equal(fs.readFileSync(`${vsFile}.agentmodelkit.json`, "utf8").includes(auth), false);
  if (process.platform !== "win32") assert.equal(fs.statSync(vsFile).mode & 0o777, 0o600);

  await runCli(["opencode", "copilot", "--tiers", "payg", "--yes"], env);
  assert.ok(readJson(cpFile).providers.every((provider) => provider.apiKey === auth));
  assert.deepEqual(readJson(vsFile), blocks);

  await runCli(["add", "--providers", "opencode", "--targets", "vscode", "--tiers", "all", "--yes"], env);
  assert.deepEqual(readJson(vsFile), blocks);
});

test("one provider command applies two explicitly selected clients and keeps the third untouched", async (t) => {
  const { root, env, vscodeUser, copilotHome } = makeTempEnv();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const results = await runCli([
    "opencode", "vscode", "copilot", "--tiers", "payg", "--models", "gpt-6.2-sol", "--yes",
  ], { ...env, OPENCODE_API_KEY: "fixture-multi-client" });
  assert.deepEqual(results.map(({ targetId }) => targetId), ["vscode", "copilot-cli"]);
  assert.ok(fs.existsSync(path.join(vscodeUser, "chatLanguageModels.json")));
  assert.ok(fs.existsSync(path.join(copilotHome, "providers.json")));
  assert.deepEqual(fs.readdirSync(root).sort(), [".copilot", "vscode-user"]);
});

test("the provider wizard marks two clients independently with Space", { timeout: 10000 }, async (t) => {
  const { root, env, vscodeUser, copilotHome } = makeTempEnv();
  const cli = pathToFileURL(path.resolve("src/cli.mjs")).href;
  const entry = `
    import { runCli } from ${JSON.stringify(cli)};
    Object.assign(process.stdin, {
      isTTY: true, isRaw: false, setRawMode(mode) { this.isRaw = mode; },
    });
    process.stdout.isTTY = true;
    await runCli(process.argv.slice(1));
  `;
  const child = spawn(process.execPath, [
    "--input-type=module", "--eval", entry, "--",
    "freellmapi", "--url", "http://127.0.0.1:3001/v1",
  ], { cwd: root, env: { ...env, FREELLMAPI_API_KEY: "fixture-interactive" } });
  t.after(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    fs.rmSync(root, { recursive: true, force: true });
  });
  let transcript = "";
  let errorOutput = "";
  let responded = false;
  child.stdout.on("data", (chunk) => {
    transcript += chunk;
    if (!responded && transcript.includes("Select one or more clients")) {
      responded = true;
      child.stdin.end("\x1b[B \x1b[B \r");
    }
  });
  child.stderr.on("data", (chunk) => { errorOutput += chunk; });
  const status = await new Promise((resolve, reject) => {
    child.once("close", resolve);
    child.once("error", reject);
  });
  assert.equal(status, 0, errorOutput);
  assert.match(transcript, /0\/3 selected/);
  assert.match(transcript, /2\/3 selected/);
  assert.match(transcript, /\[vscode\] updated/);
  assert.match(transcript, /\[copilot-cli\] updated/);
  assert.ok(fs.existsSync(path.join(vscodeUser, "chatLanguageModels.json")));
  assert.ok(fs.existsSync(path.join(copilotHome, "providers.json")));
  assert.equal(fs.existsSync(path.join(root, ".opencode")), false);
});
