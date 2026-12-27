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
  for (const preview of [await restore(), await restore("--dry-run")]) {
    assert.deepEqual(new Set(preview.clients), new Set(["vscode", "copilot-cli", "opencode"]));
    assert.equal(preview.dryRun, true);
  }
  assert.deepEqual(files.map((file) => fs.readFileSync(file)), activeBytes);
  const applied = await restore("--apply");
  assert.equal(applied.dryRun, false);
  assert.ok(files.every((file) => !fs.existsSync(file)));
  assert.deepEqual(files.map((file) => fs.readFileSync(`${file}-pbai4devs.bak`)), activeBytes);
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
  await restore("--apply");
  assert.deepEqual(fs.readFileSync(model), firstSetup);
  assert.equal((await restore()).alreadyRestored, true);
  await restore(pathToFileURL(backup).href, "--apply");
  assert.deepEqual(fs.readFileSync(model), original);
  assert.equal(fs.existsSync(`${model}.agentmodelkit.json`), false);
  assert.ok(copies.every((name) => backups().includes(name)));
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
  assert.deepEqual(new Set((await restore("--apply")).clients), new Set(["vscode", "copilot-cli", "opencode"]));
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
  await runCli(["restore", `${sidecar}-pbai4devs.bak`, "--project-dir", other, "--apply"], env, { home: root });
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
  await assert.rejects(restore("--apply"), /Configuration changed outside AgentModelKit/);
  await assert.rejects(restore(unrecorded.backupPath, "--apply"), /Configuration changed outside AgentModelKit/);
  assert.deepEqual(fs.readFileSync(model), updated);
});

test("a project that is moved or copied keeps its history", async (t) => {
  const { env, project, root } = fixture(t);
  const setup = (dir, modelId) => runCli([
    "init", "--providers", "opencode", "--models", modelId, "--project-dir", dir, "--yes",
  ], env);
  const restore = (dir) => runCli(["restore", "opencode", "--project-dir", dir, "--apply"], env, { home: root });
  const config = (dir) => path.join(dir, ".opencode", "opencode.json");
  const history = (dir) => `${config(dir)}.agentmodelkit.restore.local.json`;
  await setup(project, "glm-5.3");
  const first = fs.readFileSync(config(project));
  await setup(project, "gpt-6.2-sol");
  const second = fs.readFileSync(config(project));
  assert.ok(!fs.readFileSync(history(project), "utf8").includes(path.basename(root)));

  const copy = path.join(root, "copy");
  fs.cpSync(project, copy, { recursive: true });
  const moved = path.join(root, "renamed project");
  fs.renameSync(project, moved);
  await restore(copy);
  assert.deepEqual(fs.readFileSync(config(copy)), first);
  assert.deepEqual(fs.readFileSync(config(moved)), second);
  // A mode that an archive or a copy tool may leave: readable by others, still writable only by its owner.
  fs.chmodSync(history(moved), 0o644);
  await restore(moved);
  assert.deepEqual(fs.readFileSync(config(moved)), first);
  await setup(moved, "gpt-6.2-sol");
  if (process.platform !== "win32") assert.equal(fs.statSync(history(moved)).mode & 0o777, 0o600);
});

test("a history that holds full paths from before still follows its folder", async (t) => {
  const { env, project, root } = fixture(t);
  const setup = (dir, modelId) => runCli([
    "init", "--providers", "opencode", "--models", modelId, "--project-dir", dir, "--yes",
  ], env);
  await setup(project, "glm-5.3");
  const directory = path.join(project, ".opencode");
  const first = fs.readFileSync(path.join(directory, "opencode.json"));
  await setup(project, "gpt-6.2-sol");
  const history = path.join(directory, "opencode.json.agentmodelkit.restore.local.json");
  const full = (file) => file && path.resolve(directory, file);
  const record = JSON.parse(fs.readFileSync(history, "utf8"));
  record.file = full(record.file);
  record.current = Object.fromEntries(Object.entries(record.current).map(([file, state]) => [full(file), state]));
  for (const revision of record.revisions) {
    for (const entry of revision.files) Object.assign(entry, { file: full(entry.file), backup: full(entry.backup) });
  }
  fs.writeFileSync(history, JSON.stringify(record));
  const moved = path.join(root, "renamed project");
  fs.renameSync(project, moved);
  await runCli(["restore", "opencode", "--project-dir", moved, "--apply"], env, { home: root });
  assert.deepEqual(fs.readFileSync(path.join(moved, ".opencode", "opencode.json")), first);
});

test("a history that others may write or that is damaged names its file", async (t) => {
  const { env, project, root } = fixture(t);
  const setup = (modelId) => runCli(["init", "--providers", "opencode", "--models", modelId, "--project-dir", project, "--yes"], env);
  await setup("glm-5.3");
  const history = path.join(project, ".opencode", "opencode.json.agentmodelkit.restore.local.json");
  const explained = (error) => error.message.startsWith("Invalid restore history for ")
    && error.message.includes(`The history is ${history}, and deleting it starts a new one.`);
  if (process.platform !== "win32") {
    fs.chmodSync(history, 0o666);
    await assert.rejects(setup("gpt-6.2-sol"), explained);
    fs.chmodSync(history, 0o600);
  }
  const valid = fs.readFileSync(history, "utf8");
  for (const damaged of ['{"schemaVersion":1}', valid.replace('"opencode.json"', '"../opencode.json"')]) {
    fs.writeFileSync(history, damaged);
    await assert.rejects(setup("gpt-6.2-sol"), explained);
    await assert.rejects(runCli(["restore", "opencode", "--project-dir", project], env, { home: root }), explained);
  }
  fs.rmSync(history);
  await setup("gpt-6.2-sol");
  assert.ok(fs.existsSync(history));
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
  await restore("--apply");
  assert.equal(fs.readFileSync(config, "utf8"), versions[1]);
  assert.equal((await restore("mimocode")).alreadyRestored, true);
  await restore(first.backupPath, "--apply");
  assert.equal(fs.readFileSync(config, "utf8"), versions[0]);
  // The two copies made above, and one for each file that a restore replaced.
  assert.equal(fs.readdirSync(dir).filter((name) => name.endsWith(".bak")).length, 4);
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
  await restore(copy.backupPath, "--apply");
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
      await assert.rejects(runCli(["backup", file, "--apply"], env), /Destination already exists/);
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
  const preview = await restore();
  assert.deepEqual([preview.dryRun, preview.actions.map(({ action }) => action)], [true, ["restore", "remove"]]);
  const unrecorded = await runCli(["backup", model, "--apply"], env);
  const configured = fs.readFileSync(model);
  await assert.rejects(restore(unrecorded.backupPath, "--apply"), /absent from the VS Code rollback receipt/);
  const applied = await restore(`${model}-pbai4devs.bak`, "--apply");
  assert.equal(applied.dryRun, false);
  assert.equal(fs.readFileSync(model, "utf8"), "[]\r\n");
  assert.equal((await restore("vscode")).alreadyRestored, true);
  await restore(applied.actions.find(({ path: file }) => file === model).kept, "--apply");
  assert.deepEqual(fs.readFileSync(model), configured);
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
  await restore(`${model}-pbai4devs.bak`, "--apply");
  assert.deepEqual(fs.readFileSync(model), first);
});

test("a bare restore only previews and never takes a copy the kit did not write", async (t) => {
  const { add, env, model, opencode, providers, restore, settings } = fixture(t);
  await add("glm-5.3", "all");
  const managed = [model, providers, opencode, settings];
  const configured = managed.map((file) => fs.readFileSync(file));
  // Hand-made copies, newer than the run, beside configs the kit never wrote. One is not private.
  const codex = path.join(env.CODEX_HOME, "config.toml");
  const claude = path.join(env.CLAUDE_CONFIG_DIR, "settings.json");
  for (const [file, mode] of [[codex, 0o600], [claude, 0o644]]) {
    fs.mkdirSync(path.dirname(file));
    fs.writeFileSync(file, "current\n", { mode: 0o600 });
    fs.writeFileSync(`${file}.bak`, "old experiment\n", { mode });
    const later = new Date(Date.now() + 60000);
    fs.utimesSync(`${file}.bak`, later, later);
  }
  const preview = await restore();
  assert.equal(preview.dryRun, true);
  assert.deepEqual(new Set(preview.clients), new Set(["vscode", "copilot-cli", "opencode"]));
  assert.deepEqual(managed.map((file) => fs.readFileSync(file)), configured);
  await restore("--apply");
  assert.ok(managed.every((file) => !fs.existsSync(file)));
  assert.deepEqual([codex, claude].map((file) => fs.readFileSync(file, "utf8")), ["current\n", "current\n"]);
});

// A copy of a file the kit never wrote, made by `backup` and dated after the setup.
async function newerCopy({ env }) {
  const file = path.join(env.CODEX_HOME, "config.toml");
  fs.mkdirSync(env.CODEX_HOME);
  fs.writeFileSync(file, "copied\n");
  const { backupPath } = await runCli(["backup", file, "--apply"], env);
  const later = new Date(Date.now() + 60000);
  fs.utimesSync(backupPath, later, later);
  return { file, backupPath };
}

test("a bare restore undoes the recorded setup, not a newer copy made by backup", async (t) => {
  const context = fixture(t);
  const { add, opencode, restore } = context;
  await add("glm-5.3", "all");
  const { file, backupPath } = await newerCopy(context);
  // The file still holds what was copied, so choosing the copy would answer "already restored".
  const preview = await restore();
  assert.deepEqual(new Set(preview.clients), new Set(["vscode", "copilot-cli", "opencode"]));
  assert.equal(preview.alreadyRestored, false);
  // A later hand edit of that file is not overwritten, also once the setup is undone.
  fs.writeFileSync(file, "edited by hand\n");
  await restore("--apply");
  assert.equal(fs.existsSync(opencode), false);
  assert.equal((await restore("--apply")).alreadyRestored, true);
  assert.equal(fs.readFileSync(file, "utf8"), "edited by hand\n");
  // The copy is still restored when its client or its path is named.
  assert.equal((await restore("codex")).actions[0].backup, backupPath);
  await restore(backupPath, "--apply");
  assert.equal(fs.readFileSync(file, "utf8"), "copied\n");
});

test("a setup that only the older VS Code receipt records also comes before a copy made by backup", async (t) => {
  const context = fixture(t);
  const { add, model, restore } = context;
  await add();
  fs.unlinkSync(`${model}.agentmodelkit.restore.local.json`);
  await newerCopy(context);
  assert.deepEqual((await restore()).clients, ["vscode"]);
});

test("naming a client takes back its recorded setup, not a newer copy that backup made of another file", async (t) => {
  const { env, model, opencode, project, restore } = fixture(t);
  const profile = path.join(env.VSCODE_USER_DIR, "profiles", "work", "chatLanguageModels.json");
  await runCli(["add", "--providers", "opencode", "--models", "glm-5.3", "--targets", "vscode,opencode",
    "--vscode-path", profile, "--project-dir", project, "--yes"], env);
  // Files of the same clients that the kit never wrote: the global OpenCode config and the default profile.
  const copies = [];
  for (const file of [path.join(env.XDG_CONFIG_HOME, "opencode", "opencode.json"), model]) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "copied\n");
    const { backupPath } = await runCli(["backup", file, "--apply"], env);
    const later = new Date(Date.now() + 60000);
    fs.utimesSync(backupPath, later, later);
    fs.writeFileSync(file, "edited\n");
    copies.push([file, backupPath]);
  }
  for (const [client, written] of [["opencode", opencode], ["vscode", profile]]) {
    assert.deepEqual((await restore(client, "--apply")).clients, [client]);
    assert.equal(fs.existsSync(written), false);
    assert.equal((await restore(client, "--apply")).alreadyRestored, true);
  }
  for (const [file, backupPath] of copies) {
    assert.equal(fs.readFileSync(file, "utf8"), "edited\n");
    await restore(backupPath, "--apply");
    assert.equal(fs.readFileSync(file, "utf8"), "copied\n");
  }
});

test("restore keeps each file it replaces, and naming a kept copy brings it back", async (t) => {
  const { add, model, restore } = fixture(t);
  await add();
  const first = fs.readFileSync(model);
  await add("gpt-6.2-sol");
  const second = fs.readFileSync(model);
  const applied = await restore("--apply");
  const { kept } = applied.actions.find(({ path: file }) => file === model);
  assert.deepEqual(fs.readFileSync(model), first);
  assert.deepEqual(fs.readFileSync(kept), second);
  assert.equal((await restore()).alreadyRestored, true);
  await restore(kept, "--apply");
  assert.deepEqual(fs.readFileSync(model), second);
  // The named copy undid the restore, so a bare restore takes the last run back again.
  await restore("--apply");
  assert.deepEqual(fs.readFileSync(model), first);
});

test("restoring a loose copy keeps the replaced file and does not pick it up again", async (t) => {
  const { env, project, restore } = fixture(t);
  const file = path.join(project, "mimocode.json");
  fs.writeFileSync(file, "first\n");
  await runCli(["backup", file, "--apply"], env);
  fs.writeFileSync(file, "second\n");
  const { actions: [{ kept }] } = await restore("--apply");
  assert.equal(fs.readFileSync(file, "utf8"), "first\n");
  assert.equal(fs.readFileSync(kept, "utf8"), "second\n");
  assert.equal((await restore("--apply")).alreadyRestored, true);
  await restore(kept, "--apply");
  assert.equal(fs.readFileSync(file, "utf8"), "second\n");
});

test("a copy without the kit's suffix is restored only when named", async (t) => {
  const { env, providers, restore } = fixture(t);
  const current = '{"providers":[],"models":[]}\n';
  fs.mkdirSync(env.COPILOT_HOME);
  fs.writeFileSync(providers, current);
  fs.writeFileSync(`${providers}.bak`, "{}\n", { mode: 0o600 });
  assert.equal((await restore()).unavailable, true);
  await restore(`${providers}.bak`, "--apply");
  assert.equal(fs.readFileSync(providers, "utf8"), "{}\n");
  assert.equal(fs.readFileSync(`${providers}-pbai4devs.bak`, "utf8"), current);
});

test("restore says that nothing was written and names --apply", async (t) => {
  const { add, restore } = fixture(t);
  await add();
  await add("gpt-6.2-sol");
  const lines = [];
  const log = console.log;
  console.log = (line) => lines.push(line);
  try {
    await restore();
    await restore("--apply");
  } finally {
    console.log = log;
  }
  const output = lines.join("\n");
  assert.match(output, /^Restore preview\n(?:  .+\n)+Nothing was written\..*--apply/);
  assert.match(output, /Configuration restored\n[\s\S]*  Kept: .+-pbai4devs\.bak/);
  await assert.rejects(restore("--apply", "--dry-run"), /--apply \| --dry-run/);
});

test("a copy name used again after a deletion restores the run that wrote it last", async (t) => {
  const { add, model, restore } = fixture(t);
  await add();
  await add("gpt-6.2-sol");
  fs.rmSync(`${model}-pbai4devs.bak`);
  const second = fs.readFileSync(model);
  await add("gpt-5");
  assert.deepEqual(fs.readFileSync(`${model}-pbai4devs.bak`), second);
  await restore(`${model}-pbai4devs.bak`, "--apply");
  assert.deepEqual(fs.readFileSync(model), second);
});

test("a note left beside a deleted copy does not block the next restore", async (t) => {
  const { env, project, restore } = fixture(t);
  const file = path.join(project, "mimocode.json");
  fs.writeFileSync(file, "first\n");
  await runCli(["backup", file, "--apply"], env);
  fs.rmSync(`${file}-pbai4devs.bak`);
  fs.writeFileSync(`${file}.bak`, "older\n", { mode: 0o600 });
  const { actions: [{ kept }] } = await restore(`${file}.bak`, "--apply");
  assert.equal(fs.readFileSync(file, "utf8"), "older\n");
  assert.equal(fs.readFileSync(kept, "utf8"), "first\n");
});

test("naming the copy kept of a removed file brings the setup back", async (t) => {
  const { add, model, opencode, providers, restore, settings } = fixture(t);
  await add("glm-5.3", "all");
  const files = [model, providers, opencode, settings];
  const configured = files.map((file) => fs.readFileSync(file));
  const { actions } = await restore("--apply");
  assert.ok(files.every((file) => !fs.existsSync(file)));
  for (const file of [model, providers, opencode]) {
    await restore(actions.find((action) => action.path === file).kept, "--apply");
  }
  assert.deepEqual(files.map((file) => fs.readFileSync(file)), configured);
});

test("a note left beside a deleted copy does not stop the next backup", async (t) => {
  const { env, project } = fixture(t);
  const file = path.join(project, "mimocode.json");
  fs.writeFileSync(file, "first\n");
  await runCli(["backup", file, "--apply"], env);
  fs.rmSync(`${file}-pbai4devs.bak`);
  const { backupPath } = await runCli(["backup", file, "--apply"], env);
  assert.equal(fs.readFileSync(backupPath, "utf8"), "first\n");
});

test("a bare restore does not write a run back after copies were named back and forth", async (t) => {
  const { add, model, restore } = fixture(t);
  const kept = ({ actions }) => actions.find(({ path: file }) => file === model).kept;
  fs.mkdirSync(path.dirname(model));
  fs.writeFileSync(model, "[]\n");
  await add();
  await add("gpt-6.2-sol");
  // Back to before the first setup, then that undone, then undone again.
  const back = await restore(`${model}-pbai4devs.bak`, "--apply");
  const forth = await restore(kept(back), "--apply");
  await restore(kept(forth), "--apply");
  assert.equal(fs.readFileSync(model, "utf8"), "[]\n");
  assert.equal((await restore()).alreadyRestored, true);
});

test("a copy made by backup can be named on a client with history", async (t) => {
  const { env, opencode, project, restore } = fixture(t);
  const setup = (modelId) => runCli(["init", "--providers", "opencode", "--models", modelId, "--project-dir", project, "--yes"], env);
  const read = () => fs.readFileSync(opencode, "utf8");
  await setup("glm-5.3");
  const first = read();
  const { backupPath } = await runCli(["backup", opencode, "--apply"], env);
  await setup("gpt-6.2-sol");
  const second = read();
  await setup("gpt-5");
  const third = read();

  assert.equal((await restore(backupPath)).dryRun, true);
  assert.equal(read(), third);
  const { actions: [{ kept }] } = await restore(backupPath, "--apply");
  assert.equal(read(), first);
  // The file is now older than the last run, so a bare restore must not write what came before that run.
  assert.equal((await restore()).alreadyRestored, true);
  await restore(kept, "--apply");
  assert.equal(read(), third);
  await restore("--apply");
  assert.equal(read(), second);
});

test("a backup copy of content the kit replaced brings the ownership file back with it", async (t) => {
  const { env, opencode, project, restore } = fixture(t);
  const add = (...args) => runCli(["add", "--providers", "opencode", "--targets", "opencode",
    "--project-dir", project, "--yes", ...args], env);
  const folder = path.dirname(opencode);
  const sidecar = path.join(folder, "agentmodelkit-models.json");
  await add("--tier", "go");
  const configured = [fs.readFileSync(opencode), fs.readFileSync(sidecar)];
  const { backupPath } = await runCli(["backup", opencode, "--apply"], env);
  await add("--models", "glm-5.3", "--replace");
  const copied = fs.readFileSync(backupPath);
  fs.writeFileSync(backupPath, "{}\n");
  await assert.rejects(restore(backupPath, "--apply"), /Backup missing, changed, or not private/);
  fs.writeFileSync(backupPath, copied);
  // The named copy is enough for its own file.
  for (const name of fs.readdirSync(folder)) {
    if (/^opencode\.json\.[0-9a-f-]{36}-pbai4devs\.bak$/.test(name)) fs.rmSync(path.join(folder, name));
  }
  await restore(backupPath, "--apply");
  assert.deepEqual([fs.readFileSync(opencode), fs.readFileSync(sidecar)], configured);
  assert.equal((await restore()).alreadyRestored, true);
  // With only the config back, the providers that returned would count as made by hand and stop this run.
  await add("--tier", "go");
});

test("a backup copy of what the kit wrote brings the ownership file back after a hand edit too", async (t) => {
  const { env, opencode, project, restore } = fixture(t);
  const add = (...args) => runCli(["add", "--providers", "opencode", "--targets", "opencode",
    "--project-dir", project, "--yes", ...args], env);
  const sidecar = path.join(path.dirname(opencode), "agentmodelkit-models.json");
  await add("--tier", "go");
  const configured = [fs.readFileSync(opencode), fs.readFileSync(sidecar)];
  const { backupPath } = await runCli(["backup", opencode, "--apply"], env);
  fs.appendFileSync(opencode, "\n");
  // The next run records the edited file as what it replaced, and drops the Go providers.
  await add("--tier", "payg", "--replace");
  await restore(backupPath, "--apply");
  assert.deepEqual([fs.readFileSync(opencode), fs.readFileSync(sidecar)], configured);
  assert.equal((await restore()).alreadyRestored, true);
  await add("--tier", "go");
});

test("a named backup of a hand edit the history never saw stays after a bare restore", async (t) => {
  const { env, opencode, project, restore } = fixture(t);
  const setup = (modelId) => runCli(["init", "--providers", "opencode", "--models", modelId, "--project-dir", project, "--yes"], env);
  await setup("glm-5.3");
  fs.appendFileSync(opencode, "\n");
  const edited = fs.readFileSync(opencode);
  const { backupPath } = await runCli(["backup", opencode, "--apply"], env);
  fs.appendFileSync(opencode, "\n");
  await setup("gpt-5");
  await restore(backupPath, "--apply");
  assert.deepEqual(fs.readFileSync(opencode), edited);
  assert.equal((await restore()).alreadyRestored, true);
});

test("a named backup that brings the last run back can be taken back again", async (t) => {
  const { env, opencode, project, restore } = fixture(t);
  await runCli(["init", "--providers", "opencode", "--models", "glm-5.3", "--project-dir", project, "--yes"], env);
  const configured = fs.readFileSync(opencode);
  const { backupPath } = await runCli(["backup", opencode, "--apply"], env);
  await restore("--apply");
  assert.equal(fs.existsSync(opencode), false);
  await restore(backupPath, "--apply");
  assert.deepEqual(fs.readFileSync(opencode), configured);
  await restore("--apply");
  assert.equal(fs.existsSync(opencode), false);
});

test("on a client with history, a named copy never overwrites an outside edit and must be one the kit made", async (t) => {
  const { env, opencode, project, restore } = fixture(t);
  await runCli(["init", "--providers", "opencode", "--models", "glm-5.3", "--project-dir", project, "--yes"], env);
  const { backupPath } = await runCli(["backup", opencode, "--apply"], env);
  const copied = fs.readFileSync(backupPath);
  fs.appendFileSync(opencode, "\n");
  const edited = fs.readFileSync(opencode);
  await assert.rejects(restore(backupPath, "--apply"), /Configuration changed outside AgentModelKit/);
  fs.writeFileSync(opencode, copied);
  // A copy without the kit's note, such as one made by hand, stays refused, and so does a changed one.
  fs.writeFileSync(`${opencode}.bak`, "{}\n", { mode: 0o600 });
  await assert.rejects(restore(`${opencode}.bak`, "--apply"), /absent from the AgentModelKit history/);
  fs.writeFileSync(backupPath, "{}\n");
  await assert.rejects(restore(backupPath, "--apply"), /Backup missing, changed, or not private/);
  assert.deepEqual(fs.readFileSync(opencode), copied);
  assert.notDeepEqual(edited, copied);
});

test("the copies made by rollback undo it when named", async (t) => {
  const { add, env, model, restore } = fixture(t);
  await add();
  const first = fs.readFileSync(model);
  await add("gpt-6.2-sol");
  const second = fs.readFileSync(model);
  const { backups } = await runCli(["rollback", "vscode", "--apply"], env);
  assert.deepEqual(fs.readFileSync(model), first);
  assert.equal((await restore()).alreadyRestored, true);

  const copy = backups.find((file) => /^chatLanguageModels\.json(?:\.[0-9a-f-]{36})?-pbai4devs\.bak$/.test(path.basename(file)));
  await restore(copy, "--apply");
  assert.deepEqual(fs.readFileSync(model), second);
  // Undoing the rollback also puts its receipt back, so the run can be rolled back again.
  await runCli(["rollback", "vscode", "--apply"], env);
  assert.deepEqual(fs.readFileSync(model), first);
});

test("a configuration named in place of one of its copies is answered as such, not as a damaged note", async (t) => {
  const { add, model, opencode, providers, restore } = fixture(t);
  await add("glm-5.3", "all");
  // Beside a configuration, the file named like the note of a copy is its history.
  for (const file of [model, opencode, providers]) {
    await assert.rejects(restore(file), /Choose an AgentModelKit backup file ending in \.bak/);
  }
});

test("every copy of a saved key can be restored by name", async (t) => {
  const { env, restore } = fixture(t);
  const save = (key) => runCli([
    "add", "--providers", "opencode", "--models", "glm-5.3", "--targets", "copilot-cli", "--key", key, "--yes",
  ], env);
  for (const key of ["key-one", "key-two", "key-three"]) await save(key);
  const saved = path.join(env.COPILOT_HOME, "opencode.key");
  const versioned = fs.readdirSync(env.COPILOT_HOME).filter((name) => /^opencode\.key\.[0-9a-f-]{36}-pbai4devs\.bak$/.test(name));
  assert.equal(versioned.length, 1);
  const copy = path.join(env.COPILOT_HOME, versioned[0]);

  // A file that really has that name keeps the choice open, so nothing is written.
  const sibling = copy.replace(/-pbai4devs\.bak$/, "");
  fs.writeFileSync(sibling, "another file\n");
  await assert.rejects(restore(copy, "--apply"), /Cannot determine the original file/);
  fs.rmSync(sibling);

  await restore(copy, "--apply");
  assert.equal(fs.readFileSync(saved, "utf8"), "key-two\n");
  await restore(`${saved}-pbai4devs.bak`, "--apply");
  assert.equal(fs.readFileSync(saved, "utf8"), "key-one\n");
});
