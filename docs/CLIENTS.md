# Clients

[Português (Brasil)](CLIENTS.pt-BR.md) · [Español](CLIENTS.es.md)

## Choose a client

| Client | Setup | Where to verify the model |
| --- | --- | --- |
| [VS Code Desktop](#vs-code) | AgentModelKit with `--targets vscode` | Chat model picker in the editor |
| [GitHub Copilot CLI](#github-copilot-cli) | AgentModelKit with `--targets copilot-cli` | `/model` |
| [OpenCode](#opencode-in-a-project) | AgentModelKit with `--targets opencode` | `/models` |

Codex CLI, Claude Code and the other clients the CLI does not configure yet have a separate guide: [manual setup](CLIENTS-MANUAL.md).

With the client installed, use an OpenCode Console API key to follow the
pay-as-you-go example below. Set `OPENCODE_API_KEY` in the terminal that will
run the commands. For the three AgentModelKit targets, run from your project
directory and keep the clients you want to configure in `--targets`.

```sh
npx --yes @pathbit/agentmodelkit@latest add --providers opencode --tiers payg --models claude-sonnet-5-5 --targets vscode,copilot-cli,opencode --no-save-key --dry-run
```

Check the paths in the preview and rerun without `--dry-run` to write the
files. After selecting a model in your client, send a short message to verify
that the provider responds. The request may consume credits.
[OpenCode Console access and protocols](https://opencode.ai/docs/console/harnesses/).

## Installation files

AgentModelKit writes the selected targets.

| Client | Model configuration files and scope |
| --- | --- |
| VS Code Desktop | The user profile's `chatLanguageModels.json` and `chatLanguageModels.json.agentmodelkit.json`. A run that changes these files records the operation in `chatLanguageModels.json.agentmodelkit.rollback.json`. The editor manages its own secret storage. |
| GitHub Copilot CLI | `providers.json` in `COPILOT_HOME` (defaults to `~/.copilot`), or the file set by `COPILOT_PROVIDERS_CONFIG`. `settings.json` in `COPILOT_HOME` changes when using `--default-model` or when a removal clears a matching default. |
| OpenCode CLI | `.opencode/opencode.json` and `.opencode/agentmodelkit-models.json` relative to the project directory or `--project-dir`. |

When AgentModelKit saves a separate key, it uses `COPILOT_HOME` for
`opencode.key`, `freellmapi.key`, `freellmapi-remote-<sha256>.key`, or
`<PROVIDER_ID>.key` for a custom provider. The digest for a remote
provider corresponds to the configured URL. OpenCode stores a FreeLLMAPI
agent URL in `freellmapi-url-<sha256>.key` in the same directory and
references it from the project JSON. That URL is itself a credential,
and AgentModelKit writes the copy even with `--no-save-key`. With
`--key-file`, the CLI reads the specified file and can save a copy
depending on `--no-save-key`.

The CLI takes the key from `-k, --key <value>` or `--key-file`. Without them it uses the provider variable (`OPENCODE_API_KEY` or `FREELLMAPI_API_KEY`), the key saved by an earlier run or the masked terminal prompt, in that order. On POSIX systems, the VS Code and Copilot CLI profile files, saved keys and backups use restrictive permissions. The two OpenCode files in the project hold only a reference to the key and stay readable like the rest of the project. `doctor` reports versions, paths and key-file presence without printing the values. `list` shows the integrations and `key <provider>` prints the saved key.

## OpenCode in a project

Use `--targets opencode` or check **OpenCode (current project)** with **Space** in the wizard. Run from the project directory or pass `--project-dir`. AgentModelKit writes `.opencode/opencode.json` for **OpenCode 2** and records the managed models in `.opencode/agentmodelkit-models.json`. The direct `opencode.json(c)` remains available for your settings. The kit reads strict JSON, so comments or trailing commas in `.opencode/opencode.json` stop the write. Commented settings can go in `.opencode/opencode.jsonc`, which OpenCode merges with it.

Set the provider variable in the environment that launches OpenCode. Use `OPENCODE_API_KEY` for Console or `FREELLMAPI_API_KEY` for FreeLLMAPI. OpenCode 2 can leave a background service running, for instance after you open the TUI, and it keeps the environment it started with. If it already runs without the variable, run `opencode service restart` from a terminal that has it, or use `opencode run --standalone`. With the key in the environment, `--no-save-key` skips creating a `.key` copy. If the CLI saves or reuses a key file, the configuration may point to that private file. To specify an existing key file, pass `--key-file <file> --no-save-key`. Open the project in the client and choose the models of the `AgentModelKit: …` providers in `/models`. [OpenCode project configuration](https://opencode.ai/docs/config/#locations).

Reapplying `init` or `add` against the same endpoint preserves the existing key reference when the run uses the default OpenCode reference. Pass `--key-file` again to change the file.

With a [FreeLLMAPI agent URL](PROVIDERS.md#freellmapi), OpenCode reads the URL from a private file outside the project. VS Code and Copilot CLI use the URL in their profile files without a separate key.

To return to your subscription, use the provider's native connection
through `/connect` and select its model with `/models`. For OpenCode Go,
choose **OpenCode** and sign in with your subscription account. The model
picker lets you use the subscription for the session while keeping the
project's providers. If you also changed the default `model`, restore that
field in the configuration layer you edited.
[Native OpenCode connections](https://opencode.ai/docs/providers) · [Model selection](https://opencode.ai/docs/models).

## GitHub Copilot CLI

The BYOK registry uses `providers.json` in `COPILOT_HOME` or the path set in `COPILOT_PROVIDERS_CONFIG`. The default is `~/.copilot/providers.json`. Start a new `copilot` session after setup and select the model under its provider in `/model`. You can also start with `copilot --model "PROVIDER/MODEL"` using the name and ID from the registry. [Setting up models in Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-llm-models).

The named-provider format reads `apiKey` from JSON. Keys saved by the earlier development version in `<COPILOT_HOME>/<provider>.key` remain available for migration. When you update a provider, AgentModelKit writes its static `apiKey`. `--no-save-key` controls the copy in `.key`. Treat the configuration and its backups as credentials. [Official BYOK registry reference](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-config-dir-reference#providersjson).

Use `--default-model` to set a default in Copilot's `settings.json`. The CLI validates that the model is among the options selected in the operation. If a removal affects a qualified default model, AgentModelKit clears the selection so Copilot can use its defaults.

To return to your GitHub subscription, use `/model` and select a GitHub
model. Use `/model --global` to change the default. You can keep
`providers.json` and its BYOK models. If the session is signed out, run
`/login` in Copilot CLI and confirm the account that has your subscription.
[Copilot CLI authentication](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli).

## VS Code

`chatLanguageModels.json` belongs to a VS Code profile. Set `VSCODE_USER_DIR` for a specific profile, VS Code Insiders, or a separate data directory. Default paths for stable VS Code are listed below.

| System | Directory |
| --- | --- |
| Windows | `%APPDATA%\Code\User` or `%USERPROFILE%\AppData\Roaming\Code\User` when `APPDATA` is unset |
| macOS | `~/Library/Application Support/Code/User` |
| Linux | `$XDG_CONFIG_HOME/Code/User` or `~/.config/Code/User` |

In VS Code Desktop, run **Chat: Manage Language Models** from the Command Palette and find the group created with **Custom Endpoint**. Use **Update API Key** in that group if you want to store the key in the editor's secret storage. Open chat and select the model. If the group is missing, run **Developer: Reload Window** and check that you opened the configured profile. AgentModelKit preserves the existing reference when adding models. VS Code 1.148 does not use a literal `apiKey` in the file to authenticate the endpoint. [Official Custom Endpoint reference](https://code.visualstudio.com/docs/agent-customization/model-providers#_add-a-custom-endpoint-model).

The adjacent `chatLanguageModels.json.agentmodelkit.json` records the models and endpoints generated by AgentModelKit. Keep it alongside the configuration. When manually restoring a VS Code backup, restore the corresponding ownership record if available.

The `add` command in the example uses the editor's secret storage for the
VS Code key. Use **Update API Key** in the group. The wizard can write the
key as a header in the private profile. To migrate a profile that already
has those headers, use **Update API Key** and replace the literal value in
`requestHeaders` with
`Bearer ${apiKey}` for `Authorization` or `${apiKey}` for `x-api-key`,
depending on the API. Earlier backups may still contain the original key. Keep the profile and its backups private.
[VS Code authentication headers](https://code.visualstudio.com/docs/agent-customization/model-providers#_custom-authentication-headers).

When reapplying setup for the same endpoint, AgentModelKit preserves custom request headers. If you change the endpoint, configure those headers for the new address.

For a named profile in stable VS Code, the directory is
`<User directory>/profiles/<profile ID>/`. Open the intended profile and
run **Preferences: Open User Settings (JSON)** to locate its
`settings.json`. Pass `--vscode-path "/path/to/chatLanguageModels.json"`
with the full file path or set `VSCODE_USER_DIR` to the directory. Verify
the destination with `doctor` or `--dry-run` before installing. The
configuration belongs to the profile, outside the project's `.vscode` directory.
[Profile settings locations](https://code.visualstudio.com/docs/configure/settings).

To return to your GitHub subscription, keep the **Custom Endpoint** group
and choose a model from your GitHub account in the chat picker. If you use
separate profiles for BYOK and your subscription, use **Profiles: Switch
Profile** and select your usual profile. With the VS Code command available
in your terminal, `code . --profile "PROFILE_NAME"` opens the current
directory with the existing profile you specify. If GitHub models are
missing, check your account in the **Accounts** menu.
[VS Code profiles](https://code.visualstudio.com/docs/configure/profiles#_switch-profiles) · [VS Code models](https://code.visualstudio.com/docs/agent-customization/language-models).

## Backups and previews

Close the affected clients. In the project directory, run `npx --yes @pathbit/agentmodelkit@latest restore` to see what would change, and add `--apply` to write it. The command searches the project and known user profiles. When the kit configured several clients in one run, an unfiltered restore groups the files from that run that it finds, including their associated records. A restore can remove files created by the first setup.

```sh
npx --yes @pathbit/agentmodelkit@latest restore
npx --yes @pathbit/agentmodelkit@latest restore --apply
npx --yes @pathbit/agentmodelkit@latest restore vscode --apply
npx --yes @pathbit/agentmodelkit@latest restore "/path/to/chatLanguageModels.json-pbai4devs.bak" --apply
```

In VS Code, close the windows using the profile before `restore vscode --apply`. The kit looks for the latest configuration in the default and named profiles it finds on the machine. If you set a custom directory, keep the same `VSCODE_USER_DIR` to direct the search. The restore checks the written files and their recorded copies, and VS Code keeps managing the key in its secret storage. `rollback vscode` previews the kit's last write to the profile and, with `--apply`, undoes it.

Each file that `restore` replaces is kept in a new copy, and naming that copy undoes the restore for that client. Without a path, the command only chooses copies that the kit recorded or named. With or without a client name, it takes back the last recorded setup even when a copy made by `backup` is newer. Pass a local path or a `file://` URL to choose a specific copy, such as that one. A client with a history accepts the copies recorded in it, which restore that revision's configuration, and those made by `backup`, which bring back the copied file. When the kit wrote or replaced that content, the other files also return to how they were then. The command refuses to write over a recorded file that was edited outside the kit. Without a history, a `.bak` from `0.0.3` works too. For a recorded configuration, running the command again without a path keeps the restored state. With the GitHub installer, see [installation](INSTALL.md#github-installer).

Before AgentModelKit replaces a file, it saves a copy next to it with the `-pbai4devs.bak` suffix. It records the changes in `<file>.agentmodelkit.restore.local.json` without the folder path, so the folder can be moved or copied. In a Git repository, copies and records are added to the `.gitignore` of their own folder. For a standalone file, `npx --yes @pathbit/agentmodelkit@latest backup "/path/to/file" --apply` saves the original and records its name in `<copy>.agentmodelkit.restore.local.json`. Related files require their own copies.

[Documentation index](README.md)
