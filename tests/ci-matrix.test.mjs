import assert from "node:assert/strict";
import test from "node:test";
import { verifyMatrix } from "../scripts/ci-matrix.mjs";

test("the matrix requires a pass for every test, including native clients", () => {
  const clients = JSON.stringify({ desktop: true, shell: false });
  const shell = JSON.stringify({ desktop: false, shell: true });
  const reports = { Linux: shell, current: shell, Windows: shell, macOS: clients };
  assert.equal(verifyMatrix(reports), 2);
  assert.throws(() => verifyMatrix({ ...reports, macOS: shell }), /No passing job/);
  assert.throws(() => verifyMatrix({ ...reports, current: "" }), /Missing test report/);
  assert.throws(() => verifyMatrix({ ...reports, Linux: "{}" }), /Empty test report/);
  assert.throws(() => verifyMatrix({ ...reports, Linux: '{"shell":true}' }), /inventories differ/);
  assert.throws(() => verifyMatrix({ ...reports, Linux: '{"shell":"skipped"}' }), /Invalid result/);
});
