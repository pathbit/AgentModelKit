import { stableVersion } from "./verify-npm-release.mjs";

// A released installer names the version it installs and the SHA-256 of that release's package.
export function stampInstaller(name, source, { version, digest }) {
  if (!stableVersion.test(version) || !/^[0-9a-f]{64}$/.test(digest)) throw new Error("Expected a stable version and a SHA-256.");
  const stamps = name === "install.sh"
    ? [["kit_version=", `kit_version=${version}`], ["kit_digest=", `kit_digest=${digest}`]]
    : [["$kitVersion = ''", `$kitVersion = '${version}'`], ["$kitDigest = ''", `$kitDigest = '${digest}'`]];
  const lines = source.split("\n");
  for (const [empty, stamped] of stamps) {
    const index = lines.findIndex((line) => line.trimEnd() === empty);
    if (index < 0) throw new Error(`${name} has no line to stamp: ${empty}`);
    lines[index] = lines[index].replace(empty, () => stamped);
  }
  return lines.join("\n");
}
