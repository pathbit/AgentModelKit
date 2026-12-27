import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

import {
  findProgram,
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
  // A zero-width space or a control character copied with the key can never be sent in a request header.
  for (const key of ["oc_sk_pasted\u200b", "oc_sk\u0001pasted", "oc_sk_cha\u0432e"]) {
    await assert.rejects(resolveProviderApiKey(opencodeProvider, { key, nonInteractive: true }, env),
      (error) => /^Invalid API key for 'opencode': /.test(error.message) && !error.message.includes("oc_sk"));
  }
  assert.equal(readSavedKey("opencode", env), "oc_sk_example_123");
});

test("--key-file and --provider-file follow a link to the file", { skip: process.platform === "win32" }, async (t) => {
  const { root, env } = makeTempEnv();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  // Container secrets are mounted as a link into a data directory.
  const secrets = path.join(root, "secrets");
  fs.mkdirSync(path.join(secrets, "..data"), { recursive: true });
  fs.writeFileSync(path.join(secrets, "..data", "opencode"), "fixture-linked-key\n", { mode: 0o600 });
  fs.symlinkSync(path.join("..data", "opencode"), path.join(secrets, "opencode"));
  const read = (keyFile) => resolveProviderApiKey(opencodeProvider, { keyFile, noSaveKey: true, nonInteractive: true }, env);
  assert.equal((await read(path.join(secrets, "opencode"))).apiKey, "fixture-linked-key");
  fs.symlinkSync(path.join(root, "absent"), path.join(root, "dangling"));
  await assert.rejects(read(path.join(root, "dangling")), /Expected a regular file/);
  const manifest = path.join(root, "provider.json");
  fs.copyFileSync("examples/provider.local.example.json", manifest);
  fs.symlinkSync(manifest, path.join(root, "linked.json"));
  const [result] = await runCli(["add", "--provider-file", path.join(root, "linked.json"), "--targets", "copilot", "--dry-run"], env);
  assert.ok(result.modelCount > 0);
  assert.equal(fs.existsSync(path.join(root, ".copilot")), false);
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

test("doctor reports a FreeLLMAPI URL as detected only when a server answered there", async (t) => {
  const { root, env } = makeTempEnv();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const { fetch } = globalThis;
  const { log } = console;
  t.after(() => { globalThis.fetch = fetch; });
  let answering = null;
  globalThis.fetch = async (url) => {
    if (url === answering) return new Response(null, { status: 401 });
    throw new TypeError("fetch failed");
  };
  const doctor = async (extra = {}) => {
    const lines = [];
    console.log = (line) => lines.push(line);
    try {
      // An empty PATH keeps doctor from running any program of this machine.
      await runCli(["doctor"], { ...env, PATH: "", FREELLMAPI_BASE_URL: "", FREELLMAPI_CONFIG_PATH: path.join(root, "none"), ...extra });
    } finally {
      console.log = log;
    }
    return lines.find((line) => line.includes("FreeLLMAPI URL"));
  };

  assert.equal(await doctor(), "Detected FreeLLMAPI URL: none (nothing answered; the default is http://localhost:3001/v1)");
  assert.equal(await doctor({ FREELLMAPI_PORT: "4999" }), "Detected FreeLLMAPI URL: none (nothing answered; the default is http://localhost:4999/v1)");
  answering = "http://127.0.0.1:4999/v1/models";
  assert.equal(await doctor({ FREELLMAPI_PORT: "4999" }), "Detected FreeLLMAPI URL: http://127.0.0.1:4999/v1");
  assert.equal(await doctor({ FREELLMAPI_URL: "https://llm.example.com/v1" }),
    "Detected FreeLLMAPI URL: https://llm.example.com/v1 (from the environment, not checked)");
  assert.equal(await doctor({ FREELLMAPI_URL: "https://llm.example.com/v1/t/EXAMPLE_TOKEN" }),
    "Detected FreeLLMAPI URL: agent URL (hidden) (from the environment, not checked)");
});

test("a value joined to an option is refused without repeating the value", () => {
  for (const [arg, name] of [["--key=fixture-secret", "--key"], ["-kfixture-secret", "-k"], ["--bogus=fixture-secret", "--bogus"]]) {
    assert.throws(() => parseCliArgs(["init", arg]),
      (error) => error.message.includes(name) && !error.message.includes("fixture-secret"), arg);
  }
  assert.throws(() => parseCliArgs(["init", "--key=fixture-secret"]), /^Error: Provide the value for --key after a space\.$/);
  assert.throws(() => parseCliArgs(["init", "--dry-run=yes"]), /^Error: --dry-run takes no value\.$/);
  assert.throws(() => parseCliArgs(["init", "--bogus"]), /^Error: Unknown option: --bogus$/);
  assert.throws(() => parseCliArgs(["init", "-x"]), /^Error: Unknown option: -x$/);
  assert.throws(() => parseCliArgs(["init", "-help"]), /^Error: Unknown option: -help$/);
});

test("options can come before the command", async () => {
  assert.equal(parseCliArgs(["--yes", "init", "--providers", "opencode"]).command, "init");
  const provider = parseCliArgs(["--dry-run", "-y", "OpenCode", "vscode", "copilot"]);
  assert.deepEqual([provider.command, provider.providers, provider.targets], ["opencode", "opencode", "vscode,copilot"]);
  const restore = parseCliArgs(["--dry-run", "restore", "opencode"]);
  assert.deepEqual([restore.command, restore.positional], ["restore", ["opencode"]]);
  assert.deepEqual(parseCliArgs(["key", "list"]).positional, ["list"]);
  await assert.rejects(runCli(["--yes", "bogus"]), /^Error: Unexpected argument: bogus$/);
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

test("catalog list reads the selected source and names an invalid one", async (t) => {
  const { root, env } = makeTempEnv();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const catalogEnv = { ...env, AGENTMODELKIT_CATALOG_DIR: path.join(root, "catalogs") };
  const lines = [];
  const log = console.log;
  console.log = (line) => lines.push(line);
  try {
    await runCli(["catalog", "list", "--source", "freellmapi"], catalogEnv);
  } finally {
    console.log = log;
  }
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^FreeLLMAPI \(/);
  await assert.rejects(
    runCli(["catalog", "list", "--source", "nope"], catalogEnv),
    /Invalid source\. Use opencode, freellmapi or all\./,
  );
  await assert.rejects(runCli(["catalog", "list", "extra"], catalogEnv), /See catalog --help\./);
});

test("a cache that is valid JSON without the catalog lists asks for catalog update", async (t) => {
  const { root, env } = makeTempEnv();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const cache = { ...env, AGENTMODELKIT_CATALOG_DIR: path.join(root, "catalogs") };
  fs.mkdirSync(cache.AGENTMODELKIT_CATALOG_DIR);
  const invalid = /^Error: Invalid cache in .*catalogs\. Run catalog update\.$/;
  for (const [file, content, args] of [
    ["opencode-catalog.json", "{}", ["catalog", "list", "--source", "opencode"]],
    ["opencode-catalog.json", '{"groups":{"opencode-go":[]}}', ["init", "--providers", "opencode", "--dry-run", "--yes"]],
    ["freellmapi-catalog.json", '{"models":[]}', ["catalog", "list", "--source", "freellmapi"]],
    ["freellmapi-catalog.json", "null", ["init", "--url", "http://127.0.0.1:3001/v1", "--dry-run", "--yes"]],
  ]) {
    fs.writeFileSync(path.join(cache.AGENTMODELKIT_CATALOG_DIR, file), content);
    await assert.rejects(runCli([...args, ...(args[0] === "init" ? ["--project-dir", root] : [])], cache), invalid, `${file} ${content}`);
    fs.rmSync(path.join(cache.AGENTMODELKIT_CATALOG_DIR, file));
  }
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

test("doctor runs only programs from absolute PATH folders, never one planted in the project", (t) => {
  const { root, env } = makeTempEnv();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  const tools = path.join(root, "tools");
  const marker = path.join(root, "planted program ran");
  fs.mkdirSync(project);
  fs.mkdirSync(tools);
  const program = (folder, name, version, record) => {
    if (process.platform === "win32") {
      fs.writeFileSync(path.join(folder, `${name}.cmd`), `@${record ? `type nul > "${record}"` : "rem"}\r\n@echo ${version}\r\n`);
    } else {
      fs.writeFileSync(path.join(folder, name), `#!/bin/sh\n${record ? `: > '${record}'\n` : ""}echo ${version}\n`, { mode: 0o755 });
    }
  };
  program(project, "copilot", "planted", marker);
  program(project, "opencode", "planted", marker);
  program(tools, "code", "1.2.3-test");
  for (const key of Object.keys(env)) if (key.toUpperCase() === "PATH") delete env[key];
  env.PATH = [".", "", tools].join(path.delimiter);

  const cli = path.resolve("src/agentmodelkit.mjs");
  const output = execFileSync(process.execPath, [cli, "doctor"], { cwd: project, env, encoding: "utf8" });
  assert.match(output, /^GitHub Copilot CLI: not found on PATH$/m);
  assert.match(output, /^VS Code CLI: 1\.2\.3-test$/m);
  assert.match(output, /^OpenCode CLI: not found on PATH$/m);
  assert.equal(fs.existsSync(marker), false);
});

test("doctor says when a program it found does not give its version", (t) => {
  const { root, env } = makeTempEnv();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const windows = process.platform === "win32";
  // copilot prints nothing, code ends with an error, and opencode takes longer than doctor waits.
  // PATH holds only this folder, so ping is named by its own path.
  const scripts = windows
    ? {
      copilot: "@rem\r\n",
      code: "@exit /b 1\r\n",
      // The ping outlives the doctor's wait, so it must not keep this folder as its working directory.
      opencode: "@cd /d \"%SystemRoot%\"\r\n@\"%SystemRoot%\\System32\\ping.exe\" -n 7 127.0.0.1 >nul\r\n@echo 9.9.9\r\n",
    }
    : { copilot: "#!/bin/sh\nexit 0\n", code: "#!/bin/sh\nexit 1\n", opencode: "#!/bin/sh\nexec /bin/sleep 6\n" };
  const program = (name) => path.join(root, windows ? `${name}.cmd` : name);
  for (const [name, script] of Object.entries(scripts)) fs.writeFileSync(program(name), script, { mode: 0o755 });
  for (const key of Object.keys(env)) if (key.toUpperCase() === "PATH") delete env[key];
  env.PATH = root;
  env.FREELLMAPI_URL = "http://127.0.0.1:9/v1";

  const cli = path.resolve("src/agentmodelkit.mjs");
  const output = execFileSync(process.execPath, [cli, "doctor"], { cwd: root, env, encoding: "utf8" }).split(/\r?\n/);
  assert.deepEqual(output.filter((line) => / CLI: /.test(line)), [
    `GitHub Copilot CLI: found at ${program("copilot")}, but its version could not be read`,
    `VS Code CLI: found at ${program("code")}, but its version could not be read`,
    `OpenCode CLI: found at ${program("opencode")}, but its version could not be read`,
  ]);
});

test("a provider file that does not exist is reported as not found", async (t) => {
  const { root, env } = makeTempEnv();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const file of [path.join(root, "absent.json"), path.join(root, "absent folder", "absent.json")]) {
    await assert.rejects(runCli(["add", "--provider-file", file, "--targets", "vscode", "--yes"], env),
      { message: `Provider file not found: ${file}` });
  }
  assert.deepEqual(fs.readdirSync(root), []);
});

test("on Windows a program is found by its PATHEXT names, in absolute PATH folders only", (t) => {
  const tools = fs.mkdtempSync(path.join(os.tmpdir(), "amk-path-"));
  t.after(() => fs.rmSync(tools, { recursive: true, force: true }));
  fs.writeFileSync(path.join(tools, "code.cmd"), "");
  fs.writeFileSync(path.join(tools, "code"), "a shell script that Windows cannot run");
  const env = { Path: [".", "", `"${tools}"`].join(";"), PathExt: ".EXE;.CMD" };
  assert.equal(findProgram("code", env, "win32"), path.join(tools, "code.cmd"));
  assert.equal(findProgram("opencode", env, "win32"), null);
  assert.equal(findProgram("code.cmd", { PATH: "." }, "win32"), null);
});

test("a key sent over plain HTTP to another machine is warned about", async (t) => {
  const { root, env } = makeTempEnv();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const manifest = path.join(root, "provider.json");
  const custom = (baseUrl, requiresKey = true) => {
    fs.writeFileSync(manifest, JSON.stringify({
      id: "custom-lan", baseUrl, requiresKey, models: [{ id: "m1", maxInputTokens: 1000, maxOutputTokens: 100 }],
    }));
    return ["add", "--provider-file", manifest, "--targets", "vscode"];
  };
  const freellmapi = (url) => ["freellmapi", "vscode", "--connection", "local", "--url", url];
  const warned = async (args) => {
    const warnings = [];
    const warn = console.warn;
    console.warn = (line) => warnings.push(line);
    try {
      await runCli([...args, "--dry-run", "--yes"], env);
    } finally {
      console.warn = warn;
    }
    return warnings.filter((line) => line.includes("plain HTTP"));
  };

  const [line] = await warned(freellmapi("http://192.0.2.10:3001/v1/t/FAKE_TOKEN_1"));
  assert.match(line, /FreeLLMAPI uses plain HTTP to 192\.0\.2\.10:3001, so its API key travels unencrypted/);
  assert.doesNotMatch(line, /FAKE_TOKEN_1/);
  assert.equal((await warned(custom("http://models.example.com/v1"))).length, 1);
  for (const args of [
    freellmapi("http://127.0.0.1:3001/v1"), freellmapi("http://localhost:3001/v1"), freellmapi("http://[::1]:3001/v1"),
    freellmapi("https://models.example.com/v1"), custom("http://models.example.com/v1", false), custom("http://api.localhost/v1"),
  ]) assert.deepEqual(await warned(args), [], args.join(" "));
});
