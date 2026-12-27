import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { runCli } from "../src/cli.mjs";
import { commitWrites, jsonWrite, readSnapshot } from "../src/utils/json.mjs";
import { refreshCatalogs } from "../src/catalogs/index.mjs";
import { fetchModelRows } from "../src/catalogs/opencode.mjs";

function profiles(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "amk-lifecycle-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const env = {
    COPILOT_HOME: path.join(root, "copilot"),
    VSCODE_USER_DIR: path.join(root, "vscode"),
    AGENTMODELKIT_CATALOG_DIR: path.join(root, "catalog"),
  };
  return {
    root, env, vs: path.join(env.VSCODE_USER_DIR, "chatLanguageModels.json"),
    cp: path.join(env.COPILOT_HOME, "providers.json"), settings: path.join(env.COPILOT_HOME, "settings.json"),
  };
}

function read(file) { return JSON.parse(fs.readFileSync(file)); }
function write(file, data) { fs.writeFileSync(file, JSON.stringify(data)); }
async function listen(t, responder) {
  const server = http.createServer(responder);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.closeAllConnections?.();
    return new Promise((resolve) => server.close(resolve));
  });
  return `http://127.0.0.1:${server.address().port}/v1`;
}

function setupArgs(...suffix) {
  return ["add", "--targets", "vscode,copilot-cli", "-p", "opencode", "--tiers", "payg", "--key", "fixture", "--yes", ...suffix];
}

test("backup copies an explicit MiMo config without changing the file or its first backup", async (t) => {
  const { root, env } = profiles(t);
  const file = path.join(fs.realpathSync.native(root), "mimocode.jsonc");
  const first = file + "-pbai4devs.bak";
  const original = Buffer.from('{\r\n  // MiMo uses JSONC\r\n  "model": "example/original",\r\n}\r\n');
  fs.writeFileSync(file, original);

  await assert.rejects(runCli(["backup", first, "--apply"], env), /Configuration file not found/);
  await assert.rejects(runCli(["backup", file, "--apply", "--dry-run"], env), /Use backup/);
  assert.equal((await runCli(["backup", file], env)).backupPath, null);
  assert.equal(fs.existsSync(first), false);
  assert.equal((await runCli(["backup", file, "--apply"], env)).backupPath, first);
  assert.deepEqual(fs.readFileSync(first), original);
  assert.deepEqual(fs.readFileSync(file), original);
  if (process.platform !== "win32") assert.equal(fs.statSync(first).mode & 0o077, 0);

  const edited = Buffer.from('{"model":"example/updated"}\n');
  fs.writeFileSync(file, edited);
  const next = (await runCli(["backup", file, "--apply"], env)).backupPath;
  assert.match(path.basename(next), /^mimocode\.jsonc\.[0-9a-f-]{36}-pbai4devs\.bak$/);
  assert.deepEqual(fs.readFileSync(next), edited);
  assert.deepEqual(fs.readFileSync(file), edited);
  assert.deepEqual(fs.readFileSync(first), original);
});

test("incremental add, replacement, default model, backups and no-op retry", async (t) => {
  const { env, vs, cp, settings } = profiles(t);
  await runCli(setupArgs("--models", "glm-5.3"), env);
  const group = read(vs);
  group[0].apiKey = "${input:chat.lm.secret.from-ui}";
  write(vs, group);
  const firstVs = fs.readFileSync(vs);
  const firstCp = fs.readFileSync(cp);
  await runCli(setupArgs("--models", "gpt-6.2-sol", "--default-model", "gpt-6.2-sol"), env);
  assert.deepEqual(fs.readFileSync(vs + "-pbai4devs.bak"), firstVs);
  assert.deepEqual(fs.readFileSync(cp + "-pbai4devs.bak"), firstCp);
  assert.deepEqual(read(vs)[0].models.map(({ id }) => id), ["glm-5.3", "gpt-6.2-sol"]);
  assert.equal(read(vs)[0].apiKey, "${input:chat.lm.secret.from-ui}");
  assert.deepEqual(read(cp).models.map(({ id }) => id), ["glm-5.3", "gpt-6.2-sol"]);
  assert.deepEqual(read(settings), { model: "opencode-payg-responses/gpt-6.2-sol" });

  const bytesBefore = fs.readFileSync(cp);
  const retry = await runCli(setupArgs("--models", "gpt-6.2-sol"), env);
  assert.ok(retry.every(({ changed }) => !changed));
  assert.deepEqual(fs.readFileSync(cp), bytesBefore);

  const replaced = await runCli(setupArgs("--replace", "--models", "glm-5.3"), env);
  assert.ok(replaced.every(({ removed }) => removed.some((item) => item.endsWith("/gpt-6.2-sol"))));
  assert.deepEqual(fs.readFileSync(cp + "-pbai4devs.bak"), firstCp);
  assert.match(path.basename(replaced[1].backupPath), /^providers\.json\.[0-9a-f-]{36}-pbai4devs\.bak$/);
  assert.deepEqual(fs.readFileSync(replaced[1].backupPath), bytesBefore);
  assert.deepEqual(read(settings), {});
});

test("VS Code retains custom headers for the same endpoint and rotates authentication", async (t) => {
  const { env, vs } = profiles(t);
  const configure = (port, key) => runCli([
    "freellmapi", "vscode", "--url", `http://127.0.0.1:${port}/v1`, "--key", key, "--yes",
  ], env);
  await configure(3001, "old-key");
  const groups = read(vs);
  groups[0].apiKey = "${input:chat.lm.secret.from-ui}";
  groups[0].models[0].requestHeaders = { authorization: "Bearer old-key", "X-Team-Router": "fixture-${apiKey}" };
  write(vs, groups);

  await configure(3001, "new-key");
  assert.deepEqual(read(vs)[0].models[0].requestHeaders, {
    "X-Team-Router": "fixture-${apiKey}", Authorization: "Bearer new-key",
  });

  assert.equal(read(vs)[0].apiKey, "${input:chat.lm.secret.from-ui}");

  await configure(3002, "next-endpoint-key");
  assert.deepEqual(read(vs)[0].models[0].requestHeaders, { Authorization: "Bearer next-endpoint-key" });
  assert.equal(read(vs)[0].apiKey, undefined);
});

test("preflight failures preserve both clients and any existing key", async (t) => {
  const { env, vs, cp } = profiles(t);
  await runCli(setupArgs("--models", "glm-5.3"), env);
  const vsBefore = fs.readFileSync(vs);
  const key = path.join(env.COPILOT_HOME, "opencode.key");
  const keyBefore = fs.readFileSync(key);
  fs.writeFileSync(cp, "[bad JSON");
  const alternative = ["add", "--targets", "vscode,copilot-cli", "-p", "opencode", "--key", "replacement", "--models", "gpt-6.2-sol", "--yes"];
  await assert.rejects(runCli(alternative, env), /Invalid JSON/);
  assert.deepEqual(fs.readFileSync(vs), vsBefore);
  assert.deepEqual(fs.readFileSync(key), keyBefore);
  assert.equal(fs.existsSync(vs + "-pbai4devs.bak"), false);
  assert.equal(fs.existsSync(key + "-pbai4devs.bak"), false);
  assert.equal(fs.readFileSync(cp, "utf8"), "[bad JSON");
  await assert.rejects(runCli(["add", "-p", "opencode", "--tiers", "free", "--yes"], env), /restricted/);
  await assert.rejects(runCli(["add", "--key"], env), /Provide a value/);
});

test("prune FreeLLMAPI uses full availability and preserves manual rows and exhausted models", async (t) => {
  const { env, vs, cp } = profiles(t);
  let mode = "ready";
  const seen = [];
  const baseUrl = await listen(t, (req, res) => {
    seen.push([req.url, req.headers.authorization]);
    res.setHeader("Content-Type", "application/json");
    if (mode === "failure") return res.writeHead(503).end();
    if (mode === "partial") return res.end(JSON.stringify({ data: [{ id: "auto" }], has_more: true }));
    const data = [
      { id: "auto", type: "chat" },
      { id: "vendor/exhausted", execution_status: mode === "ready" ? "ready" : "exhausted" },
      ...(mode === "ready" ? [{ id: "vendor/retired", execution_status: "ready" }] : []),
    ];
    res.end(JSON.stringify({ data }));
  });

  const args = ["--targets", "vscode,copilot-cli", "-p", "freellmapi", "--url", baseUrl, "--key", "fake"];
  await runCli(["add", ...args, "--freellmapi-mode", "ready", "--models", "auto,vendor/exhausted,vendor/retired", "--yes"], env);
  const vc = read(vs);
  vc[0].models.push({ id: "manual", url: baseUrl + "/chat/completions" });
  write(vs, vc);
  const cc = read(cp);
  cc.models.push({ id: "manual", provider: "freellmapi" });
  write(cp, cc);

  mode = "current";
  const beforeVs = fs.readFileSync(vs);
  const beforeCp = fs.readFileSync(cp);
  const preview = await runCli(["prune", ...args], env);
  assert.ok(preview.every(({ dryRun, removed }) => dryRun && removed.length === 1 && removed[0].endsWith("/vendor/retired")));
  assert.deepEqual(fs.readFileSync(vs), beforeVs);
  assert.deepEqual(fs.readFileSync(cp), beforeCp);
  assert.ok(seen.some(([url, auth]) => url === "/v1/models?execution_status=ready" && auth === "Bearer fake"));
  assert.ok(seen.some(([url, auth]) => url === "/v1/models" && auth === "Bearer fake"));
  for (mode of ["failure", "partial"]) {
    await assert.rejects(runCli(["prune", ...args, "--apply"], env), /HTTP 503|incomplete/);
    assert.deepEqual(fs.readFileSync(vs), beforeVs);
    assert.deepEqual(fs.readFileSync(cp), beforeCp);
  }
  mode = "current";
  await runCli(["prune", ...args, "--apply"], env);
  assert.deepEqual(fs.readFileSync(vs + "-pbai4devs.bak"), beforeVs);
  assert.deepEqual(fs.readFileSync(cp + "-pbai4devs.bak"), beforeCp);
  assert.deepEqual(read(vs)[0].models.map(({ id }) => id), ["auto", "vendor/exhausted", "manual"]);
  assert.deepEqual(read(cp).models.map(({ id }) => id), ["auto", "vendor/exhausted", "manual"]);
});

test("manual provider supports opt-in curation and same-origin availability", async (t) => {
  const { root, env, cp } = profiles(t);
  const url = await listen(t, (_, res) => res.end(JSON.stringify({ data: [{ id: "vendor/large" }] })));
  const file = path.join(root, "manifest.json");
  const model = (id) => ({ id, maxInputTokens: 2048, maxOutputTokens: 512 });
  const config = {
    id: "custom-test", requiresKey: false, baseUrl: url, modelsUrl: `${url}/models`,
    models: [model("vendor/large"), model("vendor/old")], powerfulIds: ["vendor/large"],
  };
  write(file, config);
  await runCli(["add", "--targets", "vscode,copilot-cli", "--provider-file", file, "--powerful", "--yes"], env);
  assert.deepEqual(read(cp).models.map(({ id }) => id), ["vendor/large"]);
  await runCli(["add", "--targets", "vscode,copilot-cli", "--provider-file", file, "--models", "custom-test/vendor/old", "--yes"], env);
  assert.deepEqual(read(cp).models.map(({ id }) => id), ["vendor/large", "vendor/old"]);
  await runCli(["prune", "--targets", "vscode,copilot-cli", "--provider-file", file, "--apply"], env);
  assert.deepEqual(read(cp).models.map(({ id }) => id), ["vendor/large"]);
  write(file, { ...config, modelsUrl: "https://example.com/models" });
  await assert.rejects(runCli(["add", "--targets", "vscode,copilot-cli", "--provider-file", file, "--yes"], env), /same origin/);
});

test("a model list that prefixes IDs with models/, as Google's does, keeps the manifest's IDs", async (t) => {
  const { root, env } = profiles(t);
  const listed = ["models/gemini-flash-lite-latest", "models/gemini-3-pro"];
  const url = await listen(t, (_, res) => res.end(JSON.stringify({ data: listed.map((id) => ({ id })) })));
  const file = path.join(root, "manifest.json");
  const model = (id) => ({ id, maxInputTokens: 2048, maxOutputTokens: 512 });
  // Written without the prefix, with it, and one that the list does not have.
  const models = ["gemini-flash-lite-latest", "models/gemini-3-pro", "gemini-gone"];
  write(file, { id: "custom-gemini", requiresKey: false, baseUrl: url, modelsUrl: `${url}/models`, models: models.map(model) });
  const args = ["--project-dir", root, "--provider-file", file];
  const kept = () => Object.keys(read(path.join(root, ".opencode", "opencode.json")).providers["agentmodelkit-custom-gemini"].models);

  await runCli(["add", ...args, "--live", "--yes"], env);
  assert.deepEqual(kept(), models.slice(0, 2));
  await runCli(["add", ...args, "--yes"], env);
  const [preview] = await runCli(["prune", ...args], env);
  assert.deepEqual(preview.removed, ["agentmodelkit-custom-gemini/gemini-gone"]);
  await runCli(["prune", ...args, "--apply"], env);
  assert.deepEqual(kept(), models.slice(0, 2));
});

test("OpenCode lists the kit's providers apart from its own", async (t) => {
  const { root, env } = profiles(t);
  const manifest = path.join(root, "provider.json");
  write(manifest, {
    id: "custom-lan", requiresKey: false, baseUrl: "http://127.0.0.1:9/v1",
    models: [{ id: "m1", maxInputTokens: 1024, maxOutputTokens: 128 }],
  });
  await runCli(["add", "--project-dir", root, "--provider-file", manifest, "--yes"], env);
  await runCli(["add", "--project-dir", root, "-p", "opencode", "--tiers", "go", "--yes"], env);
  const names = Object.values(read(path.join(root, ".opencode", "opencode.json")).providers).map(({ name }) => name);
  // OpenCode has a provider of its own called "OpenCode Go".
  assert.deepEqual([...new Set(names)].sort(), ["AgentModelKit: OpenCode Go", "AgentModelKit: custom-lan"]);
});

test("a config with comments or trailing commas is left alone, and the error says why", async (t) => {
  const { root, env } = profiles(t);
  const file = path.join(root, ".opencode", "opencode.json");
  fs.mkdirSync(path.dirname(file));
  const written = '{ // kept by hand\n  "model": "manual/keep",\n}\n';
  fs.writeFileSync(file, written);
  await assert.rejects(runCli(["add", "--project-dir", root, "-p", "opencode", "--models", "glm-5.3", "--yes"], env),
    /Invalid JSON in .+opencode\.json\. AgentModelKit reads strict JSON, without comments or trailing commas\./);
  assert.equal(fs.readFileSync(file, "utf8"), written);
});

test("writes reject stale snapshots and active per-file locks before applying any changes", (t) => {
  const { root } = profiles(t);
  const a = path.join(root, "a.json");
  const b = path.join(root, "b.json");
  write(a, { keep: 1 });
  write(b, { keep: 2 });
  const plans = [a, b].map((file) => jsonWrite(readSnapshot(file), { newValue: 1 }));
  fs.writeFileSync(b + ".agentmodelkit.lock", "");
  // A lock left by a run that was killed stays for ever, so the message names the file to delete.
  assert.throws(() => commitWrites(plans), (error) => error.message.startsWith(`File busy: ${b}.`) &&
    error.message.endsWith(`delete ${fs.realpathSync.native(root)}${path.sep}b.json.agentmodelkit.lock and run again.`));
  assert.deepEqual(read(a), { keep: 1 });
  assert.ok(fs.existsSync(b + ".agentmodelkit.lock"));
  fs.unlinkSync(b + ".agentmodelkit.lock");
  write(b, { external: 2 });
  assert.throws(() => commitWrites(plans), /File changed/);
  assert.deepEqual(read(a), { keep: 1 });
  assert.deepEqual(read(b), { external: 2 });
  assert.equal(fs.existsSync(a + "-pbai4devs.bak"), false);
});

test("cache refresh refuses unsigned FreeLLMAPI and incomplete OpenCode payloads", async (t) => {
  const { env } = profiles(t);
  const dir = env.AGENTMODELKIT_CATALOG_DIR;
  await assert.rejects(refreshCatalogs({
    dir, source: "freellmapi", fetchImpl: async () => new Response(JSON.stringify({ models: [] })),
  }), /Invalid signature/);
  await assert.rejects(refreshCatalogs({
    dir, source: "opencode", fetchImpl: async () => new Response(JSON.stringify({ data: [] })),
  }), /incomplete/);
  assert.equal(fs.existsSync(dir), false);
});

test("a request that cannot reach the server names the host and the reason", async (t) => {
  const { env } = profiles(t);
  const offline = async () => {
    throw new TypeError("fetch failed", { cause: new Error("getaddrinfo ENOTFOUND models.example.com") });
  };
  await assert.rejects(
    fetchModelRows("https://models.example.com/v1/models", { apiKey: "fixture", fetchImpl: offline }),
    (error) => error.message === "Could not reach models.example.com: getaddrinfo ENOTFOUND models.example.com" &&
      error.cause instanceof TypeError,
  );
  await assert.rejects(
    refreshCatalogs({ dir: env.AGENTMODELKIT_CATALOG_DIR, source: "freellmapi", fetchImpl: offline }),
    /^Error: Could not reach api\.freellmapi\.co: getaddrinfo ENOTFOUND/,
  );
  const timeout = async () => {
    throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
  };
  await assert.rejects(
    fetchModelRows("http://127.0.0.1:9/v1/models", { fetchImpl: timeout }),
    /^Error: Could not reach 127\.0\.0\.1:9: The operation was aborted due to timeout$/,
  );
});

test("a model list that is too large, cut short or not JSON names the server", async () => {
  const url = "https://models.example.com/v1/models";
  const list = (body) => fetchModelRows(url, { fetchImpl: async () => new Response(body) });
  const megabyte = new Uint8Array(1024 * 1024).fill(0x20);
  let sent = 0;
  const large = new ReadableStream({
    pull(controller) {
      if (sent++ < 17) controller.enqueue(megabyte);
      else {
        controller.enqueue(new TextEncoder().encode('{"data":[{"id":"m1"}]}'));
        controller.close();
      }
    },
  });
  await assert.rejects(list(large),
    /^Error: Could not read the response from models\.example\.com: the response is larger than 16 MiB$/);
  assert.ok(sent < 19);
  const interrupted = new ReadableStream({
    start(controller) { controller.error(new DOMException("The operation was aborted due to timeout", "TimeoutError")); },
  });
  await assert.rejects(list(interrupted),
    /^Error: Could not read the response from models\.example\.com: The operation was aborted due to timeout$/);
  await assert.rejects(list("<!DOCTYPE html><title>Sign in</title>"),
    /^Error: models\.example\.com did not return a JSON model list\.$/);
  assert.deepEqual(await list('{"data":[{"id":"m1"}]}'), [{ id: "m1" }]);
});

test("OpenCode project setup preserves manual models and uses credential references", async (t) => {
  const { root, env } = profiles(t);
  const project = path.join(root, "app");
  const configDir = path.join(project, ".opencode");
  const configFile = path.join(configDir, "opencode.json");
  fs.mkdirSync(configDir, { recursive: true });
  const manual = { models: { custom: { name: "Manual" } } };
  write(configFile, { model: "manual/custom", providers: { manual } });
  const args = ["--project-dir", project, "-p", "freellmapi", "--url", "http://127.0.0.1:1/v1"];
  await runCli(["add", ...args, "--yes"], env);
  const config = read(configFile);
  const router = config.providers["agentmodelkit-freellmapi"];
  assert.equal(router.settings.apiKey, "{env:FREELLMAPI_API_KEY}");
  assert.equal(router.package, "@opencode/ai/providers/openai-compatible");
  assert.deepEqual(Object.keys(router.models), ["auto"]);
  assert.deepEqual(config.providers.manual, manual);
  assert.equal(config.model, "manual/custom");
  assert.equal(read(configFile + "-pbai4devs.bak").model, "manual/custom");
  assert.equal(fs.existsSync(env.COPILOT_HOME), false);
  assert.equal(fs.existsSync(env.VSCODE_USER_DIR), false);
  const result = await runCli(["add", ...args, "--yes"], env);
  assert.equal(result[0].changed, false);
});

test("a new .opencode directory is as readable as its project files and profile directories stay private", { skip: process.platform === "win32" }, async (t) => {
  const { root, env } = profiles(t);
  await runCli(["add", "-p", "opencode", "--models", "glm-5.3", "--targets", "all", "--project-dir", root, "--key", "fixture", "--yes"], env);
  const mode = (file) => fs.statSync(file).mode & 0o777;
  const project = path.join(root, ".opencode");
  assert.equal(mode(project), 0o755 & ~process.umask());
  assert.equal(mode(path.join(project, "opencode.json")), 0o644 & ~process.umask());
  assert.equal(mode(path.join(project, "opencode.json.agentmodelkit.restore.local.json")), 0o600);
  assert.equal(mode(env.COPILOT_HOME), 0o700);
  assert.equal(mode(env.VSCODE_USER_DIR), 0o700);
});

test("OpenCode reapplies the same endpoint without replacing an existing key reference", async (t) => {
  const { root, env } = profiles(t);
  const keyFile = path.join(root, "fixture {private.key");
  fs.writeFileSync(keyFile, "fixture-key\n");
  const args = ["--project-dir", root, "--models", "glm-5.3", "--yes"];
  const init = ["init", "--providers", "opencode", ...args];
  const configFile = path.join(root, ".opencode", "opencode.json");
  const keyRef = () => Object.values(read(configFile).providers)[0].settings.apiKey;
  await runCli([...init, "--key-file", keyFile, "--no-save-key"], env);
  assert.equal(keyRef(), `{file:${keyFile}}`);

  const before = fs.readFileSync(configFile);
  const [retry] = await runCli(init, env);
  assert.equal(retry.changed, false);
  assert.deepEqual(fs.readFileSync(configFile), before);
  assert.equal(fs.existsSync(configFile + "-pbai4devs.bak"), false);
  assert.equal(fs.existsSync(env.COPILOT_HOME), false);

  await runCli(["opencode", ...args, "--no-save-key"], { ...env, OPENCODE_API_KEY: "alternate-fixture" });
  assert.equal(keyRef(), "{env:OPENCODE_API_KEY}");
});

test("OpenCode does not keep the previous key reference when the endpoint changes", async (t) => {
  const { root, env } = profiles(t);
  const keyFile = path.join(root, "fixture.key");
  const manifest = path.join(root, "provider.json");
  fs.writeFileSync(keyFile, "fixture-key\n");
  const endpoint = (port, requiresKey = true) => write(manifest, {
    id: "custom-project", baseUrl: `http://127.0.0.1:${port}/v1`, requiresKey,
    models: [{ id: "fixture", maxInputTokens: 1024, maxOutputTokens: 128 }],
  });
  const args = ["add", "--project-dir", root, "--provider-file", manifest, "--yes"];
  const settings = () => read(path.join(root, ".opencode", "opencode.json")).providers["agentmodelkit-custom-project"].settings;
  endpoint(3001);
  await runCli([...args, "--key-file", keyFile, "--no-save-key"], env);
  assert.equal(settings().apiKey, `{file:${keyFile}}`);

  endpoint(3002);
  await runCli(args, env);
  assert.deepEqual(settings(), { baseURL: "http://127.0.0.1:3002/v1", apiKey: "{env:CUSTOM_PROJECT_API_KEY}" });

  endpoint(3003, false);
  await runCli(args, env);
  assert.deepEqual(settings(), { baseURL: "http://127.0.0.1:3003/v1" });
});

test("OpenCode preserves custom environment references and replaces literal keys in managed providers", async (t) => {
  const { root, env } = profiles(t);
  const args = ["init", "--providers", "opencode", "--project-dir", root, "--models", "glm-5.3", "--yes"];
  const configFile = path.join(root, ".opencode", "opencode.json");
  await runCli(args, env);
  const config = read(configFile);
  const settings = Object.values(config.providers)[0].settings;

  settings.apiKey = "{env:TEAM_OPENCODE_KEY}";
  write(configFile, config);
  const [retry] = await runCli(args, env);
  assert.equal(retry.changed, false);

  settings.apiKey = "fixture-literal-key";
  write(configFile, config);
  await runCli(args, env);
  assert.equal(Object.values(read(configFile).providers)[0].settings.apiKey, "{env:OPENCODE_API_KEY}");
});

test("OpenCode pruning updates the project without touching its direct JSONC configuration", async (t) => {
  const { root, env } = profiles(t);
  let ids = ["keep", "old"];
  const url = await listen(t, (_, res) => res.end(JSON.stringify({ data: ids.map((id) => ({ id })) })));
  const manifest = path.join(root, "provider.json");
  write(manifest, {
    id: "custom-project", requiresKey: false, baseUrl: url, modelsUrl: `${url}/models`,
    models: ids.map((id) => ({ id, maxInputTokens: 1024, maxOutputTokens: 128 })),
  });
  const directConfig = path.join(root, "opencode.jsonc");
  const userConfig = '{ // preserve this comment\n  "model": "manual/keep",\n}\n';
  fs.writeFileSync(directConfig, userConfig);
  const args = ["--project-dir", root, "--provider-file", manifest];
  await runCli(["add", ...args, "--dry-run"], env);
  assert.equal(fs.existsSync(path.join(root, ".opencode")), false);
  await runCli(["add", ...args, "--yes"], env);
  ids = ["keep"];
  const configFile = path.join(root, ".opencode", "opencode.json");
  const modelMap = () => read(configFile).providers["agentmodelkit-custom-project"].models;
  const [plan] = await runCli(["prune", ...args], env);
  assert.deepEqual(plan.removed, ["agentmodelkit-custom-project/old"]);
  assert.ok(modelMap().old);
  await runCli(["prune", ...args, "--apply"], env);
  assert.deepEqual(Object.keys(modelMap()), ["keep"]);
  assert.equal(fs.readFileSync(directConfig, "utf8"), userConfig);
});

test("Ctrl+C during a write finishes the set and leaves no lock behind", { skip: process.platform === "win32", timeout: 20000 }, async (t) => {
  const { root, env } = profiles(t);
  const mark = path.join(root, "writing");
  // The first replacement reports that the commit is under way and waits for the signal to arrive.
  const entry = `
    import fs from "node:fs";
    const rename = fs.renameSync;
    fs.renameSync = (...args) => {
      if (!fs.existsSync(${JSON.stringify(mark)})) {
        fs.writeFileSync(${JSON.stringify(mark)}, "");
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
      }
      return rename(...args);
    };
    const { runCli } = await import(${JSON.stringify(pathToFileURL(path.resolve("src/cli.mjs")).href)});
    await runCli(["init", "--providers", "opencode", "--models", "glm-5.3", "--project-dir", ${JSON.stringify(root)}, "--yes"]);
  `;
  const child = spawn(process.execPath, ["--input-type=module", "--eval", entry], { env: { ...process.env, ...env }, stdio: "ignore" });
  t.after(() => { if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL"); });
  const poll = setInterval(() => {
    if (!fs.existsSync(mark)) return;
    clearInterval(poll);
    child.kill("SIGINT");
  }, 10);
  t.after(() => clearInterval(poll));
  const [code, signal] = await new Promise((resolve, reject) => {
    child.once("close", (...status) => resolve(status));
    child.once("error", reject);
  });
  // The signal ends the process after the commit, unless the process finishes first.
  assert.ok(signal === "SIGINT" || code === 0, `code ${code}, signal ${signal}`);
  const project = path.join(root, ".opencode");
  assert.deepEqual(fs.readdirSync(project).filter((name) => /\.(?:lock|tmp)$/.test(name)), []);
  assert.ok(read(path.join(project, "opencode.json")).providers["agentmodelkit-opencode-payg"].models["glm-5.3"]);
  assert.ok(fs.existsSync(path.join(project, "agentmodelkit-models.json")));
});
