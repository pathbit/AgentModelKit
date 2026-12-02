import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { runCli } from "../src/cli.mjs";

function fixture(t) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "amk-restore-")));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project with spaces");
  const env = {
    COPILOT_HOME: path.join(root, "copilot"), VSCODE_USER_DIR: path.join(root, "vscode"),
    XDG_CONFIG_HOME: path.join(root, "config"), MIMOCODE_HOME: path.join(root, "mimo"),
    CODEX_HOME: path.join(root, "codex"), CLAUDE_CONFIG_DIR: path.join(root, "claude"),
    LOCALAPPDATA: path.join(root, "appdata"),
  };
  fs.mkdirSync(project);
  const key = path.join(root, "shared.key");
  fs.writeFileSync(key, "synthetic-key");
  const model = path.join(env.VSCODE_USER_DIR, "chatLanguageModels.json");
  const providers = path.join(env.COPILOT_HOME, "providers.json");
  const settings = path.join(env.COPILOT_HOME, "settings.json");
  const opencode = path.join(project, ".opencode", "opencode.json");
  const restore = (...args) => runCli(["restore", "--project-dir", project, ...args], env, { home: root });
  const add = (modelId = "glm-5.3", targets = "vscode") => runCli([
    "add", "--providers", "opencode", "--tiers", "payg", "--models", modelId,
    "--targets", targets, "--key-file", key, "--no-save-key", "--yes",
    ...(targets === "all" ? ["--project-dir", project, "--default-model", modelId] : []),
  ], env);
  return { add, env, key, model, opencode, project, providers, restore, root, settings };
}

test("restore without a path undoes one setup across all configured clients", async (t) => {
  const { add, key, model, opencode, providers, restore, settings } = fixture(t);
  assert.equal((await restore()).unavailable, true);
  await add("glm-5.3", "all");
  const files = [model, providers, opencode, settings];
  const activeBytes = files.map((file) => fs.readFileSync(file));
  const preview = await restore("--dry-run");
  assert.deepEqual(new Set(preview.clients), new Set(["vscode", "copilot-cli", "opencode"]));
  assert.equal(preview.dryRun, true);
  assert.deepEqual(files.map((file) => fs.readFileSync(file)), activeBytes);
  const applied = await restore();
  assert.equal(applied.dryRun, false);
  assert.ok(files.every((file) => !fs.existsSync(file) && !fs.existsSync(`${file}-pbai4devs.bak`)));
  assert.equal(fs.readFileSync(key, "utf8"), "synthetic-key");
  assert.equal((await restore()).alreadyRestored, true);
});

test("restore can choose an older tracked backup by file URL and restore its related state", async (t) => {
  const { add, model, restore } = fixture(t);
  fs.mkdirSync(path.dirname(model));
  const original = Buffer.from('[]\r\n');
  fs.writeFileSync(model, original);
  if (process.platform !== "win32") fs.chmodSync(model, 0o640);
  await add();
  const firstSetup = fs.readFileSync(model);
  await add("gpt-6.2-sol");
  const backup = `${model}-pbai4devs.bak`;
  const backups = () => fs.readdirSync(path.dirname(model)).filter((name) => name.endsWith(".bak")).sort();
  const copies = backups();
  await restore();
  assert.deepEqual(fs.readFileSync(model), firstSetup);
  assert.equal((await restore()).alreadyRestored, true);
  await restore(pathToFileURL(backup).href);
  assert.deepEqual(fs.readFileSync(model), original);
  assert.equal(fs.existsSync(`${model}.agentmodelkit.json`), false);
  assert.deepEqual(backups(), copies);
  if (process.platform !== "win32") assert.equal(fs.statSync(model).mode & 0o777, 0o640);
});

test("an adjacent Copilot settings backup cannot override the recorded combined restore", async (t) => {
  const { add, model, opencode, providers, restore, settings } = fixture(t);
  await add("glm-5.3", "all");
  const files = [model, opencode, providers, settings];
  const originals = files.map((file) => fs.readFileSync(file));
  await add("gpt-6.2-sol", "all");
  const after = new Date(Date.now() + 10000);
  fs.utimesSync(`${settings}-pbai4devs.bak`, after, after);
  assert.deepEqual(new Set((await restore()).clients), new Set(["vscode", "copilot-cli", "opencode"]));
  assert.deepEqual(files.map((file) => fs.readFileSync(file)), originals);
});

test("an explicit OpenCode sidecar backup restores both files outside the current project", async (t) => {
  const { add, env, opencode, root } = fixture(t);
  await add("glm-5.3", "all");
  const sidecar = path.join(path.dirname(opencode), "agentmodelkit-models.json");
  const original = [opencode, sidecar].map((file) => fs.readFileSync(file));
  await add("gpt-6.2-sol", "all");
  const other = path.join(root, "other project");
  fs.mkdirSync(other);
  await runCli(["restore", `${sidecar}-pbai4devs.bak`, "--project-dir", other], env, { home: root });
  assert.deepEqual([opencode, sidecar].map((file) => fs.readFileSync(file)), original);
  assert.deepEqual(fs.readdirSync(other), []);
});

test("restore refuses changes made outside a recorded configuration", async (t) => {
  const { add, env, model, restore } = fixture(t);
  await add();
  const unrecorded = await runCli(["backup", model, "--apply"], env);
  fs.appendFileSync(model, "\n");
  const updated = fs.readFileSync(model);
  await assert.rejects(restore(), /Configuration changed outside AgentModelKit/);
  await assert.rejects(restore(unrecorded.backupPath), /absent from the AgentModelKit history/);
  assert.deepEqual(fs.readFileSync(model), updated);
});

test("restore discovers MiMo project copies and accepts a specific local backup", async (t) => {
  const { env, project, restore } = fixture(t);
  const dir = path.join(project, ".mimocode");
  fs.mkdirSync(dir);
  const config = path.join(dir, "mimocode.jsonc");
  const versions = ["// initial\r\n{}\r\n", "// second\n{}\n", "// working\n{}\n"];
  fs.writeFileSync(config, versions[0]);
  const first = await runCli(["backup", config, "--apply"], env);
  fs.writeFileSync(config, versions[1]);
  const second = await runCli(["backup", config, "--apply"], env);
  fs.utimesSync(first.backupPath, new Date(10000), new Date(10000));
  fs.utimesSync(second.backupPath, new Date(20000), new Date(20000));
  fs.writeFileSync(config, versions[2]);
  await restore();
  assert.equal(fs.readFileSync(config, "utf8"), versions[1]);
  assert.equal((await restore("mimocode")).alreadyRestored, true);
  await restore(first.backupPath);
  assert.equal(fs.readFileSync(config, "utf8"), versions[0]);
  assert.equal(fs.readdirSync(dir).filter((name) => name.endsWith(".bak")).length, 2);
  await assert.rejects(restore("https://example.test/mimocode.jsonc.bak"), /local backup path/);
});

test("a backup name with a UUID in the original filename cannot overwrite a sibling", async (t) => {
  const { env, project, restore } = fixture(t);
  const sibling = path.join(project, "configuration");
  const file = sibling + ".243beba0-9bb9-43dc-bc07-74cfa4808026";
  fs.writeFileSync(file, "original");
  const copy = await runCli(["backup", file, "--apply"], env);
  fs.writeFileSync(file, "working");
  fs.writeFileSync(sibling, "sibling original");
  await runCli(["backup", sibling, "--apply"], env);
  fs.writeFileSync(sibling, "untouched");
  fs.unlinkSync(file);
  await restore(copy.backupPath);
  assert.equal(fs.readFileSync(sibling, "utf8"), "untouched");
  assert.equal(fs.readFileSync(file, "utf8"), "original");
  fs.unlinkSync(`${copy.backupPath}.agentmodelkit.restore.local.json`);
  await assert.rejects(restore(copy.backupPath), /Cannot determine the original file/);
  fs.unlinkSync(file);
  await assert.rejects(restore(copy.backupPath), /Cannot determine the original file/);
  assert.equal(fs.readFileSync(sibling, "utf8"), "untouched");
});

test("manual backup publication keeps concurrent destinations intact", async (t) => {
  const { env, project } = fixture(t);
  const file = path.join(project, "mimocode.json");
  const backup = file + "-pbai4devs.bak";
  const receipt = backup + ".agentmodelkit.restore.local.json";
  fs.writeFileSync(file, "{}");
  const link = fs.linkSync;
  for (const chosen of [backup, receipt]) {
    fs.linkSync = (staged, destination) => {
      if (destination === chosen) fs.writeFileSync(chosen, "concurrent file");
      return link(staged, destination);
    };
    try {
      await assert.rejects(runCli(["backup", file, "--apply"], env), /Backup destination already exists/);
    } finally {
      fs.linkSync = link;
    }
    assert.equal(fs.readFileSync(chosen, "utf8"), "concurrent file");
    assert.equal(fs.existsSync(chosen === backup ? receipt : backup), false);
    fs.unlinkSync(chosen);
  }
  assert.deepEqual(fs.readdirSync(project), ["mimocode.json"]);
});

test("restore can use the VS Code receipt from before the new history format", async (t) => {
  const { add, env, model, restore } = fixture(t);
  fs.mkdirSync(path.dirname(model));
  fs.writeFileSync(model, "[]\r\n");
  await add();
  fs.unlinkSync(`${model}.agentmodelkit.restore.local.json`);
  const unrecorded = await runCli(["backup", model, "--apply"], env);
  await assert.rejects(restore(unrecorded.backupPath), /absent from the VS Code rollback receipt/);
  assert.equal((await restore(`${model}-pbai4devs.bak`)).dryRun, false);
  assert.equal(fs.readFileSync(model, "utf8"), "[]\r\n");
  assert.equal((await restore("vscode")).alreadyRestored, true);
});

test("the legacy VS Code rollback keeps the restore history consistent", async (t) => {
  const { add, env, model, restore } = fixture(t);
  fs.mkdirSync(path.dirname(model));
  const first = Buffer.from("[]\r\n");
  fs.writeFileSync(model, first);
  await add();
  await add("gpt-6.2-sol");
  await runCli(["rollback", "vscode", "--apply"], env);
  assert.equal((await restore("vscode")).alreadyRestored, true);
  await restore(`${model}-pbai4devs.bak`);
  assert.deepEqual(fs.readFileSync(model), first);
});
