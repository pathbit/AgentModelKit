import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { commitWrites, freeBackupPath, isBackupPath, jsonWrite, parseSnapshot, permissionBits, readSnapshot } from "../utils/json.mjs";

const posix = process.platform !== "win32";
const hashPattern = /^[0-9a-f]{64}$/;
const digest = (bytes) => bytes === null ? null : createHash("sha256").update(bytes).digest("hex");
const configPaths = (file) => [file, `${file}.agentmodelkit.json`];
const receiptPath = (file) => `${file}.agentmodelkit.rollback.json`;
const validMode = (value) => Number.isInteger(value) && value >= 0 && value <= permissionBits;

function configWrite(write, snapshot) {
  write.watch = true;
  if (posix) {
    write.expectedMode = snapshot.mode;
    if (write.changed) {
      write.mode &= ~process.umask();
      write.exactMode = true;
    }
  }
  return write;
}

export function vscodeWrites(modelSnapshot, stateSnapshot, modelWrite, stateWrite, dryRun) {
  const writes = [modelWrite, stateWrite];
  if (dryRun || !writes.some(({ changed }) => changed)) return writes;
  const files = writes.map((write, index) => {
    const snapshot = index === 0 ? modelSnapshot : stateSnapshot;
    const before = digest(snapshot.content);
    let backup = null;
    if (write.changed && before !== null) {
      write.reservedBackup = freeBackupPath(write.path);
      backup = path.basename(write.reservedBackup);
    }
    configWrite(write, snapshot);
    return {
      changed: write.changed, before, after: write.changed ? digest(write.next) : before,
      mode: snapshot.mode, afterMode: posix ? (write.changed ? write.mode : snapshot.mode) : null, backup,
    };
  });
  const receipt = readSnapshot(receiptPath(modelSnapshot.path));
  const profile = path.basename(modelSnapshot.path);
  writes.push(configWrite(jsonWrite(receipt, { schemaVersion: 1, profile, rolledBack: false, files }), receipt));
  return writes;
}

function invalidReceipt() {
  throw new Error("Invalid VS Code rollback receipt. Review the profile and its backups before restoring.");
}

function readReceipt(receipt, modelPath) {
  const data = parseSnapshot(receipt, null);
  if (data === null && receipt.content === null) {
    throw new Error("No verified AgentModelKit transaction is available for this VS Code profile.");
  }
  // The receipt sits beside its profile. Older ones hold the full path, which a moved folder would not match.
  if (data?.schemaVersion !== 1 || typeof data.profile !== "string" || path.basename(data.profile) !== path.basename(modelPath)
    || typeof data.rolledBack !== "boolean"
    || !Array.isArray(data.files) || data.files.length !== 2) invalidReceipt();
  for (const [index, file] of configPaths(modelPath).entries()) {
    const entry = data.files[index];
    if (!entry || typeof entry.changed !== "boolean"
      || entry.before !== null && (typeof entry.before !== "string" || !hashPattern.test(entry.before))
      || entry.after !== null && (typeof entry.after !== "string" || !hashPattern.test(entry.after))
      || (entry.before === null ? entry.mode !== null : !validMode(entry.mode))
      || (entry.after === null || !posix ? entry.afterMode !== null : !validMode(entry.afterMode))) invalidReceipt();
    if (entry.changed && entry.after === null || !entry.changed && entry.before !== entry.after) invalidReceipt();
    if (posix && !entry.changed && entry.mode !== entry.afterMode) invalidReceipt();
    if (entry.changed && entry.before !== null) {
      if (typeof entry.backup !== "string" || entry.backup !== path.basename(entry.backup)
        || !isBackupPath(file, path.join(path.dirname(file), entry.backup))) invalidReceipt();
    } else if (entry.backup !== null) invalidReceipt();
  }
  if (!data.files.some(({ changed }) => changed)) invalidReceipt();
  return data;
}

// The receipt of a profile that has no restore history, in the shape of a history with that single run.
export function historyFromReceipt(file) {
  const modelPath = path.resolve(file);
  const receipt = readSnapshot(receiptPath(modelPath));
  const record = readReceipt(receipt, modelPath);
  const files = configPaths(modelPath).flatMap((config, index) => {
    const { changed, before, after, mode, afterMode, backup } = record.files[index];
    return changed ? [{
      file: config,
      before: { hash: before, mode: posix ? mode : null },
      after: { hash: after, mode: afterMode },
      backup: backup && path.join(path.dirname(config), backup),
    }] : [];
  });
  return {
    schemaVersion: 1, client: "vscode", file: modelPath, restored: record.rolledBack,
    current: Object.fromEntries(files.map((entry) => [entry.file, record.rolledBack ? entry.before : entry.after])),
    revisions: [{ at: Math.trunc(fs.statSync(receipt.path).mtimeMs), operation: "receipt", files }],
  };
}

export function rollbackVSCode(file, { apply = false, updateHistory } = {}) {
  const modelPath = path.resolve(file);
  const receipt = readSnapshot(receiptPath(modelPath));
  const record = readReceipt(receipt, modelPath);
  if (record.rolledBack) {
    throw new Error("The last AgentModelKit transaction for this VS Code profile was already rolled back.");
  }

  const current = configPaths(modelPath).map(readSnapshot);
  const divergences = current.filter((snapshot, index) => {
    const entry = record.files[index];
    return digest(snapshot.content) !== entry.after || (posix && snapshot.mode !== entry.afterMode);
  });
  if (divergences.length) {
    throw new Error(`VS Code files changed after the last AgentModelKit transaction: ${divergences.map(({ path }) => path).join(", ")}. Review the profile and its backups.`);
  }

  const writes = [], backups = [], actions = [];
  for (const [index, snapshot] of current.entries()) {
    const entry = record.files[index];
    const expectedMode = posix ? entry.afterMode : undefined;
    if (!entry.changed) {
      writes.push({ ...snapshot, changed: false, watch: true, expectedMode });
      continue;
    }
    let content = null;
    if (entry.backup !== null) {
      const backup = readSnapshot(path.join(path.dirname(snapshot.path), entry.backup));
      if (digest(backup.content) !== entry.before || posix && (backup.mode & 0o077)) {
        throw new Error(`VS Code backup is missing, changed, or not private: ${backup.path}. Review the profile before restoring.`);
      }
      backups.push({ ...backup, changed: false, watch: true, expectedMode: posix ? backup.mode : undefined });
      content = backup.content;
    }
    writes.push({ ...snapshot, changed: true, watch: true, next: content, mode: entry.mode, expectedMode, exactMode: posix });
    actions.push({ path: snapshot.path, action: content === null ? "remove" : "restore" });
  }
  const mark = configWrite(jsonWrite(receipt, { ...record, rolledBack: true }), receipt);
  const history = updateHistory?.([...writes, mark]) ?? [];
  const outcomes = apply ? commitWrites([...writes, ...backups, mark, ...history]) : [];
  return { path: modelPath, dryRun: !apply, actions, backups: outcomes.flatMap(({ backupPath }) => backupPath ? [backupPath] : []) };
}
