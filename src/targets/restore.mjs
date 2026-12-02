import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { backupPaths, commitWrites, isBackupPath, jsonWrite, manualCopyReceiptPath, parseSnapshot, permissionBits, readSnapshot } from "../utils/json.mjs";
import { getCopilotDir } from "../utils/paths.mjs";
import { restoreTargets } from "./restore-paths.mjs";
import { rollbackVSCode } from "./vscode-rollback.mjs";

const posix = process.platform !== "win32";
const hashPattern = /^[0-9a-f]{64}$/;
const digest = (content) => content === null ? null : createHash("sha256").update(content).digest("hex");
const receiptPath = (file) => `${file}.agentmodelkit.restore.local.json`;
const legacyVSCodeReceipt = (file) => `${file}.agentmodelkit.rollback.json`;
const stat = (file) => fs.lstatSync(file, { throwIfNoEntry: false });
const formatPath = (file) => process.platform === "win32" ? file.toLowerCase() : file;

function fileKey(file) {
  const absolute = path.resolve(file);
  try {
    return formatPath(path.join(fs.realpathSync.native(path.dirname(absolute)), path.basename(absolute)));
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
    return formatPath(absolute);
  }
}

function associatedFiles({ id, file }, env) {
  if (id === "vscode") return [file, `${file}.agentmodelkit.json`, legacyVSCodeReceipt(file)];
  if (id === "copilot-cli") return [file, path.join(getCopilotDir(env), "settings.json")];
  return [file, path.join(path.dirname(file), "agentmodelkit-models.json")];
}

function recordState(content, mode) {
  return { hash: digest(content), mode: posix ? mode : null };
}

function validState(state) {
  return state && (state.hash === null || typeof state.hash === "string" && hashPattern.test(state.hash))
    && (state.hash === null || !posix ? state.mode === null :
      Number.isInteger(state.mode) && state.mode >= 0 && state.mode <= permissionBits);
}

function readProfile(target, env) {
  const snapshot = readSnapshot(receiptPath(target.file));
  const record = parseSnapshot(snapshot, null);
  if (snapshot.content === null) return { snapshot, record: null };
  const invalid = () => new Error(`Invalid restore history for ${target.file}. Review its backups before continuing.`);
  const allowed = new Set(associatedFiles(target, env).map(fileKey));
  const allowedPath = (file) => typeof file === "string" && path.isAbsolute(file) && allowed.has(fileKey(file));
  if (posix && (snapshot.mode & 0o077) || !record || record.schemaVersion !== 1 || record.client !== target.id
    || typeof record.file !== "string" || fileKey(record.file) !== fileKey(target.file)
    || !Array.isArray(record.revisions) || !record.revisions.length
    || !record.current || typeof record.current !== "object" || Array.isArray(record.current)
    || typeof record.restored !== "boolean") throw invalid();
  for (const [file, state] of Object.entries(record.current)) {
    if (!allowedPath(file) || !validState(state)) throw invalid();
  }
  for (const revision of record.revisions) {
    if (!Number.isSafeInteger(revision?.at) || revision.at < 0 || typeof revision.operation !== "string"
      || !Array.isArray(revision.files) || !revision.files.length) throw invalid();
    const seen = new Set();
    for (const entry of revision.files) {
      if (!allowedPath(entry?.file) || seen.has(fileKey(entry.file))
        || !validState(entry.before) || !validState(entry.after) || !Object.hasOwn(record.current, entry.file)
        || (entry.before.hash === null ? entry.backup !== null : !isBackupPath(entry.file, entry.backup))) throw invalid();
      seen.add(fileKey(entry.file));
    }
  }
  return { snapshot, record };
}

function watchedWrite(write, original, mode) {
  return {
    ...write, watch: true, expectedMode: posix ? original.mode : undefined,
    exactMode: posix, mode,
  };
}

function historyWrite(snapshot, record) {
  const write = jsonWrite(snapshot, record);
  return { ...watchedWrite(write, snapshot, write.mode & ~process.umask()), skipBackup: true };
}

export function withRestoreHistory(plan, writes, env, { at, operation }) {
  if (!writes.some(({ changed }) => changed)) return writes;
  const target = { id: plan.targetId, file: plan.path };
  const { snapshot, record } = readProfile(target, env);
  const current = { ...record?.current };
  const files = [];
  const tracked = writes.map((write) => {
    if (!write.changed) return write;
    const original = readSnapshot(write.path);
    const file = Object.keys(current).find((previous) => fileKey(previous) === fileKey(write.path)) ?? write.path;
    if (digest(original.content) !== digest(write.content) ||
      write.expectedMode !== undefined && write.expectedMode !== original.mode) {
      throw new Error(`Configuration changed during preparation: ${write.path}. Run again.`);
    }
    const mode = write.mode & ~process.umask();
    const changed = watchedWrite(write, original, mode);
    if (original.content !== null && !changed.reservedBackup) {
      const [first, fallback] = backupPaths(write.path);
      changed.reservedBackup = stat(first) ? fallback : first;
    }
    const before = recordState(original.content, original.mode);
    const after = recordState(write.next, mode);
    current[file] = after;
    const backup = changed.reservedBackup ? file + changed.reservedBackup.slice(write.path.length) : null;
    files.push({ file, before, after, backup });
    return changed;
  });
  const nextRecord = {
    schemaVersion: 1, client: plan.targetId, file: plan.path, restored: false, current,
    revisions: [...record?.revisions ?? [], { at, operation, files }],
  };
  tracked.push(historyWrite(snapshot, nextRecord));
  return tracked;
}

export function rollbackVSCodeWithHistory(file, { apply, env }) {
  const { snapshot, record } = readProfile({ id: "vscode", file: path.resolve(file) }, env);
  if (record?.restored) {
    throw new Error("The last AgentModelKit transaction for this VS Code profile was already rolled back.");
  }
  return rollbackVSCode(file, {
    apply,
    updateHistory: record && ((writes) => {
      const current = { ...record.current };
      for (const write of writes.filter(({ changed }) => changed)) {
        const key = Object.keys(current).find((previous) => fileKey(previous) === fileKey(write.path));
        if (key) current[key] = recordState(write.next, write.next === null ? null : write.mode);
      }
      return [historyWrite(snapshot, { ...record, current, restored: true })];
    }),
  });
}

function matchesState(snapshot, { hash, mode }) {
  return digest(snapshot.content) === hash && (!posix || snapshot.mode === mode);
}

function verifyBackup(backup, expected) {
  if (backup.content === null || (expected && digest(backup.content) !== expected.hash) || posix && (backup.mode & 0o077)) {
    throw new Error(`Backup missing, changed, or not private: ${backup.path}.`);
  }
}

function planProfileRestore(choice) {
  const { snapshot, record, revision, target } = choice;
  if (!choice.explicit && record.restored) return { client: target.id, actions: [], writes: [] };
  const writes = [], reads = [], actions = [];
  const current = { ...record.current };
  const entries = new Map();
  for (const item of record.revisions.slice(record.revisions.indexOf(revision))) {
    for (const entry of item.files) if (!entries.has(entry.file)) entries.set(entry.file, entry);
  }
  for (const entry of entries.values()) {
    const file = readSnapshot(entry.file);
    if (!matchesState(file, current[entry.file])) {
      throw new Error(`Configuration changed outside AgentModelKit: ${file.path}. Review it before restoring.`);
    }
    let content = null;
    if (entry.backup) {
      const source = readSnapshot(entry.backup);
      verifyBackup(source, entry.before);
      reads.push(watchedWrite({ ...source, changed: false }, source, source.mode));
      content = source.content;
    }
    const mode = entry.before.mode ?? 0o600;
    if (!matchesState(file, entry.before)) {
      writes.push(watchedWrite({
        ...file, next: content, changed: true, skipBackup: true, createOnly: file.content === null,
      }, file, mode));
      actions.push({ path: file.path, action: content === null ? "remove" : "restore", backup: entry.backup });
    } else {
      reads.push(watchedWrite({ ...file, changed: false }, file, file.mode));
    }
    current[entry.file] = entry.before;
  }
  return { client: target.id, actions, writes: [...writes, ...reads, historyWrite(snapshot, { ...record, current, restored: true })] };
}

function backupChoice(file, backup, client) {
  return { type: "copy", file, backup, client, at: stat(backup)?.mtimeMs ?? 0 };
}

function mostRecentCopy({ file, id }) {
  let names;
  try { names = fs.readdirSync(path.dirname(file)); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
  const choices = names.map((name) => path.join(path.dirname(file), name))
    .filter((candidate) => isBackupPath(file, candidate) && stat(candidate)?.isFile())
    .filter((candidate) => {
      const manual = manualCopy(candidate);
      return !manual || fileKey(manual.file) === fileKey(file);
    })
    .map((backup) => backupChoice(file, backup, id));
  return choices.sort(newestFirst)[0] ?? null;
}

function newestFirst(left, right) {
  return right.at - left.at;
}

function selectedFile(value) {
  if (/^file:/i.test(value)) return fileURLToPath(value);
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) throw new Error("Choose a local backup path or file:// URL.");
  return path.resolve(value);
}

function manualCopy(backup) {
  const snapshot = readSnapshot(manualCopyReceiptPath(backup));
  if (snapshot.content === null) return null;
  const note = parseSnapshot(snapshot);
  if (note?.schemaVersion !== 1 || typeof note.file !== "string" || note.file !== path.basename(note.file)
    || !note.file || note.file === "." || note.file === ".." || !hashPattern.test(note.hash)
    || posix && (snapshot.mode & 0o077 || !validState(note))) {
    throw new Error(`Invalid manual backup receipt: ${snapshot.path}.`);
  }
  const file = path.join(path.dirname(backup), note.file);
  if (!isBackupPath(file, backup)) throw new Error(`Invalid original file in backup receipt: ${snapshot.path}.`);
  return { file, note, snapshot };
}

function originalFile(backup, targets, env) {
  const manual = manualCopy(backup);
  if (manual) return manual.file;
  const match = backup.match(/(?:-pbai4devs)?\.bak$/);
  if (!match) throw new Error("Choose an AgentModelKit backup file ending in .bak.");
  const exact = backup.slice(0, match.index);
  const ambiguous = () => new Error(`Cannot determine the original file for this backup name: ${backup}.`);
  if (match[0] !== ".bak" && stat(backup.slice(0, -".bak".length))) throw ambiguous();
  const unversioned = exact.replace(/\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/, "");
  if (exact === unversioned) return exact;
  const exactExists = stat(exact);
  const olderCopy = stat(`${unversioned}-pbai4devs.bak`) ?? stat(`${unversioned}.bak`);
  const isKnown = targets.some((target) =>
    associatedFiles(target, env).some((file) => fileKey(file) === fileKey(unversioned)));
  const derived = explicitTarget(unversioned);
  if (!exactExists && (isKnown || derived && (stat(receiptPath(derived.file)) || stat(legacyVSCodeReceipt(derived.file))))) {
    return unversioned;
  }
  if (exactExists && !olderCopy && !stat(unversioned)) return exact;
  throw ambiguous();
}

function explicitTarget(file) {
  const basename = path.basename(file);
  if (stat(legacyVSCodeReceipt(file))?.isFile()) return { id: "vscode", file, transactional: true };
  if (file.endsWith(".agentmodelkit.json")) {
    const profile = file.slice(0, -".agentmodelkit.json".length);
    if (stat(legacyVSCodeReceipt(profile))?.isFile()) return { id: "vscode", file: profile, transactional: true };
  }
  if (["chatLanguageModels.json", "chatLanguageModels.json.agentmodelkit.json"].includes(basename)) {
    return { id: "vscode", file: path.join(path.dirname(file), "chatLanguageModels.json"), transactional: true };
  }
  if (["opencode.json", "agentmodelkit-models.json"].includes(basename) && path.basename(path.dirname(file)) === ".opencode") {
    return { id: "opencode", file: path.join(path.dirname(file), "opencode.json"), transactional: true };
  }
  if (path.basename(file) === "providers.json") return { id: "copilot-cli", file, transactional: true };
  return null;
}

function restoreCopy({ file, backup, client }, apply) {
  const original = readSnapshot(file);
  const source = readSnapshot(backup);
  const manual = manualCopy(backup);
  if (manual && fileKey(file) !== fileKey(manual.file)) throw new Error(`Unexpected original file for backup: ${backup}.`);
  verifyBackup(source, manual?.note);
  const mode = manual && posix ? manual.note.mode : original.mode ?? 0o600;
  const changed = !original.content?.equals(source.content) || posix && original.mode !== mode;
  const actions = changed ? [{ path: file, action: "restore", backup }] : [];
  if (apply && changed) commitWrites([
    watchedWrite({ ...source, changed: false }, source, source.mode),
    ...(manual ? [watchedWrite({ ...manual.snapshot, changed: false }, manual.snapshot, manual.snapshot.mode)] : []),
    watchedWrite({
      ...original, next: source.content, changed: true, skipBackup: true, createOnly: original.content === null,
    }, original, mode),
  ]);
  return { client, actions, dryRun: !apply, alreadyRestored: !actions.length };
}

const clientAliases = new Map([["mimocode", "mimo"], ["copilot", "copilot-cli"], ["claude", "claude-code"]]);
const clientIds = new Set(["vscode", "copilot-cli", "opencode", "mimo", "codex", "claude-code", "claude-desktop"]);

export function restoreConfiguration({ selection, apply = true, env, projectDir, vscodePath, home }) {
  const requestedClient = clientAliases.get(selection) ?? selection;
  const explicit = selection && !clientIds.has(requestedClient) ? selectedFile(selection) : null;
  const targets = restoreTargets({ env, projectDir, vscodePath, home });
  const original = explicit ? originalFile(explicit, targets, env) : null;
  const extra = original && explicitTarget(original);
  if (extra && !targets.some(({ file }) => fileKey(file) === fileKey(extra.file))) targets.unshift(extra);
  const candidates = selection && !explicit ? targets.filter(({ id }) => id === requestedClient) : targets;
  const choices = [];
  const recordedFiles = new Set();
  for (const target of candidates) {
    if (target.transactional) {
      if (explicit && !associatedFiles(target, env).some((file) => fileKey(file) === fileKey(original))) continue;
      const profile = readProfile(target, env);
      if (profile.record) {
        for (const file of associatedFiles(target, env)) recordedFiles.add(fileKey(file));
        const { revisions } = profile.record;
        const revision = explicit ? revisions.find(({ files }) => files.some(({ backup }) => backup && fileKey(backup) === fileKey(explicit))) : revisions.at(-1);
        if (revision) choices.push({ type: "record", ...profile, target, revision, at: revision.at, explicit });
        continue;
      }
      if (target.id === "vscode") {
        const prior = stat(legacyVSCodeReceipt(target.file));
        if (prior) {
          choices.push({ type: "legacy", target, at: prior.mtimeMs });
          continue;
        }
      }
    }
    if (!explicit) {
      const copy = mostRecentCopy(target);
      if (copy) choices.push(copy);
    }
  }
  const eligible = choices.filter((choice) => choice.type !== "copy" || !recordedFiles.has(fileKey(choice.file)));
  const chosen = eligible.sort(newestFirst)[0];
  if (!chosen && explicit) {
    if (recordedFiles.has(fileKey(original))) {
      throw new Error(`The selected backup is absent from the AgentModelKit history for ${original}.`);
    }
    return restoreCopy(backupChoice(original, explicit, requestedClient), apply);
  }
  if (!chosen) return { actions: [], unavailable: true, dryRun: !apply };
  if (chosen.type === "record") {
    const group = explicit ? [chosen] : choices.filter((choice) =>
      choice.type === "record" && choice.revision.operation === chosen.revision.operation);
    const plans = group.map(planProfileRestore);
    const actions = plans.flatMap((plan) => plan.actions);
    if (apply && actions.length) commitWrites(plans.flatMap((plan) => plan.writes));
    return { clients: plans.map((plan) => plan.client), actions, dryRun: !apply, alreadyRestored: !actions.length };
  }
  if (chosen.type === "legacy") {
    const selectedBackup = explicit ? (backup) => fileKey(backup) === fileKey(explicit) : undefined;
    return { client: "vscode", ...rollbackVSCode(chosen.target.file, { apply, skipBackup: true, selectedBackup }) };
  }
  return restoreCopy(chosen, apply);
}
