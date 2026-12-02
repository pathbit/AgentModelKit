import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { backupPaths, commitWrites, isBackupPath, jsonWrite, parseSnapshot, permissionBits, readSnapshot } from "../utils/json.mjs";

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
      const [first, next] = backupPaths(write.path);
      write.reservedBackup = fs.lstatSync(first, { throwIfNoEntry: false }) ? next : first;
      backup = path.basename(write.reservedBackup);
    }
    configWrite(write, snapshot);
    return {
      changed: write.changed, before, after: write.changed ? digest(write.next) : before,
      mode: snapshot.mode, afterMode: posix ? (write.changed ? write.mode : snapshot.mode) : null, backup,
    };
  });
  const receipt = readSnapshot(receiptPath(modelSnapshot.path));
  writes.push(configWrite(jsonWrite(receipt, { schemaVersion: 1, profile: modelSnapshot.path, rolledBack: false, files }), receipt));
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
  if (data?.schemaVersion !== 1 || data.profile !== modelPath || typeof data.rolledBack !== "boolean"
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

export function rollbackVSCode(file, { apply = false, skipBackup = false, selectedBackup, updateHistory } = {}) {
  const modelPath = path.resolve(file);
  const receipt = readSnapshot(receiptPath(modelPath));
  const record = readReceipt(receipt, modelPath);
  if (selectedBackup && !record.files.some(({ backup }) =>
    backup && selectedBackup(path.join(path.dirname(modelPath), backup)))) {
    throw new Error(`The selected backup is absent from the VS Code rollback receipt for ${modelPath}.`);
  }
  if (record.rolledBack) {
    if (skipBackup) return { path: modelPath, actions: [], dryRun: !apply, alreadyRestored: true };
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
    writes.push({ ...snapshot, changed: true, watch: true, next: content, mode: entry.mode, expectedMode, exactMode: posix, skipBackup });
    actions.push({ path: snapshot.path, action: content === null ? "remove" : "restore" });
  }
  const mark = configWrite(jsonWrite(receipt, { ...record, rolledBack: true }), receipt);
  mark.skipBackup = skipBackup;
  const history = updateHistory?.([...writes, mark]) ?? [];
  const outcomes = apply ? commitWrites([...writes, ...backups, mark, ...history]) : [];
  return { path: modelPath, dryRun: !apply, actions, backups: outcomes.flatMap(({ backupPath }) => backupPath ? [backupPath] : []) };
}
