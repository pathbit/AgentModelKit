import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

export const permissionBits = 0o7777;
export const backupSuffix = "-pbai4devs.bak";
const versionedBackupSuffix = /^\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}(?:-pbai4devs)?\.bak$/;

// NTFS gives a new file the creation time of one with the same name deleted seconds before, so on Windows the
// time cannot identify a file. Its file number is not reused, unlike an inode on other systems.
const fileIdentity = ({ dev, ino, birthtimeNs }) => ({ dev, ino, birthtimeNs: process.platform === "win32" ? 0n : birthtimeNs });
const sameIdentity = (left, right) => left === right || Boolean(left && right &&
  left.dev === right.dev && left.ino === right.ino && left.birthtimeNs === right.birthtimeNs);
const pathKey = (file) => process.platform === "linux" ? file : file.toLowerCase();
const pathStat = (file) => fs.lstatSync(file, { bigint: true, throwIfNoEntry: false });

function directoryChanged(directory) {
  return new Error(`Directory changed during transaction: ${directory}. Review the original directory and try again.`);
}

function locateDirectory(logical) {
  const missing = [];
  let ancestor = logical;
  while (!pathStat(ancestor)) {
    const parent = path.dirname(ancestor);
    if (parent === ancestor) throw directoryChanged(logical);
    missing.unshift(path.basename(ancestor));
    ancestor = parent;
  }
  const anchor = fs.realpathSync.native(ancestor);
  const stat = pathStat(anchor);
  if (!stat?.isDirectory()) throw new Error(`Expected a directory: ${ancestor}`);
  return { logical, ancestor, anchor, missing, identity: fileIdentity(stat) };
}

function realDirectory(directory) {
  try {
    return fs.realpathSync.native(directory);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") throw directoryChanged(directory);
    throw error;
  }
}

function checkDirectory({ logical, physical, identity }, checkAlias = true) {
  const physicalStat = pathStat(physical);
  if (!physicalStat?.isDirectory() || !sameIdentity(identity, fileIdentity(physicalStat))
    || pathKey(realDirectory(physical)) !== pathKey(physical)
    || (checkAlias && pathKey(realDirectory(logical)) !== pathKey(physical))) throw directoryChanged(logical);
}

function bindDirectory(route, created, mode) {
  let physical = route.anchor;
  let identity = route.identity;
  checkDirectory({ logical: route.ancestor, physical, identity });
  for (const component of route.missing) {
    checkDirectory({ logical: route.logical, physical, identity }, false);
    physical = path.join(physical, component);
    if (!created.has(physical)) {
      try {
        fs.mkdirSync(physical, { mode });
      } catch (error) {
        if (error.code === "EEXIST") throw directoryChanged(route.logical);
        throw error;
      }
      const stat = pathStat(physical);
      if (!stat?.isDirectory()) throw directoryChanged(route.logical);
      created.set(physical, fileIdentity(stat));
    }
    identity = created.get(physical);
  }
  const bound = { logical: route.logical, physical, identity };
  checkDirectory(bound);
  return bound;
}

function readFileSnapshot(file, displayPath) {
  const stat = pathStat(file);
  if (!stat) return { content: null, mode: null, identity: null };
  if (!stat.isFile()) throw new Error(`Expected a regular file: ${displayPath}`);
  const identity = fileIdentity(stat);
  const { O_RDONLY, O_NOFOLLOW = 0, O_NONBLOCK = 0 } = fs.constants;
  const fd = fs.openSync(file, O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
  try {
    const opened = fs.fstatSync(fd, { bigint: true });
    if (!opened.isFile() || !sameIdentity(identity, fileIdentity(opened))) {
      throw new Error(`File changed during reading: ${displayPath}. Run again.`);
    }
    const content = fs.readFileSync(fd);
    const latest = pathStat(file);
    if (!latest?.isFile() || !sameIdentity(identity, fileIdentity(latest))) {
      throw new Error(`File changed during reading: ${displayPath}. Run again.`);
    }
    return { content, mode: Number(latest.mode) & permissionBits, identity };
  } finally {
    fs.closeSync(fd);
  }
}

export function readSnapshot(filePath) {
  const resolved = path.resolve(filePath);
  const route = locateDirectory(path.dirname(resolved));
  if (route.missing.length) return { path: resolved, route, content: null, mode: null, identity: null };
  const directory = { logical: route.logical, physical: route.anchor, identity: route.identity };
  checkDirectory(directory);
  const snapshot = readFileSnapshot(path.join(route.anchor, path.basename(resolved)), resolved);
  checkDirectory(directory);
  return { path: resolved, route, ...snapshot };
}

// A file named as input is only read, so a link to it is followed. Container secrets are mounted as links.
export function readInput(filePath) {
  let target = path.resolve(filePath);
  try {
    target = fs.realpathSync.native(target);
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "ENOTDIR" && error.code !== "ELOOP") throw error;
  }
  return readSnapshot(target);
}

export function parseSnapshot(snapshot, fallback) {
  if (snapshot.content === null) return fallback;
  try {
    return JSON.parse(snapshot.content.toString("utf8").replace(/^\uFEFF/, ""));
  } catch {
    throw new Error(`Invalid JSON in ${snapshot.path}. AgentModelKit reads strict JSON, without comments or trailing commas. Fix the file before continuing.`);
  }
}

export function jsonWrite(snapshot, data, { mode = 0o600 } = {}) {
  let unchanged = false;
  if (snapshot.content !== null) {
    try {
      unchanged = isDeepStrictEqual(parseSnapshot(snapshot), data);
    } catch {
      // Catalog refresh can replace an invalid derived cache.
    }
  }
  const restrictiveMode = snapshot.mode === null ? mode : snapshot.mode & mode;
  return {
    ...snapshot,
    mode: restrictiveMode,
    next: Buffer.from(JSON.stringify(data, null, "\t") + "\n"),
    changed: !unchanged || (process.platform !== "win32" && snapshot.mode !== restrictiveMode),
  };
}

function sameContent(left, right) {
  return left === right || (left !== null && right !== null && left.equals(right));
}

function matchesSnapshot(snapshot, content, expectedMode, expectedIdentity) {
  return sameContent(snapshot.content, content) && (expectedMode === undefined || snapshot.mode === expectedMode)
    && (expectedIdentity === undefined || sameIdentity(snapshot.identity, expectedIdentity));
}

function checkSnapshot(entry, phase) {
  const { plan, expected, directory, target, lock, lockIdentity } = entry;
  checkDirectory(directory);
  if (!checkOwnedFile(lock, lockIdentity)) throw new Error(`A transaction lock changed: ${plan.path}. Run again.`);
  const snapshot = readFileSnapshot(target, plan.path);
  if (!matchesSnapshot(snapshot, expected.content, expected.mode, expected.identity)) {
    throw new Error(`File changed during ${phase}: ${plan.path}. Run again.`);
  }
  checkDirectory(directory);
  return snapshot;
}

export function isBackupPath(file, backup) {
  if (typeof backup !== "string" || !backup.startsWith(file)) return false;
  const suffix = backup.slice(file.length);
  return suffix === backupSuffix || suffix === ".bak" || versionedBackupSuffix.test(suffix);
}

export function backupPaths(file) {
  return [file + backupSuffix, `${file}.${randomUUID()}${backupSuffix}`];
}

export const manualCopyReceiptPath = (backup) => `${backup}.agentmodelkit.restore.local.json`;

// The name for the next copy of a file. A note left beside a deleted copy still holds the usual one.
export function freeBackupPath(file) {
  const [first, versioned] = backupPaths(file);
  return pathStat(first) || pathStat(manualCopyReceiptPath(first)) ? versioned : first;
}

// The note beside a copy names the original file and the bytes it held.
export function copyNote(backup, file, { content, mode }, extra) {
  const note = readSnapshot(manualCopyReceiptPath(backup));
  const hash = createHash("sha256").update(content).digest("hex");
  return {
    ...jsonWrite(note, { schemaVersion: 1, file: path.basename(file), hash, mode, ...extra }),
    watch: true, createOnly: true,
  };
}

// Copies and records can carry keys and machine paths, so a Git work tree that receives one ignores them.
const ignorePatterns = [
  `*${backupSuffix}`, "opencode.json*.bak", "agentmodelkit-models.json*.bak",
  "*.agentmodelkit.restore.local.json", "*.agentmodelkit.rollback.json",
];
const copyOrRecord = /(?:-pbai4devs\.bak|\.agentmodelkit\.(?:restore\.local|rollback)\.json)$/;

function insideGitTree(directory) {
  if (directory.split(path.sep).includes(".git")) return false;
  for (let current = directory; ; current = path.dirname(current)) {
    if (pathStat(path.join(current, ".git"))) return true;
    if (current === path.dirname(current)) return false;
  }
}

// An ignore file that cannot be edited, such as a link, is reported and never stops the write.
function ignorePlan(directory) {
  const file = path.join(directory, ".gitignore");
  const skip = (reason) => {
    console.warn(`Warning: ${file} was not updated because ${reason}. Keep the copies beside it out of Git.`);
    return null;
  };
  let snapshot;
  try {
    snapshot = readSnapshot(file);
  } catch {
    return skip("it cannot be read as a regular file");
  }
  const text = snapshot.content?.toString("utf8") ?? "";
  const lines = new Set(text.split("\n").map((line) => line.trim()));
  const missing = ignorePatterns.filter((pattern) => !lines.has(pattern));
  if (!missing.length) return null;
  // Windows refuses to replace a read-only file, which would fail the whole write.
  if (snapshot.mode !== null && !(snapshot.mode & 0o200)) return skip("it is read-only");
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const added = ["# AgentModelKit: configuration copies and their records", ...missing, ""].join(eol);
  return {
    ...snapshot,
    path: file,
    next: Buffer.concat([snapshot.content ?? Buffer.alloc(0), Buffer.from(!text || text.endsWith("\n") ? added : eol + added)]),
    mode: snapshot.mode ?? 0o644, expectedMode: snapshot.mode ?? undefined, exactMode: snapshot.content !== null,
    changed: true, createOnly: snapshot.content === null, skipBackup: true,
  };
}

function ignorePlans(participants, directories) {
  const receiving = participants.filter((plan) => plan.changed
    && (!plan.skipBackup && plan.content !== null || plan.next && copyOrRecord.test(plan.path)));
  const present = new Set(participants.map((plan) => pathKey(plan.path)));
  return [...new Set(receiving.map((plan) => path.dirname(plan.path)))]
    // An ignore file that is itself being copied or restored stays with that operation.
    .filter((logical) => !present.has(pathKey(path.join(logical, ".gitignore"))))
    .filter((logical) => insideGitTree(directories.get(logical).physical))
    .map(ignorePlan).filter(Boolean);
}

function storeBackup({ plan, target, directory, reservedBackup }, canonical) {
  if (plan.content === null) return null;
  const candidates = reservedBackup ? [reservedBackup] : backupPaths(target);
  for (const candidate of candidates) {
    if (canonical.has(pathKey(candidate))) continue;
    checkDirectory(directory);
    try {
      fs.writeFileSync(candidate, plan.content, { flag: "wx", mode: 0o600 });
      return candidate;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  }
  throw new Error(`Could not back up ${plan.path}`);
}

export function backupConfiguration(file, { apply = false } = {}) {
  const snapshot = readSnapshot(file);
  if (snapshot.content === null) throw new Error(`Configuration file not found: ${snapshot.path}`);
  if (!apply) return { path: snapshot.path, backupPath: null };

  const backup = readSnapshot(freeBackupPath(snapshot.path));
  const note = copyNote(backup.path, snapshot.path, snapshot);
  if (backup.content !== null || note.content !== null) throw new Error(`Backup already exists: ${backup.path}. Try again.`);
  commitWrites([
    { ...snapshot, changed: false, watch: true, expectedMode: snapshot.mode },
    { ...backup, changed: true, watch: true, createOnly: true, next: snapshot.content, mode: 0o600 },
    note,
  ]);
  return { path: snapshot.path, backupPath: path.join(snapshot.route.anchor, path.basename(backup.path)) };
}

function writeTemporary(entry, content, mode, exactMode = entry.plan.exactMode) {
  const fd = fs.openSync(entry.temp, "wx", mode);
  try {
    entry.tempIdentity = fileIdentity(fs.fstatSync(fd, { bigint: true }));
    fs.writeFileSync(fd, content);
    if (exactMode && process.platform !== "win32") {
      fs.fchmodSync(fd, mode);
      if ((fs.fstatSync(fd).mode & permissionBits) !== mode) {
        throw new Error(`Could not set the expected permissions for ${entry.plan.path}.`);
      }
    }
  } finally {
    fs.closeSync(fd);
  }
}

function checkOwnedFile(file, identity) {
  const stat = pathStat(file);
  return Boolean(stat?.isFile() && sameIdentity(identity, fileIdentity(stat)));
}

function removeOwnedFile(directory, file, identity) {
  if (!identity) return;
  try {
    checkDirectory(directory, false);
    if (checkOwnedFile(file, identity)) fs.rmSync(file, { force: true });
  } catch {
    // A detached or replaced directory may contain artifacts that need manual recovery.
  }
}

// Without a listener, a signal ends the process inside the synchronous commit and leaves locks and partial sets.
// With one, Node delivers the signal after the commit. The listener then ends the process the way the signal would.
let signalsDeferred = false;
function deferSignals() {
  if (signalsDeferred) return;
  signalsDeferred = true;
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    process.once(signal, () => process.kill(process.pid, signal));
  }
}

// Synchronous commit avoids yielding between validation, backup and replacement.
export function commitWrites(plans, { gitIgnore = true } = {}) {
  deferSignals();
  const canonical = new Set();
  const directories = new Map();
  const entries = [];
  const watched = [];
  const staged = [];
  const applied = [];
  const transactionId = randomUUID();
  try {
    const participants = plans.filter(({ changed, content, watch }) => changed || content !== null || watch);
    for (const plan of participants) {
      const logical = path.dirname(plan.path);
      if (!directories.has(logical)) directories.set(logical, locateDirectory(logical));
      const current = directories.get(logical);
      const original = plan.route;
      if (original && (pathKey(original.anchor) !== pathKey(current.anchor) || !sameIdentity(original.identity, current.identity)
        || original.missing.join(path.sep) !== current.missing.join(path.sep))) throw directoryChanged(logical);
    }
    const created = new Map();
    for (const [logical, route] of directories) {
      // A new directory lets in whoever may read a file written to it, so project files stay readable inside it.
      const readers = participants.filter((plan) => plan.changed && plan.next && path.dirname(plan.path) === logical)
        .reduce((bits, plan) => bits | plan.mode & 0o044, 0);
      directories.set(logical, bindDirectory(route, created, 0o700 | readers | readers >> 2));
    }
    // Added after the directories exist, so that an ignore file never widens the mode of a new one.
    if (gitIgnore) participants.push(...ignorePlans(participants, directories));
    for (const plan of participants) {
      const directory = directories.get(path.dirname(plan.path));
      const target = path.join(directory.physical, path.basename(plan.path));
      const key = pathKey(target);
      if (canonical.has(key)) throw new Error(`Two files point to ${plan.path}`);
      canonical.add(key);
      const entry = {
        plan, directory, target, lock: `${target}.agentmodelkit.lock`, temp: `${target}.${transactionId}.tmp`,
        expected: { content: plan.content, mode: plan.expectedMode, identity: plan.identity },
      };
      entries.push(entry);
      if (plan.reservedBackup) {
        if (!isBackupPath(plan.path, plan.reservedBackup)) throw new Error("Invalid reserved backup path.");
        entry.reservedBackup = path.join(directory.physical, path.basename(plan.reservedBackup));
      }
    }
    for (const entry of entries) {
      const { plan, directory, lock } = entry;
      if (canonical.has(pathKey(lock))) throw new Error(`A transaction lock is also an input: ${lock}`);
      if (entry.reservedBackup && canonical.has(pathKey(entry.reservedBackup))) {
        throw new Error(`A reserved backup is also a transaction input: ${entry.reservedBackup}`);
      }
      checkDirectory(directory);
      try {
        const fd = fs.openSync(lock, "wx", 0o600);
        try {
          entry.lockIdentity = fileIdentity(fs.fstatSync(fd, { bigint: true }));
        } finally {
          fs.closeSync(fd);
        }
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
        // A run ended by the system or a power cut leaves its lock, and only the person can tell it from a live one.
        throw new Error(`File busy: ${plan.path}. Try again when the other operation finishes. If no AgentModelKit command is running, delete ${lock} and run again.`);
      }
      const current = checkSnapshot(entry, "preparation");
      if (plan.watch) watched.push(entry);
      if (!plan.changed) continue;
      if (plan.next === null && plan.content === null) throw new Error(`Cannot remove an absent file: ${plan.path}`);
      entry.originalMode = current.mode;
      entry.writtenMode = plan.exactMode ? (plan.next === null ? null : plan.mode) : undefined;
      staged.push(entry);
      if (plan.next !== null) writeTemporary(entry, plan.next, plan.mode);
    }
    for (const entry of entries) checkSnapshot(entry, "preparation");
    for (const entry of staged) {
      for (const guard of watched) checkSnapshot(guard, "preparation");
      if (!entry.plan.watch) checkSnapshot(entry, "preparation");
      entry.backupPath = entry.plan.skipBackup ? null : storeBackup(entry, canonical);
    }
    for (const entry of staged) {
      const { plan, directory, target, temp, writtenMode } = entry;
      for (const guard of watched) checkSnapshot(guard, "writing");
      if (!plan.watch) checkSnapshot(entry, "writing");
      if (plan.next !== null && !checkOwnedFile(temp, entry.tempIdentity)) {
        throw new Error(`A transaction file changed: ${plan.path}. Run again.`);
      }
      checkDirectory(directory);
      const writtenIdentity = plan.next === null ? null : entry.tempIdentity;
      if (plan.next === null) fs.unlinkSync(target);
      else if (plan.createOnly) {
        try {
          fs.linkSync(temp, target);
        } catch (error) {
          if (error.code !== "EEXIST") throw error;
          throw new Error(`Destination already exists: ${plan.path}. Run again.`, { cause: error });
        }
      } else {
        fs.renameSync(temp, target);
        entry.tempIdentity = null;
      }
      entry.expected = { content: plan.next, mode: writtenMode, identity: writtenIdentity };
      applied.push(entry);
    }
    if (staged.length) for (const guard of watched) checkSnapshot(guard, "writing");
    const backups = new Map(staged.map(({ plan, backupPath }) => [plan.path, backupPath]));
    return plans.map((plan) => ({ ...plan, backupPath: backups.get(plan.path) ?? null }));
  } catch (error) {
    const recoveryErrors = [];
    for (const entry of applied.reverse()) {
      const { plan, directory, target, temp, originalMode, expected, backupPath } = entry;
      try {
        checkDirectory(directory, false);
        if (!matchesSnapshot(readFileSnapshot(target, plan.path), expected.content, expected.mode, expected.identity)) {
          throw new Error(`File edited externally: ${plan.path}`);
        }
        if (!checkOwnedFile(entry.lock, entry.lockIdentity)) {
          throw new Error(`A transaction lock changed: ${plan.path}. Run again.`);
        }
        if (plan.content === null) {
          checkDirectory(directory, false);
          fs.unlinkSync(target);
        } else {
          checkDirectory(directory, false);
          writeTemporary(entry, plan.content, originalMode, plan.expectedMode !== undefined);
          checkDirectory(directory, false);
          if (!checkOwnedFile(temp, entry.tempIdentity)
            || !matchesSnapshot(readFileSnapshot(target, plan.path), expected.content, expected.mode, expected.identity)) {
            throw new Error(`File edited externally: ${plan.path}`);
          }
          checkDirectory(directory, false);
          if (plan.next === null) fs.linkSync(temp, target);
          else {
            fs.renameSync(temp, target);
            entry.tempIdentity = null;
          }
        }
      } catch (recoveryError) {
        recoveryErrors.push(`${recoveryError.message} (backup: ${backupPath ?? "file was originally absent"})`);
      }
    }
    if (recoveryErrors.length) throw new Error(`${error.message}\n${recoveryErrors.join("\n")}`, { cause: error });
    throw error;
  } finally {
    for (const { directory, temp, tempIdentity, lock, lockIdentity } of entries) {
      removeOwnedFile(directory, temp, tempIdentity);
      removeOwnedFile(directory, lock, lockIdentity);
    }
  }
}

export function readJsonOrNull(filePath) {
  return parseSnapshot(readSnapshot(filePath), null);
}
