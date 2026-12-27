import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { refreshCatalogs } from "../src/catalogs/index.mjs";
import { openCodeBaseUrl } from "../src/catalogs/opencode.mjs";
import { runCli } from "../src/cli.mjs";

function repository(t) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "amk-git-")));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, "project");
  fs.mkdirSync(project);
  const git = (...args) => execFileSync("git", ["-C", project, ...args], { encoding: "utf8" }).trim();
  git("init", "--quiet");
  return { root, project, git, env: { COPILOT_HOME: path.join(root, "copilot") } };
}

test("copies and histories of a project stay out of Git", async (t) => {
  const { project, git, env } = repository(t);
  const directory = path.join(project, ".opencode");
  const secret = "FAKE-LITERAL-KEY-IN-PROJECT-42";
  // The project ignores the file that holds a key, and OpenCode has its own ignore file there.
  fs.writeFileSync(path.join(project, ".gitignore"), ".opencode/opencode.json\n");
  fs.mkdirSync(directory);
  fs.writeFileSync(path.join(directory, "opencode.json"), JSON.stringify({ provider: { manual: { apiKey: secret } } }));
  fs.writeFileSync(path.join(directory, ".gitignore"), "node_modules");
  const setup = (model) => runCli([
    "init", "--providers", "opencode", "--tiers", "payg", "--models", model, "--project-dir", project, "--yes",
  ], env);
  await setup("glm-5.3");
  await setup("gpt-6.2-sol");
  git("add", "-A");
  assert.deepEqual(git("diff", "--cached", "--name-only").split("\n").sort(),
    [".gitignore", ".opencode/.gitignore", ".opencode/agentmodelkit-models.json"]);
  assert.doesNotMatch(git("diff", "--cached"), new RegExp(secret));
  const lines = fs.readFileSync(path.join(directory, ".gitignore"), "utf8").split("\n");
  assert.equal(lines[0], "node_modules");
  assert.equal(lines.filter((line) => line === "*-pbai4devs.bak").length, 1);
});

test("a copy made or kept at the project root is ignored too", async (t) => {
  const { root, project, git, env } = repository(t);
  const file = path.join(project, "mimocode.json");
  fs.writeFileSync(file, "{}\n");
  await runCli(["backup", file, "--apply"], env);
  fs.writeFileSync(file, '{"apiKey":"FAKE-LITERAL-KEY"}\n');
  await runCli(["restore", "mimocode", "--project-dir", project, "--apply"], env, { home: root });
  assert.deepEqual(git("status", "--porcelain", "--untracked-files=all").split("\n").sort(),
    ["?? .gitignore", "?? mimocode.json"]);
});

test("outside a Git work tree no ignore file is written", async (t) => {
  const { root, env } = repository(t);
  const project = path.join(root, "plain");
  fs.mkdirSync(project);
  for (const model of ["glm-5.3", "gpt-6.2-sol"]) {
    await runCli(["init", "--providers", "opencode", "--tiers", "payg", "--models", model, "--project-dir", project, "--yes"], env);
  }
  assert.equal(fs.existsSync(path.join(project, ".opencode", ".gitignore")), false);
});

test("a catalog refresh, which holds nothing private, adds no ignore file", async (t) => {
  const { project } = repository(t);
  fs.writeFileSync(path.join(project, "opencode-catalog.json"), "{}\n");
  const row = (channel, id, price) => ({
    id, type: "chat", limit: { context: 1000, output: 100 },
    api: { "chat-completions": { base_url: openCodeBaseUrl(channel, "chat-completions") } },
    cost: { text: { input: { price }, output: { price } } },
  });
  await refreshCatalogs({
    dir: project, source: "opencode",
    fetchImpl: async (url) => {
      const channel = url.includes("/go/") ? "go" : "console";
      return new Response(JSON.stringify({ data: [row(channel, "paid", 1), row(channel, "free", 0)] }));
    },
  });
  assert.equal(fs.existsSync(path.join(project, ".gitignore")), false);
  assert.ok(fs.existsSync(path.join(project, "opencode-catalog.json-pbai4devs.bak")));
});

test("an ignore file that cannot be edited is reported, and the setup goes on", async (t) => {
  const { root, project, env } = repository(t);
  const directory = path.join(project, ".opencode");
  const ignore = path.join(directory, ".gitignore");
  const warnings = [];
  const warn = console.warn;
  console.warn = (line) => warnings.push(line);
  t.after(() => { console.warn = warn; });
  const setup = (model) => runCli([
    "init", "--providers", "opencode", "--tiers", "payg", "--models", model, "--project-dir", project, "--yes",
  ], env);
  fs.mkdirSync(ignore, { recursive: true });
  await setup("glm-5.3");
  // Windows refuses to replace a read-only file, so it is left as it is everywhere.
  fs.rmdirSync(ignore);
  fs.writeFileSync(ignore, "node_modules\n", { mode: 0o444 });
  await setup("gpt-6.2-sol");
  assert.equal(fs.readFileSync(ignore, "utf8"), "node_modules\n");
  fs.chmodSync(ignore, 0o644);
  fs.unlinkSync(ignore);
  fs.mkdirSync(ignore);
  // Dotfiles tools link ignore files. Windows needs a privilege to create a link.
  if (process.platform !== "win32") {
    const shared = path.join(root, "shared-ignore");
    fs.writeFileSync(shared, "node_modules\n");
    fs.rmdirSync(ignore);
    fs.symlinkSync(shared, ignore);
    await setup("glm-5.3");
    assert.ok(fs.lstatSync(ignore).isSymbolicLink());
    assert.equal(fs.readFileSync(shared, "utf8"), "node_modules\n");
  }
  assert.ok(warnings.length);
  assert.ok(warnings.every((line) => line.startsWith(`Warning: ${ignore} was not updated`)));
});

test("an ignore file can itself be copied and restored", async (t) => {
  const { root, project, env } = repository(t);
  const file = path.join(project, ".gitignore");
  fs.writeFileSync(file, "node_modules\n");
  const { backupPath } = await runCli(["backup", file, "--apply"], env);
  assert.equal(fs.readFileSync(file, "utf8"), "node_modules\n");
  fs.writeFileSync(file, "dist\n");
  await runCli(["restore", backupPath, "--project-dir", project, "--apply"], env, { home: root });
  assert.equal(fs.readFileSync(file, "utf8"), "node_modules\n");
});
