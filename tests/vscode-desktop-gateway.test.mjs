import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { runCli } from "../src/cli.mjs";

const optIn = process.env.AMK_TEST_NATIVE_GATEWAYS === "1";
const executable = process.env.AMK_TEST_VSCODE_EXECUTABLE ??
  (process.platform === "darwin" ? "/Applications/Visual Studio Code.app/Contents/MacOS/Code" : undefined);
const modelId = "auto";
const prompt = "AgentModelKit isolated desktop integration prompt";
const fixtureKey = "agentmodelkit-local-fixture-key";
const fragments = ["AgentModelKit", " loopback response"];

const extensionRunner = `
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vscode = require("vscode");

exports.activate = async () => {
  const { modelId, prompt, expectedText, resultPath } = JSON.parse(process.env.AGENTMODELKIT_DESKTOP_FIXTURE);
  let result;
  try {
    const provider = vscode.extensions.getExtension("GitHub.copilot-chat");
    assert.ok(provider, "The Desktop extension host did not load bundled Copilot Chat");
    await provider.activate();
    const selector = { vendor: "customendpoint", id: modelId };
    let selected;
    const deadline = Date.now() + 15000;
    do {
      [selected] = await vscode.lm.selectChatModels(selector);
      if (!selected) await new Promise((resolve) => setTimeout(resolve, 250));
    } while (!selected && Date.now() < deadline);
    assert.ok(selected, "The isolated profile did not register its Custom Endpoint model");
    const cancel = new vscode.CancellationTokenSource();
    const timeout = setTimeout(() => cancel.cancel(), 15000);
    try {
      const reply = await selected.sendRequest([vscode.LanguageModelChatMessage.User(prompt)], {}, cancel.token);
      let text = "";
      for await (const part of reply.text) text += part;
      assert.equal(text, expectedText);
      result = { version: vscode.version, model: selected.id, text };
    } finally {
      clearTimeout(timeout);
      cancel.dispose();
    }
  } catch (error) {
    result = { error: error.stack };
  }
  fs.writeFileSync(resultPath + ".tmp", JSON.stringify(result));
  fs.renameSync(resultPath + ".tmp", resultPath);
};
`;

test("VS Code Desktop streams a Custom Endpoint response through the public language model API", {
  skip: optIn ? false : "Set AMK_TEST_NATIVE_GATEWAYS=1 to run the native desktop integration test",
  timeout: 60_000,
}, async (t) => {
  assert.ok(executable && fs.existsSync(executable), "Set AMK_TEST_VSCODE_EXECUTABLE to a VS Code Desktop executable");
  const desktop = fs.realpathSync(executable);
  const bundledProvider = path.resolve(path.dirname(desktop), process.platform === "darwin"
    ? "../Resources/app/extensions/copilot" : "resources/app/extensions/copilot");
  assert.ok(fs.existsSync(path.join(bundledProvider, "package.json")), "VS Code installation does not include the Copilot Chat provider");
  // The desktop uses a Unix socket under --user-data-dir, with a short path limit on macOS.
  const root = fs.mkdtempSync(path.join(process.platform === "darwin" ? "/tmp" : os.tmpdir(), "amk-vsc-"));
  let server;
  t.after(async () => {
    if (server?.listening) {
      const closed = once(server, "close");
      server.close();
      server.closeAllConnections();
      await closed;
    }
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  const data = path.join(root, "u");
  const user = path.join(data, "User");
  const extension = path.join(root, "extension");
  const extensionMain = path.join(extension, "extension.cjs");
  const resultPath = path.join(root, "result.json");
  for (const dir of [user, extension]) fs.mkdirSync(dir, { recursive: true });

  const requests = [];
  server = http.createServer(async (req, res) => {
    if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
      res.writeHead(404).end();
      return;
    }
    try {
      const body = [];
      for await (const part of req) body.push(part);
      requests.push({ bearer: req.headers.authorization, payload: JSON.parse(Buffer.concat(body)) });
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      const send = (delta, finishReason = null) => {
        const chunk = {
          id: "chatcmpl-agentmodelkit", object: "chat.completion.chunk", created: 1, model: modelId,
          choices: [{ index: 0, delta, finish_reason: finishReason }],
        };
        res.write(`data: ${JSON.stringify(chunk)}\n\n`);
      };
      send({ role: "assistant" });
      for (const content of fragments) send({ content });
      send({}, "stop");
      res.end("data: [DONE]\n\n");
    } catch {
      if (res.headersSent) res.destroy();
      else res.writeHead(400).end();
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  const gateway = `http://127.0.0.1:${server.address().port}/v1`;
  await runCli([
    "freellmapi", "vscode", "--connection", "local", "--url", gateway, "--models", modelId, "--key", fixtureKey,
    "--no-save-key", "--yes", "--vscode-path", path.join(user, "chatLanguageModels.json"),
  ], { COPILOT_HOME: path.join(root, "copilot"), VSCODE_USER_DIR: user });

  fs.writeFileSync(path.join(extension, "package.json"), JSON.stringify({
    name: "desktop-gateway-test", publisher: "agentmodelkit-tests", version: "0.0.1", engines: { vscode: ">=1.148.0" },
    main: "./extension.cjs", activationEvents: ["onStartupFinished"],
  }));
  fs.writeFileSync(extensionMain, extensionRunner);
  const expectedText = fragments.join("");
  const desktopEnv = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
    /^(PATH|LANG|LC_.*|SYSTEMROOT|WINDIR|DISPLAY|WAYLAND_DISPLAY|XDG_RUNTIME_DIR)$/i.test(name)));
  Object.assign(desktopEnv, {
    HOME: root, USERPROFILE: root, APPDATA: path.join(root, "roaming"), LOCALAPPDATA: path.join(root, "local"),
    XDG_CONFIG_HOME: path.join(root, "config"), XDG_DATA_HOME: path.join(root, "data"), XDG_CACHE_HOME: path.join(root, "cache"),
    AGENTMODELKIT_DESKTOP_FIXTURE: JSON.stringify({ modelId, prompt, expectedText, resultPath }),
  });
  // Bundled Copilot Chat is disabled on first use and suppresses BYOK in ExtensionMode.Test.
  // Load it unchanged alongside the test extension in the normal development host.
  const ownGroup = process.platform !== "win32";
  const child = spawn(desktop, [
    "--user-data-dir", data, "--extensions-dir", path.join(root, "extensions"),
    `--extensionDevelopmentPath=${extension}`, `--extensionDevelopmentPath=${bundledProvider}`,
    "--disable-workspace-trust", "--disable-updates", "--disable-telemetry", "--use-inmemory-secretstorage", "--sync", "off",
    "--skip-welcome", "--skip-release-notes",
  ], { cwd: root, env: desktopEnv, detached: ownGroup, stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => {
    log = (log + chunk).slice(-5000);
  });
  let stopped = false;
  const stop = () => {
    if (!child.pid || stopped) return;
    stopped = true;
    try {
      if (ownGroup) process.kill(-child.pid, "SIGKILL");
      else child.kill("SIGKILL");
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
    }
  };
  const monitor = setInterval(() => {
    if (!fs.existsSync(resultPath)) return;
    clearInterval(monitor);
    stop();
  }, 50);
  const timeout = setTimeout(stop, 45_000);
  try {
    const [code, signal] = await once(child, "close");
    assert.ok(fs.existsSync(resultPath), `VS Code exited (${signal ?? code}); ${requests.length} gateway request(s).\n${log}`);
  } finally {
    clearInterval(monitor);
    clearTimeout(timeout);
    stop();
  }
  const { error, version, model, text } = JSON.parse(fs.readFileSync(resultPath, "utf8"));
  assert.ok(!error, error);
  assert.match(version, /^\d+\.\d+\.\d+/);
  assert.equal(model, modelId);
  assert.equal(text, expectedText);
  t.diagnostic(`VS Code Desktop ${version}, Custom Endpoint ${model}`);
  assert.equal(requests.length, 1);
  const [{ bearer, payload }] = requests;
  assert.equal(bearer, `Bearer ${fixtureKey}`);
  assert.equal(payload.model, modelId);
  assert.equal(payload.stream, true);
  assert.ok(payload.messages.some(({ role, content }) => role === "user" && (typeof content === "string"
    ? content === prompt : Array.isArray(content) && content.some(({ text }) => text === prompt))));
});
