import fs from "node:fs";
import path from "node:path";

// Every document is English (no suffix) with Portuguese (.pt-BR.md) and Spanish (.es.md) copies.
// check-language.mjs, run by npm run check, verifies that they exist.
export const LANGUAGES = ["pt-BR", "es"];
export const translationsOf = (file) => LANGUAGES.map((language) => file.replace(/\.md$/, `.${language}.md`));

// Markdown of the project itself: the files at the root and in .github, and the folders below with their subfolders.
// Tool folders (.pbai4devs, node_modules, local agent outputs) are left out.
const AGENT_OUTPUTS = new Set(["AGENTS.md", ".github/copilot-instructions.md"]);
const DOC_FOLDERS = ["docs", "src", "tests", "examples", "data", "scripts", ".github/PULL_REQUEST_TEMPLATE"];

export function projectDocs(root) {
  const list = (directory, nested) => {
    const base = path.join(root, directory);
    if (!fs.existsSync(base)) return [];
    return fs.readdirSync(base, { withFileTypes: true }).flatMap((entry) => {
      const relative = path.posix.join(directory, entry.name);
      if (entry.isDirectory()) return nested ? list(relative, true) : [];
      return entry.isFile() && entry.name.endsWith(".md") ? [relative] : [];
    });
  };
  return [...list(".", false), ...list(".github", false), ...DOC_FOLDERS.flatMap((directory) => list(directory, true))]
    .filter((file) => !AGENT_OUTPUTS.has(file));
}

const withoutCode = (markdown) => markdown.replace(/```[\s\S]*?```/g, "");

// Relative links of a Markdown document, inline or by reference, outside fenced code.
// `file` is empty for a link to an anchor of the same document. A footnote ("[^1]: text") is not a link.
export function relativeLinks(markdown) {
  const text = withoutCode(markdown);
  return [
    ...[...text.matchAll(/\[[^\]]+\]\(([^)\s]+)\)/g)].map((match) => match[1]),
    ...[...text.matchAll(/^\[(?!\^)[^\]]+\]:[ \t]*(\S+)/gm)].map((match) => match[1]),
  ].filter((target) => !/^(https?:|mailto:)/.test(target)).map((target) => {
    const [file, fragment] = target.split("#");
    return { target, file, fragment };
  });
}

// GitHub heading anchors: lower case, punctuation removed, spaces turned into hyphens.
export function anchorsOf(markdown) {
  const anchors = new Set();
  const seen = new Map();
  const text = withoutCode(markdown);
  for (const [, id] of text.matchAll(/<a\s+(?:id|name)="([^"]+)"/g)) anchors.add(id);
  for (const [, title] of text.matchAll(/^#{1,6}[ \t]+(.+?)[ \t]*#*$/gm)) {
    const slug = title.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "").replace(/ /g, "-");
    const repeats = seen.get(slug) ?? 0;
    seen.set(slug, repeats + 1);
    anchors.add(repeats ? `${slug}-${repeats}` : slug);
  }
  return anchors;
}

// Whether a link fragment names one of the anchors. A malformed percent-encoding names none.
export function hasAnchor(anchors, fragment) {
  try {
    return anchors.has(decodeURIComponent(fragment));
  } catch {
    return false;
  }
}
