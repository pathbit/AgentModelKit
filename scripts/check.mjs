#!/usr/bin/env node
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateBundledCatalogs } from "../src/catalogs/index.mjs";
import { anchorsOf, hasAnchor, projectDocs, relativeLinks } from "./docs.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const REQUIRED_PATHS = [
  ".vscode",
  ".vscode/settings.json",
  ".vscode/extensions.json",
  ".vscode/.gitignore",
  ".gitattributes",
  ".gitignore",
  ".editorconfig",
  ".env.example",
  ".npmrc",
  ".github/ISSUE_TEMPLATE/bug_report.yml",
  ".github/ISSUE_TEMPLATE/bug_report_pt-BR.yml",
  ".github/ISSUE_TEMPLATE/bug_report_es.yml",
  ".github/ISSUE_TEMPLATE/feature_request.yml",
  ".github/ISSUE_TEMPLATE/feature_request_pt-BR.yml",
  ".github/ISSUE_TEMPLATE/feature_request_es.yml",
  ".github/ISSUE_TEMPLATE/config.yml",
  ".github/PULL_REQUEST_TEMPLATE.md",
  ".github/workflows/ci.yml",
  ".github/workflows/release.yml",
  ".github/workflows/update-catalogs.yml",
  "src/agentmodelkit.mjs",
  "src/cli.mjs",
  "src",
  "src/ui/prompts.mjs",
  "docs",
  "docs/README.md",
  "tests",
  "tests/cli.test.mjs",
  "tests/prompts.test.mjs",
  "data/opencode-catalog.json",
  "data/freellmapi-catalog.json",
  "data/curation.json",
  "data/awesome-free-providers.json",
  "data/README.md",
  "examples",
  "examples/README.md",
  "examples/opencode.freellmapi.json",
  "examples/provider.local.example.json",
  "README.md",
  "CONTRIBUTING.md",
  "CHANGELOG.md",
  "LICENSE",
  "package.json",
];

for (const rel of REQUIRED_PATHS) {
  const full = path.join(root, rel);
  assert.ok(fs.existsSync(full), `Missing required file or directory: ${rel}`);
}

// The entry points live in src/, and generated or secret files never live at the repository root.
const FORBIDDEN_PATHS = ["bin", ".env", "opencode.key", "freellmapi.key", "providers.json", "chatLanguageModels.json"];
for (const rel of FORBIDDEN_PATHS) {
  assert.ok(!fs.existsSync(path.join(root, rel)), `Sensitive or generated path must not live at the repository root: ${rel}`);
}

const JSON_FILES = [
  "package.json",
  ".vscode/settings.json",
  ".vscode/extensions.json",
  "data/opencode-catalog.json",
  "data/freellmapi-catalog.json",
  "data/curation.json",
  "data/awesome-free-providers.json",
  "examples/vscode.chatLanguageModels.free.json",
  "examples/copilot.providers.free.json",
  "examples/opencode.freellmapi.json",
  "examples/provider.local.example.json",
];

for (const rel of JSON_FILES) {
  const full = path.join(root, rel);
  const raw = fs.readFileSync(full, "utf8");
  JSON.parse(raw);
}

validateBundledCatalogs();

const vsSampleText = fs.readFileSync(path.join(root, "examples/vscode.chatLanguageModels.free.json"), "utf8");
const vsSample = JSON.parse(vsSampleText);
assert.ok(vsSampleText.includes('"customendpoint"'), "The VS Code example must use the customendpoint vendor");
const validVendors = new Set([
  "agent-host-claude",
  "agent-host-codex",
  "agent-host-copilotcli",
  "anthropic",
  "azure",
  "cloud-sandbox",
  "copilot",
  "customendpoint",
  "gemini",
  "ollama",
  "openai",
  "openrouter",
  "xai",
]);
for (const block of vsSample) {
  assert.ok(validVendors.has(block.vendor), `Invalid vendor in the VS Code example: ${block.vendor}`);
}

const MD_FILES = projectDocs(root);

const read = (file) => fs.readFileSync(file, "utf8");
const anchorCache = new Map();
function anchorsIn(file) {
  if (!anchorCache.has(file)) anchorCache.set(file, anchorsOf(read(file)));
  return anchorCache.get(file);
}

let checkedLinks = 0;
let checkedAnchors = 0;
for (const rel of MD_FILES) {
  const filePath = path.join(root, rel);
  assert.ok(fs.existsSync(filePath), `Missing documentation: ${rel}`);
  for (const { target, file, fragment } of relativeLinks(read(filePath))) {
    const resolved = file ? path.resolve(path.dirname(filePath), file) : filePath;
    if (file) {
      assert.ok(fs.existsSync(resolved), `Broken link in ${rel}: ${target}`);
      checkedLinks++;
    }
    if (fragment && resolved.endsWith(".md")) {
      assert.ok(hasAnchor(anchorsIn(resolved), fragment), `Broken anchor in ${rel}: ${target}`);
      checkedAnchors++;
    }
  }
}

const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
assert.equal(pkg.type, "module");
assert.deepEqual(pkg.bin, { agentmodelkit: "src/agentmodelkit.mjs", amk: "src/agentmodelkit.mjs" });

// Portuguese stays in translations and legacy modules, and every document has its pt-BR and es copies.
const language = spawnSync(process.execPath, [path.join(root, "scripts/check-language.mjs"), root], { stdio: "inherit" });
assert.equal(language.status, 0, "The language check failed. Its findings are listed above.");

console.log(
  `check OK: ${REQUIRED_PATHS.length} required paths, ${JSON_FILES.length} JSON files, ${MD_FILES.length} documents, ${checkedLinks} Markdown links and ${checkedAnchors} anchors verified.`
);
