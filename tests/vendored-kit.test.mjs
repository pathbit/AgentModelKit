// The scripts under .pbai4devs are the ones the kit lock lists, byte for byte.
// A kit update drops from the lock what it no longer installs: a copy left behind
// is old code that no hash check covers.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);

function scripts(folder) {
  return readdirSync(new URL(`${folder}/`, root), { withFileTypes: true }).flatMap((entry) => {
    const path = `${folder}/${entry.name}`;
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : scripts(path);
    return entry.name.endsWith(".mjs") ? [path] : [];
  });
}

test("every vendored kit script is listed in the lock with its content", () => {
  const listed = JSON.parse(readFileSync(new URL(".pbai4devs/source-lock.json", root), "utf8")).files;
  const stale = scripts(".pbai4devs/scripts").filter(
    (path) => listed[path] !== createHash("sha256").update(readFileSync(new URL(path, root))).digest("hex"),
  );

  assert.deepEqual(stale.sort(), []);
});
