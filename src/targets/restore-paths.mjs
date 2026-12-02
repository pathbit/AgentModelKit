import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { isBackupPath } from "../utils/json.mjs";
import { getCopilotProvidersPath, getVSCodeChatModelsPath, getVSCodeUserDir } from "../utils/paths.mjs";

const inaccessible = new Set(["EACCES", "ELOOP", "ENOENT", "ENOTDIR", "EPERM"]);
const claudeLibraryFile = /^(?:_meta|[\da-fA-F]{8}(?:-[\da-fA-F]{4}){3}-[\da-fA-F]{12})\.json(?=$|[.-])/;
const openCodeFiles = ["opencode.json", "opencode.jsonc"];
const mimoFiles = ["mimocode.json", "mimocode.jsonc"];

function metadata(read) {
  try {
    return read();
  } catch (error) {
    if (!inaccessible.has(error.code)) throw error;
    return null;
  }
}

function entryStat(file) {
  return metadata(() => fs.lstatSync(file, { throwIfNoEntry: false }));
}

function claudeLibrary(platform, env, home) {
  const base = platform === "darwin"
    ? path.join(home, "Library", "Application Support")
    : platform === "win32"
      ? env.LOCALAPPDATA || path.join(home, "AppData", "Local")
      : path.join(home, ".config");
  return path.join(base, "Claude-3p", "configLibrary");
}

// Restrict discovery to documented local configuration and the exact names
// of transaction artifacts. The caller verifies receipts and backup bytes.
export function restoreTargets({
  env = process.env,
  projectDir = process.cwd(),
  vscodePath,
  platform = process.platform,
  home = os.homedir(),
} = {}) {
  const targets = [];
  const seen = new Set();
  const directories = new Map();

  function entries(directory) {
    if (!directories.has(directory)) {
      directories.set(directory, metadata(() => fs.readdirSync(directory, { withFileTypes: true })) ?? []);
    }
    return directories.get(directory);
  }

  function add(id, filename, transactional = false) {
    const file = path.resolve(filename);
    const original = entryStat(file);
    if (original && !original.isFile()) return;
    const directory = path.dirname(file);
    if (!original && !entries(directory).some((entry) => {
      if (!entry.isFile()) return false;
      const candidate = path.join(directory, entry.name);
      return isBackupPath(file, candidate)
        || candidate === `${file}.agentmodelkit.restore.local.json`
        || candidate === `${file}.agentmodelkit.rollback.json`;
    })) return;
    const physical = metadata(() => original
      ? fs.realpathSync.native(file)
      : path.join(fs.realpathSync.native(directory), path.basename(file)));
    if (physical === null) return;
    const key = platform === "win32" ? physical.toLowerCase() : physical;
    if (seen.has(key)) return;
    seen.add(key);
    targets.push({ id, file, transactional });
  }

  function addFiles(id, directory, names) {
    for (const name of names) add(id, path.join(directory, name));
  }

  if (vscodePath !== undefined) {
    add("vscode", vscodePath, true);
  } else {
    add("vscode", getVSCodeChatModelsPath(platform, env, home), true);
    const profiles = path.join(getVSCodeUserDir(platform, env, home), "profiles");
    // Never follow a directory link discovered while enumerating profiles.
    if (entryStat(profiles)?.isDirectory()) {
      const names = entries(profiles).filter((entry) => entry.isDirectory()).map(({ name }) => name).sort();
      for (const name of names) add("vscode", path.join(profiles, name, "chatLanguageModels.json"), true);
    }
  }

  const copilotDir = env.COPILOT_HOME?.trim() || path.join(home, ".copilot");
  add("copilot-cli", getCopilotProvidersPath({ ...env, COPILOT_HOME: copilotDir }), true);
  add("copilot-cli", path.join(copilotDir, "settings.json"));

  const xdgConfig = env.XDG_CONFIG_HOME || path.join(home, ".config");
  const openCodeProject = path.resolve(projectDir, ".opencode");
  add("opencode", path.join(openCodeProject, "opencode.json"), true);
  add("opencode", path.join(openCodeProject, "opencode.jsonc"));
  addFiles("opencode", projectDir, openCodeFiles);
  addFiles("opencode", path.join(xdgConfig, "opencode"), openCodeFiles);

  addFiles("mimo", projectDir, mimoFiles);
  addFiles("mimo", path.join(projectDir, ".mimocode"), mimoFiles);
  if (!env.MIMOCODE_HOME) {
    addFiles("mimo", path.join(xdgConfig, "mimocode"), ["config.json", ...mimoFiles]);
  } else if (path.isAbsolute(env.MIMOCODE_HOME)) {
    addFiles("mimo", path.join(env.MIMOCODE_HOME, "config"), ["config.json", ...mimoFiles]);
  }

  add("codex", path.join(env.CODEX_HOME || path.join(home, ".codex"), "config.toml"));
  add("claude-code", path.join(env.CLAUDE_CONFIG_DIR || path.join(home, ".claude"), "settings.json"));

  const library = claudeLibrary(platform, env, home);
  if (entryStat(library)?.isDirectory()) {
    const names = new Set();
    for (const entry of entries(library)) {
      const base = claudeLibraryFile.exec(entry.name)?.[0];
      if (entry.isFile() && base) names.add(base);
    }
    addFiles("claude-desktop", library, [...names].sort());
  }
  return targets;
}
