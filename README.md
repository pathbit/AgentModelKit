# AgentModelKit

[Português (Brasil)](README.pt-BR.md) · [Español](README.es.md) · [npm][npm] · [Releases][releases]

A CLI that configures AI providers and models in **OpenCode**, **VS Code** and
**GitHub Copilot CLI**, with a preview and backups, on Windows, macOS and Linux. It writes
configuration files and does not install editors, extensions, providers or models.
CLI help and messages are in English.

## Prerequisites

- [Node.js 18 or later](https://nodejs.org/en/download), preferably LTS. It includes `npx`.
- The client you want to configure and the key for your provider. FreeLLMAPI needs a running server.

## Quick start

In your project folder, preview what would be written. With `--dry-run` nothing changes.

```console
npx --yes @pathbit/agentmodelkit@latest init --providers opencode --tiers payg --targets opencode --yes --dry-run
```

The preview prints `[opencode] dry run · … selected model(s)` and the path
`.opencode/opencode.json`. To apply, run it again without `--dry-run`. The CLI reports
`updated` or `no changes`. Set `OPENCODE_API_KEY` in the environment that launches OpenCode
or use a [key file reference](docs/CLIENTS.md#opencode-in-a-project).
If the OpenCode service already runs without the variable, run `opencode service restart` from a terminal that has it.

To choose in the terminal, open the menu. It asks for the clients, the plan or connection
and, when needed, the key.

```console
npx --yes @pathbit/agentmodelkit@latest opencode
```

**↑↓** moves, **Space** selects, **A** selects or clears all and **Enter** confirms.

Without Node.js on the machine, use the [installer](docs/INSTALL.md#github-installer).

## Common tasks

Add the arguments below to `npx --yes @pathbit/agentmodelkit@latest`.

| To… | Arguments |
| --- | --- |
| Configure several clients | `opencode vscode copilot` (the provider, then the clients) or `--targets all` |
| Use a FreeLLMAPI server | `freellmapi vscode --connection local --url http://127.0.0.1:3001/v1` |
| Add a model or provider | `add --providers <id> --models <ids>` or `add --provider-file ./my-provider.json` |
| Load the recommended models | `add --providers opencode --tiers all --powerful` |
| Remove models the provider no longer lists | `prune --providers <id>` lists them, `--apply` removes them |
| Refresh the catalog | `catalog update` |
| Review detected files and clients | `doctor` |
| Return to the previous configuration | `restore` shows what changes and `restore --apply` applies it. [Restore](docs/CLIENTS.md#backups-and-previews) |

`--help` lists every command and option. Add `--dry-run` to preview.
Outside the menu, without `--targets`, the target is OpenCode in the current folder, and `--project-dir <path>` selects another.
In scripts, `--yes` after the package name disables the CLI prompts.
`--yes` before the name answers npm's confirmation.

Every write keeps the previous file in a `-pbai4devs.bak` copy in the same directory
and prints its path. Invalid configuration JSON stops the operation before anything
is written.

## Documentation

- [Installation and other ways to run](docs/INSTALL.md)
- [Clients: files, credentials and restore](docs/CLIENTS.md)
- [Providers, models and catalogs](docs/PROVIDERS.md)
- [Examples](examples/README.md)
- [Contributing](CONTRIBUTING.md) and [changelog](CHANGELOG.md) · [Issues](https://github.com/pathbit/AgentModelKit/issues)

## License

[MIT](LICENSE). Developed by [PathBit](https://www.pathbit.com.br/).

[npm]: https://www.npmjs.com/package/@pathbit/agentmodelkit
[releases]: https://github.com/pathbit/AgentModelKit/releases
