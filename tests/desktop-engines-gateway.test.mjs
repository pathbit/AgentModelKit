import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";

const exec = promisify(execFile);
const enabled = process.env.AMK_TEST_NATIVE_GATEWAYS === "1";
const prompt = "Reply with a single short message without using tools.";
const sandbox = "/usr/bin/sandbox-exec";

function runClient(executable, args, { root, project, env }, extraEnv) {
  const socket = `(remote unix-socket (subpath ${JSON.stringify(root)}))`;
  const policy = [
    "(version 1)", "(allow default)", "(deny network-outbound)",
    `(allow network-outbound (remote ip "localhost:*") ${socket})`,
    "(deny file-write*)",
    `(allow file-write* (subpath ${JSON.stringify(root)}) (literal "/dev/null"))`,
  ].join("\n");
  const result = exec(sandbox, ["-p", policy, executable, ...args], {
    cwd: project, env: { ...env, ...extraEnv }, timeout: 45000,
  });
  result.child.stdin.end();
  return result;
}

async function gateway(t, route, responseEvents) {
  const marker = `fixture-response-${randomUUID()}`;
  const requests = [];
  const server = http.createServer(async (req, res) => {
    if (req.method !== "POST" || req.url.split("?")[0] !== route) {
      res.writeHead(404).end();
      return;
    }
    let raw = "";
    for await (const chunk of req) raw += chunk;
    let request;
    try { request = JSON.parse(raw); }
    catch { res.writeHead(400).end(); return; }
    if (!request.stream) { res.writeHead(400).end(); return; }
    const authorized = route === "/v1/responses"
      ? req.headers.authorization === "Bearer synthetic" : req.headers["x-api-key"] === "synthetic";
    requests.push({ model: request.model, matchingPrompt: raw.includes(prompt), authorized });
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    for (const event of responseEvents(request.model, marker)) res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
    res.end();
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  return { url: `http://127.0.0.1:${server.address().port}`, requests, marker };
}

function isolatedProfile(t) {
  assert.ok(process.platform === "darwin" && fs.existsSync(sandbox),
    "The native gateway suite requires macOS sandbox-exec.");
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "amk-desktop-engine-")));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, "home");
  const project = path.join(root, "project");
  const tmp = path.join(root, "tmp");
  fs.mkdirSync(home);
  fs.mkdirSync(project);
  fs.mkdirSync(tmp);
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => ["PATH", "SYSTEMROOT", "WINDIR", "PATHEXT"].includes(key.toUpperCase())),
  );
  return {
    root,
    project,
    env: { ...env, HOME: home, TMPDIR: tmp, XDG_CONFIG_HOME: path.join(home, ".config") },
  };
}

function responsesEvents(model, marker) {
  const usage = {
    input_tokens: 1, output_tokens: 1, total_tokens: 2,
    input_tokens_details: { cached_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 },
  };
  const part = { type: "output_text", text: marker, annotations: [] };
  const item = { type: "message", id: "msg_fixture", role: "assistant", content: [part], status: "completed" };
  const response = { id: "resp_fixture", object: "response", model, status: "in_progress", output: [] };
  return [
    { type: "response.created", response },
    { type: "response.output_item.added", output_index: 0, item: { ...item, content: [], status: "in_progress" } },
    { type: "response.output_text.delta", item_id: item.id, output_index: 0, content_index: 0, delta: marker },
    { type: "response.output_item.done", output_index: 0, item },
    { type: "response.completed", response: { ...response, status: "completed", output: [item], usage } },
  ].map((event, index) => ({ ...event, sequence_number: index }));
}

function messagesEvents(model, marker) {
  return [
    { type: "message_start", message: { id: "msg_fixture", type: "message", role: "assistant", model, content: [],
      stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 0 } } },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: marker } },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } },
    { type: "message_stop" },
  ];
}

test("Codex engine streams a response from a custom Responses gateway", {
  skip: enabled ? false : "Run npm run test:gateways with the native clients installed.",
}, async (t) => {
  const fixture = isolatedProfile(t);
  const { url, requests, marker } = await gateway(t, "/v1/responses", responsesEvents);
  const model = "gpt-5.4";
  const codexHome = path.join(fixture.root, "codex");
  fs.mkdirSync(codexHome);
  fs.writeFileSync(path.join(codexHome, "config.toml"), `model = "${model}"
model_provider = "fixture"
cli_auth_credentials_store = "ephemeral"
web_search = "disabled"
[analytics]
enabled = false
[model_providers.fixture]
name = "AgentModelKit Test Gateway"
base_url = "${url}/v1"
wire_api = "responses"
requires_openai_auth = false
env_key = "AMK_FIXTURE_KEY"
request_max_retries = 0
stream_max_retries = 0
`);
  const bundled = "/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex";
  const executable = process.env.AMK_TEST_CODEX_BIN || (fs.existsSync(bundled) ? bundled : "codex");
  const env = { CODEX_HOME: codexHome, AMK_FIXTURE_KEY: "synthetic" };
  const { stdout: version } = await runClient(executable, ["--version"], fixture, env);
  t.diagnostic(`${executable} · ${version.trim()}`);
  const { stdout } = await runClient(executable, [
    "exec", "--skip-git-repo-check", "--ephemeral", "--sandbox", "read-only", prompt,
  ], fixture, env);
  assert.ok(stdout.includes(marker), "Codex output must contain the gateway response");
  assert.ok(requests.some(({ model: received, matchingPrompt, authorized }) => received === model && matchingPrompt && authorized));
});

test("Claude Code streams on the Messages protocol used by the Claude Desktop gateway", {
  skip: enabled ? false : "Run npm run test:gateways with the native clients installed.",
}, async (t) => {
  const fixture = isolatedProfile(t);
  const { url, requests, marker } = await gateway(t, "/v1/messages", messagesEvents);
  const model = "claude-sonnet-4-6";
  const { stdout } = await runClient(process.env.AMK_TEST_CLAUDE_BIN || "claude", [
    "--print", "--model", model, "--no-session-persistence", "--tools", "",
    "--strict-mcp-config", "--mcp-config", '{"mcpServers":{}}', "--", prompt,
  ], fixture, {
    CLAUDE_CONFIG_DIR: path.join(fixture.root, "claude"), ANTHROPIC_BASE_URL: url,
    // The CLI otherwise creates /tmp/claude-<uid> even when TMPDIR is set.
    CLAUDE_CODE_TMPDIR: fixture.env.TMPDIR,
    ANTHROPIC_API_KEY: "synthetic", CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
  });
  assert.ok(stdout.includes(marker), "Claude Code output must contain the gateway response");
  assert.ok(requests.some(({ model: received, matchingPrompt, authorized }) => received === model && matchingPrompt && authorized));
});
