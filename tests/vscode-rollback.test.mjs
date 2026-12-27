import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { runCli } from "../src/cli.mjs";

function fixture(t) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "agentmodelkit-vscode-rollback-")));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const env = { VSCODE_USER_DIR: path.join(root, "default"), COPILOT_HOME: path.join(root, "copilot") };
  const profile = path.join(root, "isolated profile");
  const file = path.join(profile, "chatLanguageModels.json");
  const state = `${file}.agentmodelkit.json`;
  const receipt = `${file}.agentmodelkit.rollback.json`;
  const configure = (model = "glm-5.3", key = "test-key") => runCli([
    "opencode", "vscode", "--tiers", "payg", "--models", model,
    "--key", key, "--no-save-key", "--yes", "--vscode-path", file,
  ], env);
  const rollback = (...args) => runCli(["rollback", "vscode", "--vscode-path", file, ...args], env);
  const compareFiles = () => Object.fromEntries(fs.readdirSync(profile).sort().map((name) =>
    [name, fs.readFileSync(path.join(profile, name))]));
  return { root, env, profile, file, state, receipt, configure, rollback, compareFiles };
}

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const mode = (file) => fs.statSync(file).mode & 0o777;
const directoryLink = (target, alias) => fs.symlinkSync(target, alias, process.platform === "win32" ? "junction" : "dir");
const directoryFiles = (dir) => Object.fromEntries(fs.readdirSync(dir).sort().map((name) => [name, fs.readFileSync(path.join(dir, name))]));

test("rollback previews and restores the exact prior VS Code files for an explicit profile", async (t) => {
  const { env, profile, file, state, receipt, configure, rollback, compareFiles } = fixture(t);
  fs.mkdirSync(profile, { recursive: true });
  const originalModels = '\uFEFF[\r\n  { "name": "Native", "vendor": "copilot", "models": [] }\r\n]\r\n';
  const originalState = "[\r\n]\r\n";
  fs.writeFileSync(file, originalModels);
  fs.writeFileSync(state, originalState);
  fs.chmodSync(file, 0o640);
  fs.chmodSync(state, 0o644);
  const settings = path.join(profile, "settings.json");
  fs.writeFileSync(settings, '{"keep":"human settings"}\n');
  fs.mkdirSync(env.VSCODE_USER_DIR, { recursive: true });
  const defaultFile = path.join(env.VSCODE_USER_DIR, "chatLanguageModels.json");
  fs.writeFileSync(defaultFile, "default profile sentinel");

  await configure();
  assert.equal(readJson(receipt).profile, path.basename(file));
  assert.equal(fs.readFileSync(file + "-pbai4devs.bak", "utf8"), originalModels);
  assert.equal(fs.readFileSync(state + "-pbai4devs.bak", "utf8"), originalState);
  assert.equal(fs.readFileSync(receipt, "utf8").includes("test-key"), false);
  const configured = compareFiles();
  const preview = await rollback();
  assert.equal(preview.dryRun, true);
  assert.deepEqual(preview.actions, [{ path: file, action: "restore" }, { path: state, action: "restore" }]);
  assert.deepEqual(compareFiles(), configured);

  const result = await rollback("--apply");
  assert.equal(result.dryRun, false);
  assert.ok(result.backups.some((backup) => /^chatLanguageModels\.json\.[0-9a-f-]{36}-pbai4devs\.bak$/.test(path.basename(backup))));
  assert.equal(fs.readFileSync(file, "utf8"), originalModels);
  assert.equal(fs.readFileSync(state, "utf8"), originalState);
  assert.equal(fs.readFileSync(file + "-pbai4devs.bak", "utf8"), originalModels);
  assert.equal(fs.readFileSync(state + "-pbai4devs.bak", "utf8"), originalState);
  assert.equal(fs.readFileSync(settings, "utf8"), '{"keep":"human settings"}\n');
  assert.equal(fs.readFileSync(defaultFile, "utf8"), "default profile sentinel");
  assert.equal(fs.existsSync(env.COPILOT_HOME), false);
  assert.equal(readJson(receipt).rolledBack, true);
  if (process.platform !== "win32") {
    assert.equal(mode(file), 0o640);
    assert.equal(mode(state), 0o644);
    assert.ok(result.backups.every((backup) => mode(backup) === 0o600));
  }
  const restored = compareFiles();
  await assert.rejects(rollback("--apply"), /already rolled back/);
  assert.deepEqual(compareFiles(), restored);
});

test("rollback of the first installation removes only the files AgentModelKit created", async (t) => {
  const { profile, file, state, receipt, configure, rollback, compareFiles } = fixture(t);
  await configure();
  const beforeRepeat = compareFiles();
  await configure();
  assert.deepEqual(compareFiles(), beforeRepeat);
  const unrelated = path.join(profile, "unrelated.txt");
  fs.writeFileSync(unrelated, "keep");

  const configured = compareFiles();
  assert.deepEqual((await rollback("--dry-run")).actions, [{ path: file, action: "remove" }, { path: state, action: "remove" }]);
  assert.deepEqual(compareFiles(), configured);
  await rollback("--apply");
  assert.equal(fs.existsSync(file), false);
  assert.equal(fs.existsSync(state), false);
  assert.equal(fs.readFileSync(unrelated, "utf8"), "keep");
  assert.equal(readJson(receipt).rolledBack, true);
  assert.deepEqual(fs.readFileSync(file + "-pbai4devs.bak"), configured[path.basename(file)]);
  assert.deepEqual(fs.readFileSync(state + "-pbai4devs.bak"), configured[path.basename(state)]);
});

test("rollback checks both VS Code hashes and both backup identities before writing", async (t) => {
  const { file, state, receipt, configure, rollback, compareFiles } = fixture(t);
  await configure();
  await configure("gpt-6.2-sol");
  const modified = fs.readFileSync(state);
  fs.appendFileSync(state, "\n");
  const divergent = compareFiles();
  await assert.rejects(rollback("--apply"), /VS Code files changed/);
  assert.deepEqual(compareFiles(), divergent);
  fs.writeFileSync(state, modified);

  const originalBackup = fs.readFileSync(file + "-pbai4devs.bak");
  fs.writeFileSync(file + "-pbai4devs.bak", "different bytes");
  const badBackup = compareFiles();
  await assert.rejects(rollback("--apply"), /backup is missing, changed, or not private/);
  assert.deepEqual(compareFiles(), badBackup);
  fs.writeFileSync(file + "-pbai4devs.bak", originalBackup);

  const originalReceipt = readJson(receipt);
  fs.writeFileSync(receipt, JSON.stringify({ ...originalReceipt, profile: path.join(path.dirname(file), "another.json") }));
  const foreign = compareFiles();
  await assert.rejects(rollback("--apply"), /Invalid VS Code rollback receipt/);
  assert.deepEqual(compareFiles(), foreign);
});

test("rollback refuses older profiles without receipts and never accepts unrelated flags", async (t) => {
  const { env, profile, file, rollback, compareFiles } = fixture(t);
  fs.mkdirSync(profile, { recursive: true });
  fs.writeFileSync(file, "[]\n");
  fs.writeFileSync(file + ".bak", "[]\n");
  const original = compareFiles();
  await assert.rejects(rollback("--apply"), /No verified AgentModelKit transaction/);
  await assert.rejects(rollback("--apply", "--dry-run"), /Use rollback vscode/);
  await assert.rejects(rollback("--apply", "--targets", "opencode"), /Use rollback vscode/);
  await assert.rejects(runCli(["rollback", "copilot", "--vscode-path", file, "--apply"], env), /Use rollback vscode/);
  assert.deepEqual(compareFiles(), original);
});

test("rollback restores from both legacy backup names referenced by a verified receipt", async (t) => {
  const { file, state, receipt, configure, rollback } = fixture(t);
  await configure();
  const paths = [file, state];
  const originals = paths.map((candidate) => fs.readFileSync(candidate));
  await configure("gpt-6.2-sol");

  const previous = readJson(receipt);
  const legacySuffixes = [".bak", ".243beba0-9bb9-43dc-bc07-74cfa4808026.bak"];
  const legacyPaths = paths.map((candidate, index) => candidate + legacySuffixes[index]);
  for (const [index, legacyPath] of legacyPaths.entries()) {
    const entry = previous.files[index];
    fs.renameSync(path.join(path.dirname(file), entry.backup), legacyPath);
    entry.backup = path.basename(legacyPath);
  }
  fs.writeFileSync(receipt, JSON.stringify(previous));

  await rollback("--apply");
  for (const [index, candidate] of paths.entries()) {
    assert.deepEqual(fs.readFileSync(candidate), originals[index]);
    assert.deepEqual(fs.readFileSync(legacyPaths[index]), originals[index]);
    assert.ok(fs.existsSync(candidate + "-pbai4devs.bak"));
  }
});

test("rollback checks the sidecar even when the saved configuration transaction left it unchanged", async (t) => {
  const { file, state, receipt, configure, rollback, compareFiles } = fixture(t);
  await configure();
  await configure("glm-5.3", "rotation-fixture");
  assert.deepEqual(readJson(receipt).files.map(({ changed }) => changed), [true, false]);
  assert.deepEqual((await rollback()).actions, [{ path: file, action: "restore" }]);
  fs.appendFileSync(state, "\n");
  const divergent = compareFiles();
  await assert.rejects(rollback("--apply"), /VS Code files changed/);
  assert.deepEqual(compareFiles(), divergent);
});

test("rollback refuses permission-only changes in the VS Code files", { skip: process.platform === "win32" }, async (t) => {
  const { file, state, receipt, configure, rollback, compareFiles } = fixture(t);
  await configure();
  await configure("glm-5.3", "rotation-fixture");
  const { files } = readJson(receipt);
  assert.deepEqual(files.map(({ changed }) => changed), [true, false]);
  assert.deepEqual(files.map(({ afterMode }) => afterMode), [mode(file), mode(state)]);
  const original = compareFiles();
  for (const [index, candidate] of [file, state].entries()) {
    const expected = files[index].afterMode;
    fs.chmodSync(candidate, expected | 0o040);
    await assert.rejects(rollback(), /VS Code files changed/);
    await assert.rejects(rollback("--apply"), /VS Code files changed/);
    assert.equal(mode(candidate), expected | 0o040);
    assert.deepEqual(compareFiles(), original);
    fs.chmodSync(candidate, expected);
  }
  await rollback("--apply");
  assert.equal(readJson(receipt).rolledBack, true);
});

test("the rollback rechecks permissions after staging and before creating backups", { skip: process.platform === "win32" }, async (t) => {
  const { file, receipt, configure, rollback, compareFiles } = fixture(t);
  await configure();
  await configure("gpt-6.2-sol");
  const original = compareFiles();
  const editedMode = mode(file) | 0o040;
  const actualOpen = fs.openSync;
  fs.openSync = (candidate, ...args) => {
    if (String(candidate).endsWith(path.basename(receipt) + ".agentmodelkit.lock")) fs.chmodSync(file, editedMode);
    return actualOpen(candidate, ...args);
  };
  try {
    await assert.rejects(rollback("--apply"), /File changed during preparation/);
  } finally {
    fs.openSync = actualOpen;
  }
  assert.deepEqual(compareFiles(), original);
  assert.equal(mode(file), editedMode);
});

test("the rollback checks both pending files before changing either profile file", { skip: process.platform === "win32" }, async (t) => {
  const { file, state, receipt, configure, rollback } = fixture(t);
  await configure();
  const original = [file, state, receipt].map((candidate) => fs.readFileSync(candidate));
  const editedMode = mode(state) | 0o040;
  const actualWrite = fs.writeFileSync;
  const actualUnlink = fs.unlinkSync;
  const removed = [];
  fs.writeFileSync = (candidate, ...args) => {
    if (candidate === receipt + "-pbai4devs.bak") fs.chmodSync(state, editedMode);
    return actualWrite(candidate, ...args);
  };
  fs.unlinkSync = (candidate) => {
    if (candidate === state || candidate === file) removed.push(candidate);
    return actualUnlink(candidate);
  };
  try {
    await assert.rejects(rollback("--apply"), /File changed during (?:preparation|writing)/);
  } finally {
    fs.writeFileSync = actualWrite;
    fs.unlinkSync = actualUnlink;
  }
  assert.deepEqual(removed, []);
  assert.deepEqual([file, state, receipt].map((candidate) => fs.readFileSync(candidate)), original);
  assert.equal(mode(state), editedMode);
});

test("rollback refuses a redirected profile alias without writing through it", async (t) => {
  const { root, env, profile, file, receipt } = fixture(t);
  fs.mkdirSync(profile);
  const alias = path.join(root, "profile link");
  const detached = path.join(root, "old link");
  const redirected = path.join(root, "redirected");
  directoryLink(profile, alias);
  const aliasedFile = path.join(alias, path.basename(file));
  await runCli([
    "opencode", "vscode", "--tiers", "payg", "--models", "glm-5.3",
    "--key", "test-key", "--no-save-key", "--yes", "--vscode-path", aliasedFile,
  ], env);
  fs.cpSync(profile, redirected, { recursive: true });
  const original = directoryFiles(profile);
  const foreign = directoryFiles(redirected);
  const actualOpen = fs.openSync;
  fs.openSync = (candidate, ...args) => {
    if (candidate === receipt + ".agentmodelkit.lock") {
      fs.renameSync(alias, detached);
      directoryLink(redirected, alias);
    }
    return actualOpen(candidate, ...args);
  };
  try {
    await assert.rejects(runCli(["rollback", "vscode", "--vscode-path", aliasedFile, "--apply"], env), /Directory changed/);
  } finally {
    fs.openSync = actualOpen;
  }
  assert.deepEqual(directoryFiles(profile), original);
  assert.deepEqual(directoryFiles(redirected), foreign);
});

test("rollback recovery leaves a replacement at the physical profile path intact", async (t) => {
  const { root, profile, file, state, receipt, configure, rollback } = fixture(t);
  await configure();
  const displaced = path.join(root, "displaced");
  const alternate = path.join(root, "alternate");
  fs.cpSync(profile, alternate, { recursive: true });
  // An absent file at the replacement path must not be mistaken for our deletion.
  fs.unlinkSync(path.join(alternate, path.basename(file)));
  const foreign = directoryFiles(alternate);
  const actualUnlink = fs.unlinkSync;
  fs.unlinkSync = (candidate) => {
    const result = actualUnlink(candidate);
    if (candidate === file) {
      fs.renameSync(profile, displaced);
      fs.renameSync(alternate, profile);
    }
    return result;
  };
  try {
    await assert.rejects(rollback("--apply"), /Directory changed[\s\S]+backup:/);
  } finally {
    fs.unlinkSync = actualUnlink;
  }
  assert.deepEqual(directoryFiles(profile), foreign);
  assert.ok(fs.existsSync(path.join(displaced, path.basename(file) + "-pbai4devs.bak")));
  assert.ok(fs.existsSync(path.join(displaced, path.basename(state))));
  assert.equal(readJson(path.join(displaced, path.basename(receipt))).rolledBack, false);
});

test("rollback checks both published byte snapshots before consuming the receipt", async (t) => {
  const { file, state, receipt, configure, rollback, compareFiles } = fixture(t);
  await configure();
  const original = compareFiles();
  const external = Buffer.from("[{\"human\":true}]\n");
  const actualUnlink = fs.unlinkSync;
  fs.unlinkSync = (candidate) => {
    const result = actualUnlink(candidate);
    if (candidate === state) fs.writeFileSync(file, external);
    return result;
  };
  try {
    await assert.rejects(rollback("--apply"), /File changed during writing[\s\S]+File edited externally/);
  } finally {
    fs.unlinkSync = actualUnlink;
  }
  assert.deepEqual(fs.readFileSync(file), external);
  assert.deepEqual(fs.readFileSync(state), original[path.basename(state)]);
  assert.deepEqual(fs.readFileSync(receipt), original[path.basename(receipt)]);
  assert.deepEqual(fs.readFileSync(file + "-pbai4devs.bak"), original[path.basename(file)]);
});

test("rollback restores already removed VS Code files when publishing the final receipt fails", async (t) => {
  const { file, state, receipt, configure, rollback, compareFiles } = fixture(t);
  await configure();
  const original = compareFiles();
  const actualRename = fs.renameSync;
  fs.renameSync = (source, destination) => {
    if (destination === receipt) throw new Error("simulated receipt write failure");
    return actualRename(source, destination);
  };
  try {
    await assert.rejects(rollback("--apply"), /simulated receipt write failure/);
  } finally {
    fs.renameSync = actualRename;
  }
  const final = compareFiles();
  for (const [name, bytes] of Object.entries(original)) assert.deepEqual(final[name], bytes);
  for (const candidate of [file, state]) assert.deepEqual(fs.readFileSync(candidate + "-pbai4devs.bak"), original[path.basename(candidate)]);
  assert.equal(readJson(receipt).rolledBack, false);
  assert.ok(Object.keys(final).every((name) => !name.endsWith(".tmp") && !name.endsWith(".lock")));
});

test("a moved profile can still be rolled back, and its receipt holds no full path", async (t) => {
  const { root, env, profile, file, receipt, configure } = fixture(t);
  await configure("glm-5.3");
  const first = fs.readFileSync(file);
  await configure("gpt-6.2-sol");
  assert.ok(!fs.readFileSync(receipt, "utf8").includes(path.basename(root)));
  const moved = path.join(root, "renamed profile");
  fs.renameSync(profile, moved);
  const target = path.join(moved, path.basename(file));
  await runCli(["rollback", "vscode", "--vscode-path", target, "--apply"], env);
  assert.deepEqual(fs.readFileSync(target), first);
});
