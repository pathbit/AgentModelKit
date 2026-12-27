# Contributing

[Português (Brasil)](CONTRIBUTING.pt-BR.md) · [Español](CONTRIBUTING.es.md)

AgentModelKit is a PathBit project. Changes go into `main` after they are verified.

## Environment

Use [Node.js 18 or later](https://nodejs.org/en/download) with npm.
Clone the project with Git and enter the checkout to test.

```console
git clone https://github.com/pathbit/AgentModelKit.git
cd AgentModelKit
npm run check
npm test
npm run test:package
```

The checkout uses built-in Node.js modules and has no lockfile. Run the
checks right after cloning. To try only a CLI change, use
`node src/agentmodelkit.mjs --help` or `npm run cli -- --help`.

`npm run check` checks the structure and catalogs, `npm test` runs the local
unit and integration suite and `npm run test:package` packs the CLI and runs
its binaries with npm exec in a temporary cache and temporary profiles.
Integration tests use fixture HTTP servers and temporary fake profiles and
keys, so they need no real credentials. CI runs the checks on Windows, macOS
and Linux. To preview the external catalog sources, run
`npm run catalog:update -- --dry-run`.

On macOS with the clients installed, `npm run test:gateways` adds the inference
tests against a local synthetic gateway. They cover VS Code Desktop's Custom
Endpoint, the Codex and OpenCode engines, the Claude Code protocol and an
external MiMo Code CLI provider, with disposable profiles and fake keys.

Use `COPILOT_HOME`, `VSCODE_USER_DIR` and `AGENTMODELKIT_CATALOG_DIR` to keep
experiments apart from your usual profiles.

When you change a provider or client, test the generated configuration, how it coexists with existing entries and what happens when a write or a source query fails. When you update data, regenerate it as described in [data/README.md](data/README.md) and check the IDs in [data/curation.json](data/curation.json).

Use English for source code, scripts, tests and terminal messages. Every document exists in English (unsuffixed), Brazilian Portuguese (`.pt-BR.md`) and Spanish (`.es.md`), in the same folder, with the language switcher on the first line under the title. Update the three together and point links to the same language. `npm run check` rejects Portuguese outside the translations and a document without them.

Send your pull request from your fork to `main` and check the CI tests before asking for review. The maintainer authorizes the tag and the publication following the [release process](docs/RELEASE.md).

## AgentDevKit

PathBit maintains the project together with [AgentDevKit](https://github.com/pathbit/AgentDevKit). The [shared folder](https://github.com/pathbit/AgentModelKit/blob/main/.pbai4devs/README.md) holds its resources.

The [.pbai4devs/project.json](https://github.com/pathbit/AgentModelKit/blob/main/.pbai4devs/project.json) file registers the Portuguese language and the Codex client. With [Node.js 24 LTS or later](https://nodejs.org/en/download), run at the root of the clone:

```console
node .pbai4devs/scripts/sincronizar-agentes/SCRIPT.mjs
node .pbai4devs/scripts/sincronizar-agentes/SCRIPT.mjs --check
```

The sync recreates `AGENTS.md`, `.agents/` and `.codex/` in the checkout. Git ignores those files. The local Copilot references in `.github` are ignored too, and the GitHub infrastructure stays versioned. To change the shared selection, review the manifest and sync again.
