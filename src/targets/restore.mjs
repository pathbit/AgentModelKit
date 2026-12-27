import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  backupSuffix, commitWrites, copyNote, freeBackupPath, isBackupPath, jsonWrite, manualCopyReceiptPath, parseSnapshot, permissionBits,
  readSnapshot,
} from "../utils/json.mjs";
import { getCopilotDir } from "../utils/paths.mjs";
import { restoreTargets } from "./restore-paths.mjs";
import { historyFromReceipt, rollbackVSCode } from "./vscode-rollback.mjs";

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

function mapPaths(record, map) {
  const value = (file) => typeof file === "string" ? map(file) : file;
  return {
    ...record,
    file: value(record.file),
    current: Object.fromEntries(Object.entries(record.current).map(([file, state]) => [map(file), state])),
    revisions: record.revisions.map((revision) => ({
      ...revision, files: revision.files.map((entry) => ({ ...entry, file: value(entry.file), backup: value(entry.backup) })),
    })),
  };
}

// A history names the files of its own folder without the folder, so it follows one that is moved or copied.
function storedPaths(record, folder) {
  return mapPaths(record, (file) => {
    const full = path.resolve(file);
    return path.dirname(full) === folder ? path.basename(full) : full;
  });
}

// Histories written before that hold full paths. Those of the history's own folder move with it too.
function fullPaths(stored, folder) {
  const own = path.dirname(stored.file);
  return mapPaths(stored, (file) => path.dirname(file) === own ? path.join(folder, path.basename(file)) : file);
}

function readProfile(target, env) {
  const snapshot = readSnapshot(receiptPath(target.file));
  const stored = parseSnapshot(snapshot, null);
  if (snapshot.content === null) return { snapshot, record: null };
  const invalid = () => new Error(`Invalid restore history for ${target.file}. Review its backups before continuing. `
    + `The history is ${snapshot.path}, and deleting it starts a new one.`);
  // A history that another account may write could choose what a restore writes.
  if (posix && (snapshot.mode & 0o022) || !stored || stored.schemaVersion !== 1 || stored.client !== target.id
    || typeof stored.file !== "string" || !Array.isArray(stored.revisions) || !stored.revisions.length
    || !stored.revisions.every((revision) => Array.isArray(revision?.files) && revision.files.length && revision.files.every(Boolean))
    || !stored.current || typeof stored.current !== "object" || Array.isArray(stored.current)
    || typeof stored.restored !== "boolean") throw invalid();
  const record = fullPaths(stored, path.dirname(snapshot.path));
  const allowed = new Set(associatedFiles(target, env).map(fileKey));
  const allowedPath = (file) => typeof file === "string" && path.isAbsolute(file) && allowed.has(fileKey(file));
  if (fileKey(record.file) !== fileKey(target.file)) throw invalid();
  for (const [file, state] of Object.entries(record.current)) {
    if (!allowedPath(file) || !validState(state)) throw invalid();
  }
  for (const revision of record.revisions) {
    if (!Number.isSafeInteger(revision.at) || revision.at < 0 || typeof revision.operation !== "string") throw invalid();
    const seen = new Set();
    for (const entry of revision.files) {
      if (!allowedPath(entry.file) || seen.has(fileKey(entry.file))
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
  const write = jsonWrite(snapshot, storedPaths(record, path.dirname(snapshot.path)));
  return { ...watchedWrite(write, snapshot, write.mode & ~process.umask()), skipBackup: true };
}

// Reserves the name under which the commit keeps the file that a write replaces.
function reserveCopy(write) {
  if (write.content === null) return null;
  write.reservedBackup = freeBackupPath(write.path);
  return write.reservedBackup;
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
    if (original.content !== null && !changed.reservedBackup) reserveCopy(changed);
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
    // The rollback is recorded like a restore, so that naming one of its copies undoes it.
    updateHistory: record && ((writes) => {
      const current = { ...record.current };
      const files = writes.filter(({ changed }) => changed).map((write) => {
        const key = Object.keys(current).find((previous) => fileKey(previous) === fileKey(write.path)) ?? write.path;
        const before = recordState(write.content, write.expectedMode);
        const after = recordState(write.next, write.next === null ? null : write.mode);
        const kept = reserveCopy(write);
        current[key] = after;
        return { file: key, before, after, backup: kept && key + kept.slice(write.path.length) };
      });
      const revision = { at: Date.now(), operation: randomUUID(), restore: true, restored: record.restored, files };
      return [historyWrite(snapshot, { ...record, current, revisions: [...record.revisions, revision], restored: true })];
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

function planProfileRestore(choice, operation) {
  const { snapshot, record, revision, target } = choice;
  if (!choice.explicit && record.restored) return { client: target.id, actions: [], writes: [] };
  const writes = [], reads = [], actions = [], replaced = [];
  const current = { ...record.current };
  const entries = new Map();
  // A recorded copy takes back its run and what came after.
  for (const item of revision ? record.revisions.slice(record.revisions.indexOf(revision)) : []) {
    for (const entry of item.files) if (!entries.has(entry.file)) entries.set(entry.file, entry);
  }
  // A copy made by `backup` serves for its own file, even if the kit's copy of that content is gone.
  if (choice.entry) entries.set(choice.entry.file, choice.entry);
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
      const write = watchedWrite({ ...file, next: content, changed: true, createOnly: file.content === null }, file, mode);
      const kept = reserveCopy(write);
      writes.push(write);
      replaced.push({ file: entry.file, before: recordState(file.content, file.mode), after: entry.before, backup: kept });
      actions.push({ path: file.path, action: content === null ? "remove" : "restore", backup: entry.backup, kept });
    } else {
      reads.push(watchedWrite({ ...file, changed: false }, file, file.mode));
    }
    current[entry.file] = entry.before;
  }
  // The restore is recorded like a run, so that naming a kept copy undoes it.
  const revisions = replaced.length
    ? [...record.revisions, { at: Date.now(), operation, restore: true, restored: record.restored, files: replaced }]
    : record.revisions;
  // Undoing a restore also puts back whether the last run counted as taken back before it.
  const restored = revision?.restore ? revision.restored === true : true;
  const history = historyWrite(snapshot, { ...record, current, revisions, restored });
  return { client: target.id, actions, writes: [...writes, ...reads, history] };
}

function restoreRecords(choices, apply) {
  const operation = randomUUID();
  const plans = choices.map((choice) => planProfileRestore(choice, operation));
  const actions = plans.flatMap((plan) => plan.actions);
  if (apply && actions.length) commitWrites(plans.flatMap((plan) => plan.writes));
  return { clients: plans.map((plan) => plan.client), actions, dryRun: !apply, alreadyRestored: !actions.length };
}

// A profile may hold only the older rollback receipt.
function fromReceipt({ target, snapshot }, explicit) {
  const record = historyFromReceipt(target.file);
  const [revision] = record.revisions;
  if (explicit && !revision.files.some(({ backup }) => backup && fileKey(backup) === fileKey(explicit))) {
    throw new Error(`The selected backup is absent from the VS Code rollback receipt for ${target.file}.`);
  }
  return { type: "record", target, snapshot, record, revision, explicit };
}

function backupChoice(file, backup, client) {
  return { type: "copy", file, backup, client, at: stat(backup)?.mtimeMs ?? 0 };
}

// Chosen by itself: only a copy named with the kit's suffix, and never one that a restore kept.
function mostRecentCopy({ file, id }) {
  let names;
  try { names = fs.readdirSync(path.dirname(file)); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
  const choices = names.map((name) => path.join(path.dirname(file), name))
    .filter((candidate) => candidate.endsWith(backupSuffix) && isBackupPath(file, candidate) && stat(candidate)?.isFile())
    .filter((candidate) => {
      const manual = manualCopy(candidate);
      return !manual || !manual.note.kept && fileKey(manual.file) === fileKey(file);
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

// The kit's saved keys sit in the Copilot folder, and their later copies carry a UUID in the name.
const isSavedKey = (file, env) => file.endsWith(".key")
  && fileKey(file) === fileKey(path.join(getCopilotDir(env), path.basename(file)));

function originalFile(backup, targets, env) {
  // Checked before the note: beside a configuration, a file of that name is its history.
  const match = backup.match(/(?:-pbai4devs)?\.bak$/);
  if (!match) throw new Error("Choose an AgentModelKit backup file ending in .bak.");
  const manual = manualCopy(backup);
  if (manual) return manual.file;
  const exact = backup.slice(0, match.index);
  const ambiguous = () => new Error(`Cannot determine the original file for this backup name: ${backup}.`);
  if (match[0] !== ".bak" && stat(backup.slice(0, -".bak".length))) throw ambiguous();
  const unversioned = exact.replace(/\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/, "");
  if (exact === unversioned) return exact;
  const exactExists = stat(exact);
  const olderCopy = stat(`${unversioned}-pbai4devs.bak`) ?? stat(`${unversioned}.bak`);
  const isKnown = isSavedKey(unversioned, env) || targets.some((target) =>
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
  const write = watchedWrite({ ...original, next: source.content, changed: true, createOnly: original.content === null }, original, mode);
  const kept = changed ? reserveCopy(write) : null;
  const actions = changed ? [{ path: file, action: "restore", backup, kept }] : [];
  if (apply && changed) commitWrites([
    watchedWrite({ ...source, changed: false }, source, source.mode),
    ...(manual ? [watchedWrite({ ...manual.snapshot, changed: false }, manual.snapshot, manual.snapshot.mode)] : []),
    write,
    // The note keeps this copy out of the automatic choice, which would otherwise undo the restore.
    ...(kept ? [copyNote(kept, original.path, original, { kept: true })] : []),
  ]);
  return { client, actions, dryRun: !apply, alreadyRestored: !actions.length };
}

const clientAliases = new Map([["mimocode", "mimo"], ["copilot", "copilot-cli"], ["claude", "claude-code"]]);
const clientIds = new Set(["vscode", "copilot-cli", "opencode", "mimo", "codex", "claude-code", "claude-desktop"]);

export function restoreConfiguration({ selection, apply = false, env, projectDir, vscodePath, home }) {
  const requestedClient = clientAliases.get(selection) ?? selection;
  const explicit = selection && !clientIds.has(requestedClient) ? selectedFile(selection) : null;
  const targets = restoreTargets({ env, projectDir, vscodePath, home });
  const original = explicit ? originalFile(explicit, targets, env) : null;
  const extra = original && explicitTarget(original);
  if (extra && !targets.some(({ file }) => fileKey(file) === fileKey(extra.file))) targets.unshift(extra);
  const candidates = selection && !explicit ? targets.filter(({ id }) => id === requestedClient) : targets;
  const choices = [];
  // The files of each client with a history, and that history.
  const recordedFiles = new Map();
  // A note beside a copy says what it holds now: `backup` wrote it, or a restore of a file without history.
  const manual = explicit ? manualCopy(explicit) : null;
  for (const target of candidates) {
    if (target.transactional) {
      if (explicit && !associatedFiles(target, env).some((file) => fileKey(file) === fileKey(original))) continue;
      const profile = readProfile(target, env);
      if (profile.record) {
        for (const file of associatedFiles(target, env)) recordedFiles.set(fileKey(file), { ...profile, target });
        const { revisions } = profile.record;
        // A bare restore takes back the last run. The restores in between are reached by naming a copy.
        const revision = explicit
          // A name freed by deleting a copy can be used again, and the file holds what the latest run kept there.
          ? !manual && revisions.findLast(({ files }) => files.some(({ backup }) => backup && fileKey(backup) === fileKey(explicit)))
          : revisions.findLast((item) => !item.restore);
        if (revision) choices.push({ type: "record", ...profile, target, revision, at: revision.at, explicit });
        continue;
      }
      if (target.id === "vscode") {
        const prior = stat(legacyVSCodeReceipt(target.file));
        if (prior) {
          choices.push({ type: "receipt", ...profile, target, at: prior.mtimeMs });
          continue;
        }
      }
    }
    if (!explicit) {
      const copy = mostRecentCopy(target);
      if (copy) choices.push(copy);
    }
  }
  // Without a path, a recorded setup comes first, for all clients or for the one named.
  // A copy made by `backup` then waits for its path, however new it is.
  const setups = choices.filter(({ type }) => type !== "copy");
  const chosen = (setups.length ? setups : choices).sort(newestFirst)[0];
  if (!chosen && explicit) {
    const history = recordedFiles.get(fileKey(original));
    // On a client with a history, a copy the history does not list needs the kit's own note.
    if (history && !manual) throw new Error(`The selected backup is absent from the AgentModelKit history for ${original}.`);
    const file = history && Object.keys(history.record.current).find((known) => fileKey(known) === fileKey(original));
    if (!file) return restoreCopy(backupChoice(original, explicit, requestedClient), apply);
    // The other files go back to the latest moment the history saw this content, so the ownership files still match:
    // before a write that replaced it, or after a write of it that a hand edit then replaced.
    const { hash } = manual.note;
    const { current, revisions } = history.record;
    const since = current[file].hash === hash ? revisions.length : revisions.reduce((found, { files }, index) => {
      const entry = files.find((item) => item.file === file);
      if (entry?.before.hash === hash) return index;
      return entry?.after.hash === hash ? index + 1 : found;
    }, revisions.length);
    const revision = revisions[since];
    const before = revision?.files.find((item) => item.file === file && item.before.hash === hash)?.before
      ?? { hash, mode: posix ? manual.note.mode : null };
    return restoreRecords([{ ...history, explicit, revision, entry: { file, before, backup: explicit } }], apply);
  }
  if (!chosen) return { actions: [], unavailable: true, dryRun: !apply };
  if (chosen.type === "receipt") return restoreRecords([fromReceipt(chosen, explicit)], apply);
  if (chosen.type === "copy") return restoreCopy(chosen, apply);
  const group = explicit ? [chosen] : choices.filter((choice) =>
    choice.type === "record" && choice.revision.operation === chosen.revision.operation);
  return restoreRecords(group, apply);
}
