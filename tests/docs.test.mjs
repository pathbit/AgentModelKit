import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { anchorsOf, hasAnchor, projectDocs, relativeLinks } from "../scripts/docs.mjs";

test("anchorsOf follows the GitHub heading rules and skips fenced code", () => {
  const anchors = anchorsOf([
    "# Quick start",
    "## GitHub Release, branch `main` and GitHub Packages",
    "## 0.0.3",
    "## Repeated",
    "## Repeated",
    "## [Guide](docs/INSTALL.md) to installing",
    '<a id="explicit"></a>',
    "```md",
    "## Inside code",
    "```",
  ].join("\n"));
  assert.deepEqual([...anchors].sort(), [
    "003",
    "explicit",
    "github-release-branch-main-and-github-packages",
    "guide-to-installing",
    "quick-start",
    "repeated",
    "repeated-1",
  ]);
});

test("relativeLinks collects inline and reference links and leaves out external links, footnotes and code", () => {
  const links = relativeLinks([
    "[guide](docs/INSTALL.md#github-installer) and [top](#quick-start)",
    "[elsewhere](https://example.com) and [contact](mailto:someone@example.com)",
    "Text with a note[^1].",
    "",
    "[changelog]: ../CHANGELOG.md",
    "[npm]: https://www.npmjs.com/",
    "[^1]: Footnote.",
    "```md",
    "[example](NO-SUCH-FILE.md)",
    "```",
  ].join("\n"));
  assert.deepEqual(links, [
    { target: "docs/INSTALL.md#github-installer", file: "docs/INSTALL.md", fragment: "github-installer" },
    { target: "#quick-start", file: "", fragment: "quick-start" },
    { target: "../CHANGELOG.md", file: "../CHANGELOG.md", fragment: undefined },
  ]);
});

test("hasAnchor decodes the fragment and treats a malformed escape as a broken anchor", () => {
  const anchors = anchorsOf("## Über uns");
  assert.equal(hasAnchor(anchors, "über-uns"), true);
  assert.equal(hasAnchor(anchors, "%C3%BCber-uns"), true);
  assert.equal(hasAnchor(anchors, "other-title"), false);
  assert.equal(hasAnchor(anchors, "100%"), false);
});

test("projectDocs lists the Markdown of the project folders and leaves tool folders out", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "amk-docs-"));
  try {
    for (const file of [
      "README.md",
      "notes.txt",
      "AGENTS.md",
      ".github/copilot-instructions.md",
      ".github/PULL_REQUEST_TEMPLATE.md",
      ".github/PULL_REQUEST_TEMPLATE/es.md",
      ".github/skills/review/SKILL.md",
      "docs/releases/0.0.3.md",
      "src/README.es.md",
      "tests/README.md",
      ".pbai4devs/GUIDE.es.md",
      "node_modules/package/README.es.md",
    ]) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), "");
    }
    assert.deepEqual(projectDocs(root).sort(), [
      ".github/PULL_REQUEST_TEMPLATE.md",
      ".github/PULL_REQUEST_TEMPLATE/es.md",
      "README.md",
      "docs/releases/0.0.3.md",
      "src/README.es.md",
      "tests/README.md",
    ]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
