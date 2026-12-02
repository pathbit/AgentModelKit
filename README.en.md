# AgentModelKit

[Português (Brasil)](README.md) · [Español](README.es.md) · [Documentation](docs/README.en.md) · [Examples](examples/README.en.md)
· [Package on npmjs][npm-package] · [GitHub releases][github-releases]

AgentModelKit configures AI providers and models in **OpenCode**, **VS Code** and **GitHub Copilot CLI**. The CLI runs on Windows, macOS and Linux, accepts parameters for automation, and includes an interactive terminal picker. PathBit maintains it alongside [AgentDevKit](https://github.com/pathbit/AgentDevKit/blob/main/README.en.md).

The guide also covers native model setup in **Codex CLI** and **Claude Code**.
[Set up any of the five clients](docs/CLIENTS.en.md).

CLI help and messages are in English.

## Prerequisites

The [GitHub installer](#install-from-github) can prepare Node.js and npm
for you. The Node.js prerequisites below apply to running the npm package
directly.

Install [Node.js 18 or later](https://nodejs.org/en/download). Prefer a
supported LTS release. The official distribution includes npm and npx.
Check with `node --version` and `npm --version`. If you prefer `dlx`, install
[pnpm][pnpm-install] or [modern Yarn][yarn-install].

To use the models, install your chosen client and configure the provider
credential. FreeLLMAPI requires a running instance.
[Git][git-download] is needed to run from a Git URL or clone the
repository.

## Quick start

### Install from GitHub

In your project directory, download and run the script for your system.
It reuses a compatible Node.js installation with npm or downloads and
verifies the official LTS runtime in your user cache. An interactive
terminal opens the setup menu.

**macOS and Linux**

```sh
curl -fL -o install.sh https://raw.githubusercontent.com/pathbit/AgentModelKit/main/install.sh
bash install.sh
```

**Windows PowerShell**

```powershell
Invoke-WebRequest -UseBasicParsing -Uri https://raw.githubusercontent.com/pathbit/AgentModelKit/main/install.ps1 -OutFile install.ps1
Unblock-File -LiteralPath .\install.ps1
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1
```

This uses Bash and curl or wget on macOS and Linux, and PowerShell on
Windows. In a checkout, use the included script. To return to the previous
configuration later, run `bash install.sh restore` or `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 restore`.

### Use npm

In your project folder, run the [npmjs package][npm-package] without
signing in. Check the version and preview the OpenCode Console (PAYG)
configuration using the catalog bundled with AgentModelKit.

```console
npx --yes @pathbit/agentmodelkit@latest --version
npx --yes @pathbit/agentmodelkit@latest init --providers opencode --tiers payg --targets opencode --yes --dry-run
```

The preview prints a line such as `[opencode] dry run · … selected model(s)`
with the path `.opencode/opencode.json`. To apply, remove `--dry-run` and run
the same command. The CLI reports `updated` or `no changes`. To authenticate
to Console, set `OPENCODE_API_KEY` in the environment that launches OpenCode
or use a [key file reference](docs/CLIENTS.en.md#opencode-in-a-project).

Use the following command for the interactive menu.

```console
npx --yes @pathbit/agentmodelkit@latest opencode
```

Use **↑↓** to navigate, **Space** to select clients, **A** to select or
clear all, and **Enter** to confirm. The wizard also asks for the plan
or connection and requests a key when needed.

To use another folder in OpenCode, pass `--project-dir <path>`.
Check the paths and model counts with `npx --yes @pathbit/agentmodelkit@latest doctor`.
To verify authentication, select a model in the client, send a message
and confirm that it receives a reply.

| To… | Quick option |
| --- | --- |
| Choose the project's clients | Mark several in the wizard, pass `vscode copilot` after the provider, or use `--targets all`. |
| Add a model or provider | Use `add --providers <id> --models <ids>` or `add --provider-file ./my-provider.json`. |
| Load recommended models | Add `--powerful`. |
| Refresh the catalog | Use `catalog update`. |
| Check and remove missing models | Run `prune --providers <id>` and add `--apply` to apply. |
| Return to the previous configuration | Run `restore`. Pass a backup path to select another version. [Restore configuration files](docs/CLIENTS.en.md#backups-and-previews). |
| Review detected files and clients | Run `doctor`. |

## Other ways to run

Use one of these package managers to run the package from npmjs.
`@latest` requests the version marked as latest on npmjs. Pin a version
for reproducible automation runs.

| Package manager | Latest stable release | Pinned version |
| --- | --- | --- |
| npm | `npx --yes @pathbit/agentmodelkit@latest --version` | `npx --yes @pathbit/agentmodelkit@0.0.3 --version` |
| pnpm | `pnpm dlx @pathbit/agentmodelkit@latest --version` | `pnpm dlx @pathbit/agentmodelkit@0.0.3 --version` |
| Yarn | `yarn dlx @pathbit/agentmodelkit@latest --version` | `yarn dlx @pathbit/agentmodelkit@0.0.3 --version` |

After confirming the version, replace `--version` with `init` and the
quick-start options. See the
[pnpm][pnpm-dlx] and [modern Yarn][yarn-dlx] references.

If pnpm or Yarn enforces a minimum release age, `@latest` may resolve to
an earlier version. Check the `--version` output. A pinned version can
also be refused until it becomes eligible. Wait for the release or use
the `npx` command for a newly published version.
[pnpm policy][pnpm-age] · [Yarn policy][yarn-age]

### Optional GitHub sources

You can also use a GitHub release tarball or the `main` branch.
npm 12 or later requires permission for these sources. On npm 11 or
earlier, omit `--allow-remote=root` or `--allow-git=root`.
[Official npm options][npm-source-options].

#### From a GitHub release

Run the `.tgz` for a published version. It requires Node.js and its bundled `npx`.

```console
npx --yes --allow-remote=root https://github.com/pathbit/AgentModelKit/releases/download/v0.0.3/agentmodelkit-0.0.3.tgz --version
```

#### From the source on GitHub

With [Git installed][git-download], run the development version from the `main` branch.

```console
npx --yes --allow-git=root "git+https://github.com/pathbit/AgentModelKit.git#main" --version
```

## Direct use and automation

`npx` downloads the package to the npm cache and runs the CLI. The command configures client files and leaves installation of editors, extensions, providers, runtimes and models to you. A `--dry-run` leaves configuration, credentials and backups untouched.

To run the examples from GitHub, replace the `npx --yes @pathbit/agentmodelkit` prefix with the [command for your chosen source](#other-ways-to-run) up to and including its URL. Keep the npm options for your version and put the example's CLI arguments after the URL.

```bash
# Configure OpenCode in VS Code and Copilot CLI.
npx --yes @pathbit/agentmodelkit opencode vscode copilot

# Configure local FreeLLMAPI in VS Code (the wizard asks for the unified key).
npx --yes @pathbit/agentmodelkit freellmapi vscode --connection local --url http://127.0.0.1:3001/v1

# Preview local FreeLLMAPI setup in all three clients.
npx --yes @pathbit/agentmodelkit freellmapi --targets all --url http://127.0.0.1:3001/v1 --dry-run

# Preview adding the curated models from Go and Console.
npx --yes @pathbit/agentmodelkit add --providers opencode --tiers all --powerful --dry-run
```

`--yes` **after the package name** disables AgentModelKit prompts. `--yes` before the name confirms npm's cache prompt.

To configure OpenCode in another directory, pass `--project-dir <directory>`. Without `--targets`, OpenCode is also the non-interactive default. Use `--targets all` to include all three clients.

## Add, replace and remove models

- `add` and `init` add models and update selected entries. Other models and providers remain available.
- `--replace` replaces managed selections for the specified providers after creating backups. Preview the changes with `--dry-run`.
- `--models` accepts comma-separated IDs. Use `<group>/<model>` to distinguish the same ID in Go and PAYG.
- `--default-model` explicitly sets the Copilot CLI default. Pass the model ID or the qualified selection shown by the command.
- `prune` queries the full upstream list and previews removal of managed models that have disappeared. Add `--apply` to remove them. A FreeLLMAPI model still listed upstream stays configured even if it currently needs a key or has exhausted its quota.

```bash
npx --yes @pathbit/agentmodelkit prune --providers opencode
npx --yes @pathbit/agentmodelkit prune --providers opencode --apply
npx --yes @pathbit/agentmodelkit prune --url 'https://llm.example.com/v1/t/EXAMPLE_TOKEN'
```

Every change to an existing file saves its previous bytes in a copy in the same directory with the suffix `-pbai4devs.bak`. The CLI prints the backup paths. Invalid configuration JSON stops the operation before writing any client configuration.

## Providers and catalogs

| Provider | Options |
| --- | --- |
| OpenCode | `--tiers go` for a subscription and `--tiers payg` for Console. `all` includes both. OpenCode Free is restricted to the OpenCode client. Free entries appear in `catalog list` for reference. |
| FreeLLMAPI | For local setup, enter the server URL and unified key. An agent URL includes the credential. The default router is `auto`. See [remote setup and advanced modes](docs/PROVIDERS.en.md#freellmapi). |
| Manual provider | Pass a [JSON manifest](examples/provider.local.example.json) with `--provider-file`. Repeat the flag to include multiple providers. |

`--powerful` loads the editorial selection from [data/curation.json](data/curation.json). For FreeLLMAPI it includes router strategies. For a manual provider, list recommended models in `powerfulIds`. The selection is versioned and can be reviewed monthly. AgentModelKit uses the published data directly when selecting models.

```bash
# List the catalogs in use.
npx --yes @pathbit/agentmodelkit catalog list

# Fetch the official OpenCode catalog and the signed FreeLLMAPI distribution.
npx --yes @pathbit/agentmodelkit catalog update

# Preview one catalog refresh.
npx --yes @pathbit/agentmodelkit catalog update --source opencode --dry-run

# Load models from your endpoint using a local manifest.
npx --yes @pathbit/agentmodelkit add --provider-file ./my-provider.json --dry-run
```

The package includes catalog files in `data/`. `catalog update` uses a cache outside the package. Use `--live` to query OpenCode during configuration. FreeLLMAPI live configuration queries your server. Its published catalog serves as a product reference. [Sources, cache and monthly refresh details](data/README.en.md).

## Credentials and clients

- **OpenCode 2** reads models from `.opencode/opencode.json`. The key stays as a reference to the provider environment variable or the file passed with `--key-file`. Use `--no-save-key` to keep only the file you provided.
- **Copilot CLI** uses `apiKey` in the named-provider `providers.json` schema. Use `--key-file`, `OPENCODE_API_KEY`, `FREELLMAPI_API_KEY` or the masked terminal prompt. `--no-save-key` skips the separate `.key` copy. Managed files and backups use restrictive permissions on POSIX systems.
- In **VS Code**, guided commands configure authentication through headers in the user profile. Keep the profile and backups private. To use the editor's secret storage, see [Clients](docs/CLIENTS.en.md#vs-code).
- `doctor` reports versions, paths and key-file presence. See [Clients](docs/CLIENTS.en.md) for custom paths, backups and restoration.

## Development and publishing

```bash
npm run check
npm test
npm run test:package
```

On macOS with the clients installed, run `npm run test:gateways` to
include inference tests with a synthetic local gateway. These cover
VS Code Desktop Custom Endpoint, the Codex and OpenCode engines, the
Claude Code protocol, and an external provider in MiMo Code CLI.
The tests use disposable profiles and fake keys.

The [contribution guide](CONTRIBUTING.en.md) explains how to test the
checkout without a dependency installation step. Reviewed changes go to
`main`. The maintainer approves the release tag after testing. The
[release process](docs/RELEASE.en.md) validates and reuses the same
tarball for npmjs, GitHub Packages and GitHub Releases.

---

## AgentDevKit

The [shared directory](https://github.com/pathbit/AgentModelKit/blob/main/.pbai4devs/README.md) contains the AgentDevKit resources.

The [.pbai4devs/project.json](https://github.com/pathbit/AgentModelKit/blob/main/.pbai4devs/project.json) file selects Portuguese and the Codex client. With [Node.js 24 LTS or later](https://nodejs.org/en/download), run these commands from the clone root:

```console
node .pbai4devs/scripts/sincronizar-agentes/SCRIPT.mjs
node .pbai4devs/scripts/sincronizar-agentes/SCRIPT.mjs --check
```

Synchronization restores `AGENTS.md`, `.agents/`, and `.codex/` in the checkout. Git ignores these files. Git also ignores local Copilot references in `.github` and tracks GitHub infrastructure. To change the shared selection, review the manifest and synchronize again.

---

## Contributing and Branch Protection

- Open a pull request from your fork targeting `main`. Check that CI passes before requesting review.
- See the [contribution guide](CONTRIBUTING.en.md). For bugs or requests to support new providers, open an [issue](https://github.com/pathbit/AgentModelKit/issues).

---

## 📄 License

The project uses the MIT License. Read the full text in [LICENSE](LICENSE).

You may use, modify, and distribute the software, including commercially, provided that copies include the copyright and license notices. The software comes without warranty.

[npm-source-options]: https://docs.npmjs.com/cli/v12/commands/npm-install/#allow-remote
[npm-package]: https://www.npmjs.com/package/@pathbit/agentmodelkit
[github-releases]: https://github.com/pathbit/AgentModelKit/releases
[git-download]: https://git-scm.com/install/
[pnpm-install]: https://pnpm.io/installation
[yarn-install]: https://yarnpkg.com/getting-started/install
[pnpm-age]: https://pnpm.io/settings/dependency-resolution#minimumreleaseage
[pnpm-dlx]: https://pnpm.io/cli/pnx
[yarn-dlx]: https://yarnpkg.com/cli/dlx
[yarn-age]: https://yarnpkg.com/configuration/yarnrc#npmMinimalAgeGate

---

Developed with ❤️ by [Pathbit](https://www.pathbit.com.br/)
