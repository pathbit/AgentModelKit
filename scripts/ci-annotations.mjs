import { appendFileSync } from "node:fs";
import { relative } from "node:path";

// Node test reporter for GitHub Actions: each failed test becomes an error annotation, so the cause is
// visible on the commit and pull request pages without opening the job log.
const escapeData = (text) => text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
const escapeProperty = (text) => escapeData(text).replaceAll(":", "%3A").replaceAll(",", "%2C");

export default async function* annotations(source) {
  const results = new Map();
  let counts;
  for await (const { type, data } of source) {
    if (type === "test:pass" && data.details.type === "test") {
      const file = relative(process.cwd(), data.file).replaceAll("\\", "/");
      const id = `${file}:${data.line} ${data.name}`;
      results.set(id, !data.skip && !data.todo);
    }
    if (type === "test:summary" && !data.file) counts = data.counts;
    if (type !== "test:fail") continue;
    const error = data.details?.error;
    if (error?.failureType === "subtestsFailed") continue;
    const cause = error?.cause ?? error;
    const where = data.file ? `${data.file}:${data.line ?? 1}\n` : "";
    const message = `${where}${cause?.stack ?? cause?.message ?? cause ?? "failed"}`.slice(0, 3000);
    yield `::error title=${escapeProperty(data.name)}::${escapeData(message)}\n`;
  }
  const job = process.env.AMK_TEST_JOB;
  if (job) {
    if (!counts?.passed || counts.failed || counts.cancelled || counts.todo ||
        results.size !== counts.tests || counts.skipped + counts.passed !== results.size) {
      throw new Error("Incomplete, duplicated or unsuccessful test results");
    }
    appendFileSync(process.env.GITHUB_OUTPUT, `${job}=${JSON.stringify(Object.fromEntries(results))}\n`);
  }
}
