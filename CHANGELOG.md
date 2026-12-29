# Changelog

[Português (Brasil)](CHANGELOG.pt-BR.md) · [Español](CHANGELOG.es.md)

## 0.0.5

- Automatic tagging retries GitHub requests for CI jobs and requires a single build decision before creating a release tag.
- The language check now follows HTML comments across lines and reports the source line of each issue.
- The contributor guides now use the AgentDevKit 0.1.0 sync command. The CLI and bundled model catalogs are unchanged.

## 0.0.4

- New commands: `restore [client | copy]` returns the project and the profiles to the previous configuration, `backup <file> --apply` saves a one-off copy and `rollback vscode --apply` undoes the last write to the VS Code profile. `0.0.3` did not have them.
- `restore` only shows what would change. With `--apply`, it writes and keeps every file it replaces. Without a path, it only picks copies that the kit recorded or named, and a recorded setup comes before any copy made by `backup`. Given a path, it also accepts copies made by `backup` and `rollback` and copies of the saved key.
- Automatic copies now use the `-pbai4devs.bak` suffix, and each write records its history in `<file>.agentmodelkit.restore.local.json`, without the folder path.
- In a Git repository, copies and records go into the folder's own `.gitignore`. Before, a copy of an `opencode.json` holding the key showed up in `git status`.
- `install.sh` and `install.ps1` are published with the release. They install that version's package after checking its SHA-256 and need only Node.js 18+, which they download when missing.
- `--vscode-path <file>` selects the `chatLanguageModels.json` of a specific VS Code profile.
- Reapplying `init` or `add` to OpenCode keeps the existing key reference. Before, the `{env:…}` or `{file:…}` reference could be replaced.
- `doctor` only runs `copilot`, `code` and `opencode` found in absolute `PATH` folders. Before, a program with one of those names in the current folder could run.
- `doctor` says when it found a program but could not read its version. Before, it reported `not found on PATH` when the program took more than 4 s or ended with an error.
- The CLI warns when the key goes to another machine over HTTP without TLS.
- `--port` selects the FreeLLMAPI server even when `FREELLMAPI_URL` is set. Before, the variable won and the option was ignored.
- When a model or catalog query cannot reach the server, the error names the server and the reason. Before, the message was just `fetch failed`.
- `catalog --source` with an unknown value lists the accepted sources.
- The README now covers the quick start and common tasks. The installer, the pinned version, pnpm, Yarn and the GitHub sources are in `docs/INSTALL.md`.
- `docs/CLIENTS.md` covers the three clients the CLI configures. Codex CLI, Claude Code and the roadmap clients are in `docs/CLIENTS-MANUAL.md`.
- English is now the main documentation language, in the unsuffixed files, with Portuguese (`.pt-BR.md`) and Spanish (`.es.md`) copies.
- CI checks documentation without building the package and builds the distribution only when its inputs change.
- Ctrl+C during a write no longer leaves the set of files half done. The write finishes, the `.agentmodelkit.lock` files are removed and only then the command exits. Before, the locks stayed on disk and every later run stopped with `File busy`.
- The `File busy` message shows the path of the `.agentmodelkit.lock` file, which can be deleted when no other AgentModelKit command is running. A lock left by a killed run blocked the file without saying what to remove.
- An option written as `--key=value` or `-kvalue` is rejected without repeating the value in the error, which asks for the value after a space. Before, the whole key appeared in `Unknown option`.
- Model lists and catalogs read from the network are limited to 16 MiB. A larger, truncated or non-JSON response gives an error with the server name. Before, the whole body was read into memory and the error was `Unexpected token` or only the timeout warning.
- A model list with control characters in an ID is rejected, and a name that holds them or is not text is replaced by the ID. Before, an escape sequence from the server reached the menu and the removal list and could clear the screen or change the terminal title.
- Options may come before the command, as in `--yes init` or `--dry-run restore`. Before, the command had to be the first argument and the CLI answered `Unexpected argument: init`.
- `--key-file` and `--provider-file` accept a symbolic link to the file, such as the secrets mounted by Docker and Kubernetes. Before, the CLI stopped with `Expected a regular file`.
- A `--provider-file` that does not exist is reported as not found. Before, the error was `Invalid manifest`.
- On Windows, writing a file right after one with the same name was deleted no longer fails with `File changed during writing`.
- The `.opencode` folder the CLI creates gets the normal project permissions (`755` with the default umask). Before, it was created as `700`, and other users and containers could not read `opencode.json`, which is written readable. Profile and key folders stay `700`.
- A key with a control character or outside Latin-1, such as the zero-width space picked up when copying, is rejected before anything is written. Before, it was saved in the `.key` file and the settings, and no client could send it.
- A catalog cache with valid JSON but no model lists gives `Invalid cache … Run catalog update`. Before, the error was `Cannot read properties of undefined`.
- `npm run test:package` works with npm 12, `npm test` uses a temporary HOME and `npm run check` validates link anchors and the language rules.
- The automatic release fails when distributed files change without a version increase. Before, publication was skipped silently.
- A manual provider whose list returns IDs as `models/<id>`, like Google AI Studio's, no longer loses models. Before, `--live` rejected all of them and `prune --apply` removed the ones that work.
- In OpenCode, the kit's providers appear as `AgentModelKit: …`. Before, the Go plan one had the same name as OpenCode's own provider, `OpenCode Go`.
- `doctor` reports `none` when no FreeLLMAPI server answered. Before, it showed the default URL as detected.
- The invalid JSON error says that comments and trailing commas are not read.

## 0.0.3

[Release record](docs/releases/v0-0-3/RELEASE.md)

- Package commands in Portuguese, English and Spanish include `@latest` and the pinned version `@0.0.3`.
- GitHub Releases use the `agentmodelkit-<version>.tgz` format.
- CI checks that the installation examples match the package version.

## 0.0.2

[Release record](docs/releases/v0-0-2/RELEASE.md) · [Spec](docs/specs/release-0-0-2/SPEC.md)

- `--version` and `-v` print the version declared in the package.
- Reapplying VS Code setup preserves custom headers and secret references for the same endpoint.
- The release checks that npmjs serves the public tarball and that it matches the CI artifact.
- Requirements, terminal experience and roadmap now record the delivery's scope and checks.

## 0.0.1

[Release record](docs/releases/v0-0-1/RELEASE.md)

- CLI with no runtime dependencies that configures VS Code and GitHub Copilot CLI with `npx`.
- OpenCode Go/PAYG, FreeLLMAPI and providers defined by a local manifest.
- Incremental additions, optional replacement, backups and removal of models confirmed missing upstream.
- Catalogs shipped in the package, refreshable cache, versioned curation and monthly source checks.
- Chat Completions, Responses and Messages protocol support.
- Validation and publishing workflow for npmjs and GitHub after approval.
- Brazilian Portuguese, English and Spanish documentation with an English CLI.
- Native per-project OpenCode 2 configuration and checkbox selection of agents.
