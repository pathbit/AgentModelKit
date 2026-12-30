import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const jobs = ["Linux", "Windows", "macOS", "current"];

// Keep skips visible on each host. A conditional test needs a real pass somewhere.
export function verifyMatrix(reports) {
  const rows = jobs.map(job => {
    assert.ok(reports[job], `Missing test report for ${job}`);
    const row = JSON.parse(reports[job]);
    assert.ok(row && !Array.isArray(row) && Object.keys(row).length, `Empty test report for ${job}`);
    assert.ok(Object.values(row).every(result => typeof result === "boolean"), `Invalid result in ${job}`);
    return row;
  });
  const cases = Object.keys(rows[0]).sort();
  for (const row of rows.slice(1)) {
    assert.deepEqual(Object.keys(row).sort(), cases, "Test inventories differ across jobs");
  }
  const missing = cases.filter(id => !rows.some(row => row[id]));
  assert.deepEqual(missing, [], "No passing job for these tests");
  return cases.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const count = verifyMatrix(JSON.parse(process.env.AMK_TEST_REPORTS));
  console.log(`Verified ${count} distinct tests across ${jobs.length} jobs. All have a passing result.`);
}
