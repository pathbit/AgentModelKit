import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import fs from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { runCli } from "../src/cli.mjs";

// Opt in with AMK_TEST_NATIVE_GATEWAYS=1. OpenCode defaults to the desktop
// bundle, then PATH. Override either binary with AMK_TEST_OPENCODE_BIN or
// AMK_TEST_MIMO_BIN and an absolute executable path.
const sandbox = "/usr/bin/sandbox-exec";
const openCodeBundle = "/Applications/OpenCode.app/Contents/Resources/opencode-cli";
const skip = process.env.AMK_TEST_NATIVE_GATEWAYS === "1" ? false : "Requires explicit opt-in to run the native clients";
const exec = promisify(execFile);
const model = "fixture-model";
const prompt = "Return one short text response. Do not use tools.";
const key = "fixture-gateway-token";
const keyReference = "{env:CUSTOM_NATIVE_GATEWAY_API_KEY}";

function writeJson(file, document) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, JSON.stringify(document, null, 2) + "\n", { mode: 0o600 });
}

function freshProfile(t) {
  assert.ok(process.platform === "darwin" && fs.existsSync(sandbox),
    "The native gateway suite requires macOS sandbox-exec to restrict network and profile writes.");
  // MiMo creates Unix sockets under TMPDIR and macOS limits their path length.
  const root = fs.mkdtempSync("/private/tmp/amk-native-");
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  const temporary = path.join(root, "tmp");
  const home = path.join(root, "home");
  fs.mkdirSync(project);
  fs.mkdirSync(temporary);
  fs.mkdirSync(home);
  return {
    root,
    project,
    env: {
      PATH: "/usr/bin:/bin:/usr/sbin:/sbin",
      HOME: home,
      TERM: "dumb",
      TMPDIR: temporary,
      XDG_CONFIG_HOME: path.join(root, "config"),
      XDG_DATA_HOME: path.join(root, "data"),
      XDG_STATE_HOME: path.join(root, "state"),
      XDG_CACHE_HOME: path.join(root, "cache"),
      COPILOT_HOME: path.join(root, "copilot"),
      VSCODE_USER_DIR: path.join(root, "vscode"),
      CUSTOM_NATIVE_GATEWAY_API_KEY: key,
    },
  };
}

async function gateway(t) {
  const marker = `fixture-response-${randomUUID()}`;
  const requests = [];
  const server = createServer(async (request, response) => {
    if (request.url !== "/v1/chat/completions" || request.method !== "POST") {
      response.writeHead(404).end();
      return;
    }
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of request) {
        size += chunk.length;
        if (size > 1024 * 1024) {
          response.writeHead(413).end();
          return;
        }
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      const authorized = request.headers.authorization === `Bearer ${key}`;
      const prompted = JSON.stringify(body.messages).includes(prompt);
      requests.push({ model: body.model, authorized, prompted, streaming: body.stream === true });
      if (!authorized || body.model !== model || !prompted || body.stream !== true) {
        response.writeHead(400, { "Content-Type": "application/json" })
          .end(JSON.stringify({ error: { message: "Unexpected fixture request" } }));
        return;
      }
      const chunk = { id: "fixture-chat", object: "chat.completion.chunk", created: 1, model };
      const started = { ...chunk, choices: [{ index: 0, delta: { role: "assistant", content: marker }, finish_reason: null }] };
      const finished = {
        ...chunk,
        choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
        usage: { prompt_tokens: 12, completion_tokens: 4, total_tokens: 16 },
      };
      response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "close" });
      response.end(`data: ${JSON.stringify(started)}\n\ndata: ${JSON.stringify(finished)}\n\ndata: [DONE]\n\n`);
    } catch {
      response.writeHead(400).end();
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  });
  return { marker, requests, url: `http://127.0.0.1:${server.address().port}/v1` };
}

function executablePath(name) {
  const variable = `AMK_TEST_${name.toUpperCase()}_BIN`;
  const override = process.env[variable];
  const search = (process.env.PATH ?? "").split(path.delimiter)
    .filter((directory) => path.isAbsolute(directory) && !directory.split(path.sep).includes("node_modules"))
    .map((directory) => path.join(directory, name));
  if (name === "opencode") search.unshift(openCodeBundle);
  const candidates = override ? [override] : search;
  for (const candidate of candidates) {
    if (!path.isAbsolute(candidate)) continue;
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      if (fs.statSync(candidate).isFile()) return fs.realpathSync.native(candidate);
    } catch {
      // Continue looking in the sanitized PATH.
    }
  }
  assert.fail(`Cannot find the ${name} executable. Install it or set ${variable} to its absolute path.`);
}

function nativeRunner(name, fixture, extraEnv) {
  const executable = executablePath(name);
  const policy = [
    "(version 1)",
    "(allow default)",
    "(deny network-outbound)",
    `(allow network-outbound (remote ip "localhost:*") (remote unix-socket (subpath ${JSON.stringify(fixture.root)})))`,
    "(deny file-write*)",
    `(allow file-write* (subpath ${JSON.stringify(fixture.root)}) (literal "/dev/null"))`,
  ].join("\n");
  const env = { ...fixture.env, ...extraEnv };
  return async (...args) => {
    try {
      const invocation = exec(sandbox, ["-p", policy, executable, ...args], {
        cwd: fixture.project, env, timeout: 35000, maxBuffer: 1024 * 1024,
      });
      // MiMo reads all of stdin in headless mode, even with a prompt argument.
      invocation.child.stdin?.end();
      return (await invocation).stdout;
    } catch (error) {
      throw new Error(`${path.basename(executable)} ${args[0]} failed: ${error.stderr || error.stdout || error.message}`, { cause: error });
    }
  };
}

function assertReply(output, endpoint) {
  const events = output.split(/\r?\n/).filter((line) => line.startsWith("{")).map((line) => JSON.parse(line));
  assert.ok(events.some(({ type, part, text }) =>
    type === "text" && (part?.text ?? text)?.includes(endpoint.marker)
  ), `Native output did not contain a text event with the fixture response:\n${output}`);
  assert.ok(endpoint.requests.length > 0, "The native client must use the loopback endpoint");
  for (const request of endpoint.requests) {
    assert.deepEqual(request, { model, authorized: true, prompted: true, streaming: true });
  }
}

test("OpenCode 2 uses a generated third-party provider against an isolated loopback gateway", { skip, timeout: 60000 }, async (t) => {
  const fixture = freshProfile(t);
  const endpoint = await gateway(t);
  const run = nativeRunner("opencode", fixture, {
    OPENCODE_DISABLE_AUTOUPDATE: "true",
    OPENCODE_DISABLE_DEFAULT_PLUGINS: "true",
    OPENCODE_DISABLE_CLAUDE_CODE: "true",
    OPENCODE_DISABLE_CLAUDE_CODE_PROMPT: "true",
  });
  const version = (await run("--version")).trim();
  assert.match(version, /^opencode v2\./);
  t.diagnostic(version);
  const manifest = path.join(fixture.project, "provider.json");
  writeJson(manifest, {
    id: "custom-native-gateway",
    baseUrl: endpoint.url,
    requiresKey: true,
    models: [{ id: model, maxInputTokens: 131072, maxOutputTokens: 16384 }],
  });
  await runCli(["add", "--targets", "opencode", "--project-dir", fixture.project, "--provider-file", manifest, "--yes"], fixture.env);
  const filename = path.join(fixture.project, ".opencode", "opencode.json");
  const generated = fs.readFileSync(filename, "utf8");
  const provider = "agentmodelkit-custom-native-gateway";
  const { providers } = JSON.parse(generated);
  assert.deepEqual(Object.keys(providers), [provider]);
  assert.deepEqual(providers[provider].settings, { baseURL: endpoint.url, apiKey: keyReference });
  assert.ok(!generated.includes(key));
  const output = await run("run", "--standalone", "--format", "json", "--model", `${provider}/${model}`, prompt);
  assertReply(output, endpoint);
});

test("MiMo Code uses a native third-party provider against an isolated loopback gateway", { skip, timeout: 60000 }, async (t) => {
  const fixture = freshProfile(t);
  const endpoint = await gateway(t);
  const modelsFile = path.join(fixture.root, "models.json");
  writeJson(modelsFile, {});
  const run = nativeRunner("mimo", fixture, {
    MIMOCODE_HOME: path.join(fixture.root, "mimo"),
    MIMOCODE_MIMO_ONLY: "false",
    MIMOCODE_DISABLE_AUTOUPDATE: "true",
    MIMOCODE_DISABLE_SHARE: "true",
    MIMOCODE_DISABLE_CLAUDE_CODE: "true",
    MIMOCODE_DISABLE_CLAUDE_CODE_MCP: "true",
    MIMOCODE_DISABLE_EXTERNAL_SKILLS: "true",
    MIMOCODE_DISABLE_MODELS_FETCH: "true",
    MIMOCODE_MODELS_PATH: modelsFile,
    MIMOCODE_ENABLE_ANALYSIS: "false",
    MIMOCODE_ENABLE_CLAUDE_IMPORT: "false",
  });
  const version = (await run("--version")).trim();
  assert.match(version, /^\d+\.\d+\.\d+/);
  t.diagnostic(`MiMo Code ${version}`);
  const provider = "fixture-gateway";
  const config = path.join(fixture.project, ".mimocode", "mimocode.json");
  writeJson(config, {
    model: `${provider}/${model}`,
    permission: { "*": "deny" },
    provider: {
      [provider]: {
        name: "Fixture Gateway",
        npm: "@ai-sdk/openai-compatible",
        only_configured_models: true,
        models: { [model]: { name: model, limit: { context: 147456, output: 16384 } } },
        options: { baseURL: endpoint.url, apiKey: keyReference },
      },
    },
  });
  const { backupPath } = await runCli(["backup", config, "--apply"], fixture.env);
  assert.equal(backupPath, `${config}-pbai4devs.bak`);
  assert.deepEqual(fs.readFileSync(backupPath), fs.readFileSync(config));
  const output = await run("run", "--pure", "--format", "json", "--model", `${provider}/${model}`, prompt);
  assertReply(output, endpoint);
});
