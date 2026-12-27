import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runCli } from "../src/cli.mjs";

// Development builds before 0.0.1 wrote these markers into user profiles. The kit finds its own
// entries by them, so they must keep matching byte for byte: never translate or reformat them.
const VSCODE_OPENCODE = "+++++++ CONFIGURACAO OPENCODE +++++++";
const VSCODE_FREELLMAPI = "+++++++ CONFIGURACAO FREELLMAPI +++++++";
const COPILOT_GO = "+++++++ OPENCODE GO (PLANO GO) +++++++";
const COPILOT_FREE = "+++++++ OPENCODE FREE (GRATIS NO GO) +++++++";
const COPILOT_PAYG = "+++++++ OPENCODE PAYG (PAY-AS-YOU-GO) +++++++";
const COPILOT_FREELLMAPI = "+++++++ FREELLMAPI (100% GRATIS SMART ROUTER) +++++++";

const goUrl = "https://opencode.ai/inference/go/openai/v1";
const paygUrl = "https://opencode.ai/inference/openai/v1";
const localUrl = "http://127.0.0.1:31415/v1";
const freeLLMAPI = ["-p", "freellmapi", "--connection", "local", "--url", localUrl, "--key", "fixture", "--yes"];

function profiles(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "amk-legacy-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const env = {
    COPILOT_HOME: path.join(root, "copilot"),
    VSCODE_USER_DIR: path.join(root, "vscode"),
    AGENTMODELKIT_CATALOG_DIR: path.join(root, "catalog"),
  };
  fs.mkdirSync(env.COPILOT_HOME);
  fs.mkdirSync(env.VSCODE_USER_DIR);
  return {
    env,
    vs: path.join(env.VSCODE_USER_DIR, "chatLanguageModels.json"),
    cp: path.join(env.COPILOT_HOME, "providers.json"),
  };
}

const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2));

test("VS Code groups under a legacy separator are adopted and the separator is removed", async (t) => {
  const { env, vs } = profiles(t);
  const separator = (name) => ({ name, vendor: "customendpoint" });
  const group = (name, id, url) => ({
    name, vendor: "customendpoint", apiKey: `\${input:chat.lm.secret.${id}}`, models: [{ id, name: id, url }],
  });
  write(vs, [
    separator(VSCODE_OPENCODE),
    group("OpenCode Go", "glm-5.3", `${goUrl}/chat/completions`),
    separator(VSCODE_FREELLMAPI),
    group("FreeLLMAPI", "auto", `${localUrl}/chat/completions`),
  ]);

  await runCli(["add", "--targets", "vscode", "-p", "opencode", "--tiers", "go", "--models", "glm-5.3",
    "--key", "fixture", "--yes"], env);
  assert.deepEqual(read(vs).map(({ name }) => name), ["OpenCode Go", VSCODE_FREELLMAPI, "FreeLLMAPI"]);

  await runCli(["add", "--targets", "vscode", ...freeLLMAPI], env);
  assert.deepEqual(read(vs).map(({ name }) => name), ["OpenCode Go", "FreeLLMAPI"]);
  assert.deepEqual(read(`${vs}.agentmodelkit.json`).map(({ name, providerId }) => [name, providerId]),
    [["OpenCode Go", "opencode"], ["FreeLLMAPI", "freellmapi"]]);
});

test("Copilot entries with a legacy comment are recognized as the kit's own", async (t) => {
  const { env, cp } = profiles(t);
  const provider = (name, comment, baseUrl) => ({ _comment: comment, name, type: "openai", baseUrl, apiKey: "old" });
  write(cp, {
    providers: [
      provider("opencode-go", COPILOT_GO, goUrl),
      provider("opencode-free-go", COPILOT_FREE, goUrl),
      provider("opencode-payg", COPILOT_PAYG, paygUrl),
      provider("freellmapi", COPILOT_FREELLMAPI, localUrl),
    ],
    models: [
      { id: "glm-5.3", name: "[OpenCode Go] GLM-5.3", provider: "opencode-go" },
      { id: "beam-free", name: "[OpenCode Free] Beam", provider: "opencode-free-go" },
      { id: "claude-opus-5", name: "[OpenCode PAYG] Claude Opus 5", provider: "opencode-payg" },
      { id: "auto", name: "[FreeLLMAPI] Auto", provider: "freellmapi" },
    ],
  });
  const comments = () => read(cp).providers.map(({ name, _comment }) => [name, _comment]);
  const models = () => read(cp).models.map(({ provider, id }) => `${provider}/${id}`);

  // --replace removes every managed model of the provider, so the free and PAYG entries go only if recognized.
  await runCli(["add", "--targets", "copilot-cli", "-p", "opencode", "--tiers", "go", "--models", "glm-5.3",
    "--replace", "--key", "fixture", "--yes"], env);
  assert.deepEqual(comments(),
    [["freellmapi", COPILOT_FREELLMAPI], ["opencode-go", "AgentModelKit:opencode/opencode-go"]]);
  assert.deepEqual(models(), ["freellmapi/auto", "opencode-go/glm-5.3"]);

  await runCli(["add", "--targets", "copilot-cli", ...freeLLMAPI], env);
  assert.deepEqual(comments(), [
    ["opencode-go", "AgentModelKit:opencode/opencode-go"],
    ["freellmapi", "AgentModelKit:freellmapi/freellmapi"],
  ]);
  assert.deepEqual(models(), ["opencode-go/glm-5.3", "freellmapi/auto"]);
});
