import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const repository = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const windows = process.platform === "win32";

function fixture(t, script = "install.sh") {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "agentmodelkit bootstrap ")));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const kit = path.join(root, "local source");
  const cwd = path.join(root, "project workspace");
  const bin = path.join(root, "test bin");
  const cache = path.join(root, "bootstrap cache");
  for (const directory of [path.join(kit, "src"), cwd, bin]) fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(kit, "package.json"), JSON.stringify({ name: "@pathbit/agentmodelkit" }));
  fs.writeFileSync(path.join(kit, "src/agentmodelkit.mjs"), `
    console.log(JSON.stringify({ cwd: process.cwd(), argv: process.argv.slice(2) }));
    if (process.argv.includes("--fail-fixture")) process.exitCode = 37;
  `);
  const localScript = path.join(kit, script);
  fs.copyFileSync(path.join(repository, script), localScript);
  const downloadedScript = path.join(root, script);
  fs.copyFileSync(localScript, downloadedScript);
  return { root, kit, cwd, bin, cache, localScript, downloadedScript };
}

function tool(bin, name, script) {
  fs.writeFileSync(path.join(bin, name), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
}

function unixEnv({ bin, cache }) {
  fs.symlinkSync(process.execPath, path.join(bin, "node"));
  tool(bin, "npm", "printf '%s\\n' '10.0.0'");
  return { ...process.env, AMK_BOOTSTRAP_CACHE: cache, PATH: [bin, process.env.PATH].join(path.delimiter) };
}

function launch(script, args, cwd, env) {
  return spawnSync("/bin/bash", [script, ...args], { cwd, env, encoding: "utf8" });
}

function verify(res, cwd, argv, status = 0) {
  assert.equal(res.status, status, res.error?.message || res.stderr || res.stdout);
  const invocation = JSON.parse(res.stdout.trim());
  assert.equal(fs.realpathSync.native(invocation.cwd), fs.realpathSync.native(cwd));
  assert.deepEqual(invocation.argv, argv);
}

test("bootstrap uses the adjacent checkout and preserves the workspace, arguments and exit code", { skip: windows }, (t) => {
  const data = fixture(t);
  const env = unixEnv(data);
  const args = ["restore", "vscode", "--vscode-path", path.join(data.cwd, "profile with spaces.json"), "--fail-fixture"];
  tool(data.bin, "curl", "exit 99");
  verify(launch(data.localScript, args, data.cwd, env), data.cwd, args, 37);
  assert.equal(fs.existsSync(data.cache), false);
});

test("a standalone bootstrap can opt into a local candidate and shows help on a redirected input", { skip: windows }, (t) => {
  const data = fixture(t);
  const env = unixEnv(data);
  tool(data.bin, "curl", "exit 99");
  verify(launch(data.downloadedScript, ["--source", data.kit, "--"], data.cwd, env), data.cwd, ["--help"]);
  const args = ["restore", "all", "--vscode-path", "path with spaces"];
  verify(launch(data.downloadedScript, ["--source", data.kit, "--", ...args], data.cwd, env), data.cwd, args);
  assert.equal(fs.existsSync(data.cache), false);
});

function mockCurl(bin) {
  tool(bin, "curl", `
    while [ "$#" -gt 1 ]; do
      if [ "$1" = --output ]; then output=$2; shift; fi
      shift
    done
    printf '%s\\n' "$1" >> "$MOCK_DOWNLOADS"
    cp "$MOCK_ARCHIVE" "$output"
  `);
}

function copyHostUtilities(bin, names) {
  for (const name of names) {
    const located = spawnSync("/bin/bash", ["-c", 'command -v "$1"', "bootstrap-test", name], { encoding: "utf8" });
    if (located.status === 0) fs.symlinkSync(located.stdout.trim(), path.join(bin, name));
  }
}

test("standalone bootstrap downloads only from PathBit GitHub and removes the temporary checkout", { skip: windows }, (t) => {
  const data = fixture(t);
  const env = unixEnv(data);
  const remote = path.join(data.root, "AgentModelKit-main");
  fs.renameSync(data.kit, remote);
  env.MOCK_ARCHIVE = path.join(data.root, "source.tar.gz");
  env.MOCK_DOWNLOADS = path.join(data.root, "downloads");
  const packaged = spawnSync("tar", ["-czf", env.MOCK_ARCHIVE, "-C", data.root, "AgentModelKit-main"], { encoding: "utf8" });
  assert.equal(packaged.status, 0, packaged.stderr);
  mockCurl(data.bin);
  const args = ["restore", "vscode", "--vscode-path", "folder with spaces/profile.json"];
  verify(launch(data.downloadedScript, args, data.cwd, env), data.cwd, args);
  assert.equal(fs.readFileSync(env.MOCK_DOWNLOADS, "utf8"), "https://codeload.github.com/pathbit/AgentModelKit/tar.gz/refs/heads/main\n");
  assert.deepEqual(fs.readdirSync(data.cache), []);
});

test("with no Node on PATH, bootstrap rejects an invalid official runtime checksum before extraction", { skip: windows }, (t) => {
  const data = fixture(t);
  copyHostUtilities(data.bin, ["uname", "dirname", "mkdir", "rmdir", "mktemp", "shasum", "sha256sum", "cp", "rm", "sleep"]);
  const env = {
    ...process.env,
    AMK_BOOTSTRAP_CACHE: data.cache,
    PATH: data.bin,
    MOCK_ARCHIVE: path.join(data.root, "invalid.tar.gz"),
    MOCK_DOWNLOADS: path.join(data.root, "downloads"),
  };
  const hostTools = spawnSync("/bin/bash", ["-c", "command -v node || command -v npm || command -v git"], { env, encoding: "utf8" });
  assert.notEqual(hostTools.status, 0, "The bootstrap test PATH should contain only explicitly chosen utilities");
  if (!["x64", "arm64"].includes(process.arch)) {
    t.skip("No fixture for this native architecture");
    return;
  }
  fs.writeFileSync(env.MOCK_ARCHIVE, "invalid runtime archive");
  mockCurl(data.bin);
  tool(data.bin, "tar", "printf 'extraction ran' >&2; exit 98");
  const result = launch(data.localScript, ["restore"], data.cwd, env);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /SHA-256 did not match/);
  assert.doesNotMatch(result.stderr, /extraction ran/);
  assert.match(fs.readFileSync(env.MOCK_DOWNLOADS, "utf8"), /^https:\/\/nodejs\.org\/dist\/v24\.[^\n]+\.tar\.gz\n$/);
  assert.deepEqual(fs.readdirSync(data.cache), []);
});

test("PowerShell bootstrap keeps a spaced project path and forwards its native exit code", { skip: !windows }, (t) => {
  const data = fixture(t, "install.ps1");
  const pathKey = Object.keys(process.env).find((key) => key.toLowerCase() === "path") ?? "Path";
  const env = {
    ...process.env,
    AMK_BOOTSTRAP_CACHE: data.cache,
    [pathKey]: [path.dirname(process.execPath), process.env[pathKey]].join(path.delimiter),
  };
  const args = ["restore", "vscode", "--vscode-path", path.join(data.cwd, "profile with spaces.json"), "--fail-fixture"];
  const result = spawnSync("powershell.exe", [
    "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", data.downloadedScript, "--source", data.kit, ...args,
  ], { cwd: data.cwd, env, encoding: "utf8" });
  verify(result, data.cwd, args, 37);
  assert.equal(fs.existsSync(data.cache), false);
});

test("bootstrap downloads Node and restores a local project without node, npm or Git on PATH", {
  skip: process.env.AMK_TEST_BOOTSTRAP_DOWNLOAD !== "1",
}, (t) => {
  const script = windows ? "install.ps1" : "install.sh";
  const data = fixture(t, script);
  const localScript = path.join(repository, script);
  const configuration = path.join(data.cwd, "mimocode.jsonc");
  const backup = configuration + "-pbai4devs.bak";
  fs.writeFileSync(configuration, "// new\n{}\n");
  fs.writeFileSync(backup, "// original\r\n{}\r\n", { mode: 0o600 });
  const args = ["restore", backup];
  const pathKey = Object.keys(process.env).find((key) => key.toLowerCase() === "path") ?? "PATH";
  const env = { ...process.env, [pathKey]: data.bin, AMK_BOOTSTRAP_CACHE: data.cache };
  let result;
  if (windows) {
    const shell = path.join(env.SystemRoot ?? "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
    result = spawnSync(shell, ["-NoProfile", "-ExecutionPolicy", "RemoteSigned", "-File", localScript, ...args], {
      cwd: data.cwd, env, encoding: "utf8", timeout: 240000,
    });
  } else {
    copyHostUtilities(data.bin, [
      "uname", "dirname", "mkdir", "rmdir", "mktemp", "shasum", "sha256sum",
      "curl", "wget", "tar", "gzip", "mv", "rm", "sleep",
    ]);
    result = spawnSync("/bin/bash", [localScript, ...args], { cwd: data.cwd, env, encoding: "utf8", timeout: 240000 });
  }
  assert.equal(result.status, 0, result.error?.message || result.stderr || result.stdout);
  assert.match(result.stderr, /downloading Node\.js/);
  assert.match(result.stdout, /Configuration restored/);
  assert.equal(fs.readFileSync(configuration, "utf8"), "// original\r\n{}\r\n");
  assert.deepEqual(fs.readdirSync(data.cache).map((name) => name.replace(/node-v\d+\.\d+\.\d+-.+/, "node-runtime")), ["node-runtime"]);
});
