import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { restoreTargets } from "../src/targets/restore-paths.mjs";

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "amk-restore-paths-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, "home");
  const projectDir = path.join(root, "project");
  fs.mkdirSync(home);
  fs.mkdirSync(projectDir);
  return { root, home, projectDir, env: {}, platform: "linux" };
}

function put(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Discovery must also offer an existing file whose contents need repair.
  fs.writeFileSync(file, "intentionally malformed configuration");
  return file;
}

const target = (id, file, transactional = false) => ({ id, file, transactional });

test("restore discovers documented files in deterministic order and marks only managed formats", (t) => {
  const options = fixture(t);
  const { home, projectDir, root, env } = options;
  env.XDG_CONFIG_HOME = path.join(root, "xdg");
  env.COPILOT_HOME = path.join(root, "copilot");
  env.COPILOT_PROVIDERS_CONFIG = path.join(root, "registry", "named-providers.json");
  env.CLAUDE_CONFIG_DIR = path.join(root, "claude-home");
  env.CODEX_HOME = path.join(root, "codex-home");

  const user = path.join(env.XDG_CONFIG_HOME, "Code", "User");
  const beta = put(path.join(user, "profiles", "beta", "chatLanguageModels.json"));
  const alpha = put(path.join(user, "profiles", "alpha", "chatLanguageModels.json"));
  put(path.join(user, "profiles", "alpha", "settings.json"));
  put(path.join(user, "profiles", "nested", "child", "chatLanguageModels.json"));
  const desktop = path.join(home, ".config", "Claude-3p", "configLibrary");
  const desktopProfile = "831aa6f3-9568-48c7-b922-dca1643bb48d.json";
  put(path.join(desktop, "auth.json"));
  put(path.join(desktop, "cache.json"));
  put(path.join(desktop, "exported-config.json"));
  put(path.join(env.CODEX_HOME, "auth.json"));
  put(path.join(env.CLAUDE_CONFIG_DIR, ".credentials.json"));
  put(path.join(env.COPILOT_HOME, "providers.json"));
  put(path.join(env.XDG_CONFIG_HOME, "mimocode", "auth.json"));
  put(path.join(projectDir, ".opencode", "agentmodelkit-models.json"));
  put(path.join(home, ".cursor", "settings.json"));

  const expected = [
    target("vscode", put(path.join(user, "chatLanguageModels.json")), true),
    target("vscode", alpha, true),
    target("vscode", beta, true),
    target("copilot-cli", put(env.COPILOT_PROVIDERS_CONFIG), true),
    target("copilot-cli", put(path.join(env.COPILOT_HOME, "settings.json"))),
    target("opencode", put(path.join(projectDir, ".opencode", "opencode.json")), true),
    target("opencode", put(path.join(projectDir, ".opencode", "opencode.jsonc"))),
    target("opencode", put(path.join(projectDir, "opencode.json"))),
    target("opencode", put(path.join(projectDir, "opencode.jsonc"))),
    target("opencode", put(path.join(env.XDG_CONFIG_HOME, "opencode", "opencode.json"))),
    target("opencode", put(path.join(env.XDG_CONFIG_HOME, "opencode", "opencode.jsonc"))),
    target("mimo", put(path.join(projectDir, "mimocode.json"))),
    target("mimo", put(path.join(projectDir, "mimocode.jsonc"))),
    target("mimo", put(path.join(projectDir, ".mimocode", "mimocode.json"))),
    target("mimo", put(path.join(projectDir, ".mimocode", "mimocode.jsonc"))),
    target("mimo", put(path.join(env.XDG_CONFIG_HOME, "mimocode", "config.json"))),
    target("mimo", put(path.join(env.XDG_CONFIG_HOME, "mimocode", "mimocode.json"))),
    target("mimo", put(path.join(env.XDG_CONFIG_HOME, "mimocode", "mimocode.jsonc"))),
    target("codex", put(path.join(env.CODEX_HOME, "config.toml"))),
    target("claude-code", put(path.join(env.CLAUDE_CONFIG_DIR, "settings.json"))),
    target("claude-desktop", put(path.join(desktop, desktopProfile))),
    target("claude-desktop", put(path.join(desktop, "_meta.json"))),
  ];
  assert.deepEqual(restoreTargets(options), expected);
});

test("restore honors an explicit VS Code file and MIMOCODE_HOME without falling back to other profiles", (t) => {
  const options = fixture(t);
  const { projectDir, root, env, home } = options;
  env.VSCODE_USER_DIR = path.join(root, "vscode-user");
  env.MIMOCODE_HOME = path.join(root, "mimo");
  const vscode = put(path.join(env.VSCODE_USER_DIR, "chatLanguageModels.json"));
  const profile = put(path.join(env.VSCODE_USER_DIR, "profiles", "personal", "chatLanguageModels.json"));
  const separate = put(path.join(root, "chosen", "models.json"));
  const mimo = put(path.join(env.MIMOCODE_HOME, "config", "mimocode.jsonc"));
  const projectMimo = put(path.join(projectDir, ".mimocode", "mimocode.json"));
  put(path.join(env.MIMOCODE_HOME, "data", "auth.json"));
  put(path.join(home, ".config", "mimocode", "mimocode.jsonc"));

  assert.deepEqual(restoreTargets(options), [target("vscode", vscode, true), target("vscode", profile, true),
    target("mimo", projectMimo), target("mimo", mimo)]);
  assert.deepEqual(restoreTargets({ ...options, vscodePath: separate }), [
    target("vscode", separate, true), target("mimo", projectMimo), target("mimo", mimo),
  ]);
  assert.deepEqual(restoreTargets({ ...options, vscodePath: path.join(root, "missing") }), [
    target("mimo", projectMimo), target("mimo", mimo),
  ]);
});

test("restore selects documented macOS and Windows profile directories", (t) => {
  const options = fixture(t);
  const { root, home } = options;
  const support = path.join(home, "Library", "Application Support");
  const macModels = put(path.join(support, "Code", "User", "chatLanguageModels.json"));
  const macClaude = put(path.join(support, "Claude-3p", "configLibrary", "_meta.json"));
  const roaming = path.join(root, "roaming");
  const local = path.join(root, "local");
  const winModels = put(path.join(roaming, "Code", "User", "chatLanguageModels.json"));
  const winClaude = put(path.join(local, "Claude-3p", "configLibrary", "_meta.json"));
  const winDefault = put(path.join(home, "AppData", "Local", "Claude-3p", "configLibrary", "_meta.json"));

  assert.deepEqual(restoreTargets({ ...options, platform: "darwin" }), [
    target("vscode", macModels, true), target("claude-desktop", macClaude),
  ]);
  assert.deepEqual(restoreTargets({ ...options, platform: "win32", env: { APPDATA: roaming, LOCALAPPDATA: local } }), [
    target("vscode", winModels, true), target("claude-desktop", winClaude),
  ]);
  assert.deepEqual(restoreTargets({ ...options, platform: "win32" }), [target("claude-desktop", winDefault)]);
});

test("restore lists missing configurations only when supported backup or receipt artifacts exist", (t) => {
  const options = fixture(t);
  const { home, projectDir } = options;
  assert.deepEqual(restoreTargets(options), []);
  const user = path.join(home, ".config", "Code", "User");
  const models = path.join(user, "profiles", "deleted", "chatLanguageModels.json");
  const providers = path.join(home, ".copilot", "providers.json");
  const opencode = path.join(projectDir, ".opencode", "opencode.json");
  const mimo = path.join(projectDir, "mimocode.jsonc");
  const claude = path.join(home, ".config", "Claude-3p", "configLibrary", "831aa6f3-9568-48c7-b922-dca1643bb48d.json");
  put(models + ".agentmodelkit.rollback.json");
  put(providers + ".agentmodelkit.restore.local.json");
  put(opencode + "-pbai4devs.bak");
  put(mimo + ".f2e6fc0e-1c1c-4fcf-a472-4b6c45ba0084-pbai4devs.bak");
  put(claude + ".bak");
  put(path.join(home, ".codex", "config.toml.backup"));
  put(path.join(projectDir, "mimocode.json.bak.old"));
  fs.mkdirSync(path.join(user, "chatLanguageModels.json.bak"));

  assert.deepEqual(restoreTargets(options), [
    target("vscode", models, true), target("copilot-cli", providers, true), target("opencode", opencode, true),
    target("mimo", mimo), target("claude-desktop", claude),
  ]);
  for (const file of [models, providers, opencode, mimo, claude]) assert.equal(fs.existsSync(file), false);
});

test("restore ignores linked profile entries and nonregular configuration leaves", { skip: process.platform === "win32" }, (t) => {
  const options = fixture(t);
  const { root, home, projectDir } = options;
  const profiles = path.join(home, ".config", "Code", "User", "profiles");
  const elsewhere = path.join(root, "elsewhere");
  const unrelated = put(path.join(elsewhere, "chatLanguageModels.json"));
  fs.mkdirSync(profiles, { recursive: true });
  fs.symlinkSync(elsewhere, path.join(profiles, "linked"), "dir");
  fs.symlinkSync(unrelated, path.join(projectDir, "opencode.json"));
  fs.symlinkSync(unrelated, path.join(projectDir, "mimocode.json.bak"));
  assert.deepEqual(restoreTargets(options), []);
});
