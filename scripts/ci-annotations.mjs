// Node test reporter for GitHub Actions: each failed test becomes an error annotation, so the cause is
// visible on the commit and pull request pages without opening the job log.
const escapeData = (text) => text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
const escapeProperty = (text) => escapeData(text).replaceAll(":", "%3A").replaceAll(",", "%2C");

export default async function* annotations(source) {
  for await (const { type, data } of source) {
    if (type !== "test:fail") continue;
    const error = data.details?.error;
    if (error?.failureType === "subtestsFailed") continue;
    const cause = error?.cause ?? error;
    const where = data.file ? `${data.file}:${data.line ?? 1}\n` : "";
    const message = `${where}${cause?.stack ?? cause?.message ?? cause ?? "failed"}`.slice(0, 3000);
    yield `::error title=${escapeProperty(data.name)}::${escapeData(message)}\n`;
  }
}
