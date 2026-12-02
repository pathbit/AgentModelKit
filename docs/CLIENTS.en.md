# Clients

[Português (Brasil)](CLIENTS.md) · [Español](CLIENTS.es.md)

## Choose a client

| Client | Setup | Where to verify the model |
| --- | --- | --- |
| [VS Code Desktop](#vs-code) | AgentModelKit with `--targets vscode` | Chat model picker in the editor |
| [GitHub Copilot CLI](#github-copilot-cli) | AgentModelKit with `--targets copilot-cli` | `/model` |
| [Codex CLI](#codex-cli) | Native settings in `~/.codex/config.toml` | `/status` |
| [Claude Code](#claude-code) | Native session environment variables | `/status` and `/model` |
| [OpenCode](#opencode-in-a-project) | AgentModelKit with `--targets opencode` | `/models` |

With the client installed, use an OpenCode Console API key to follow the
pay-as-you-go example below. Set `OPENCODE_API_KEY` in the terminal that will
run the commands. For the three AgentModelKit targets, run from your project
directory and keep the clients you want to configure in `--targets`.

```sh
npx --yes @pathbit/agentmodelkit add --providers opencode --tiers payg --models claude-sonnet-5-5 --targets vscode,copilot-cli,opencode --no-save-key --dry-run
```

Check the paths in the preview and rerun without `--dry-run` to write the
files. After selecting a model in your client, send a short message to verify
that the provider responds. The request may consume credits.
[OpenCode Console access and protocols](https://opencode.ai/docs/console/harnesses/).

## Installation files

AgentModelKit writes the selected targets. The native Codex and Claude
Code flows are manual and use each client's own configuration.

| Client | Model configuration files and scope |
| --- | --- |
| VS Code Desktop | The user profile's `chatLanguageModels.json` and `chatLanguageModels.json.agentmodelkit.json`. A run that changes these files records the operation in `chatLanguageModels.json.agentmodelkit.rollback.json`. The editor manages its own secret storage. |
| GitHub Copilot CLI | `providers.json` in `COPILOT_HOME` (defaults to `~/.copilot`), or the file set by `COPILOT_PROVIDERS_CONFIG`. `settings.json` in `COPILOT_HOME` changes when using `--default-model` or when a removal clears a matching default. |
| OpenCode CLI | `.opencode/opencode.json` and `.opencode/agentmodelkit-models.json` relative to the project directory or `--project-dir`. |
| Codex CLI | The manual example edits only the user TOML `~/.codex/config.toml` (`%USERPROFILE%\.codex\config.toml` on native Windows, or `config.toml` in `CODEX_HOME` if set). `OPENCODE_API_KEY` stays in the process environment. |
| Claude Code CLI | The environment example configures a gateway for the session without writing its settings to disk. To persist the options manually, use the `env` block in `~/.claude/settings.json` (`%USERPROFILE%\.claude\settings.json` on Windows, or `settings.json` in `CLAUDE_CONFIG_DIR` if set). |

When AgentModelKit saves a separate key, it uses `COPILOT_HOME` for
`opencode.key`, `freellmapi.key`, `freellmapi-remote-<sha256>.key`, or
`<PROVIDER_ID>.key` for a custom provider. The digest for a remote
provider corresponds to the configured URL. OpenCode stores a FreeLLMAPI
agent URL in `freellmapi-url-<sha256>.key` in the same directory and
references it from the project JSON. That URL is itself a credential,
and AgentModelKit writes the copy even with `--no-save-key`. With
`--key-file`, the CLI reads the specified file and can save a copy
depending on `--no-save-key`.

## OpenCode in a project

Use `--targets opencode` or check **OpenCode (current project)** with **Space** in the wizard. Run from the project directory or pass `--project-dir`. AgentModelKit writes `.opencode/opencode.json` for **OpenCode 2** and records the managed models in `.opencode/agentmodelkit-models.json`. The direct `opencode.json(c)` remains available for your settings.

Set the provider variable in the environment that launches OpenCode. Use `OPENCODE_API_KEY` for Console or `FREELLMAPI_API_KEY` for FreeLLMAPI. With the key in the environment, `--no-save-key` skips creating a `.key` copy. If the CLI saves or reuses a key file, the configuration may point to that private file. To specify an existing key file, pass `--key-file <file> --no-save-key`. Open the project in the client and choose models in `/models`. [OpenCode project configuration](https://opencode.ai/docs/config/#locations).

On the `main` branch, reapplying `init` or `add` against the same endpoint preserves the existing key reference when the run uses the default OpenCode reference. Pass `--key-file` again to change the file.

With a [FreeLLMAPI agent URL](PROVIDERS.en.md#freellmapi), OpenCode reads the URL from a private file outside the project. VS Code and Copilot CLI use the URL in their profile files without a separate key.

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
depending on the API. Earlier backups may still contain the original key.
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

### Restore a VS Code profile's files

Close VS Code windows using the profile and run `agentmodelkit restore vscode`.
The kit looks for the latest VS Code configuration in the default and
named profiles it finds on the machine. If you set a custom directory,
keep the same `VSCODE_USER_DIR` to direct the search.

The restore checks the written files and their recorded copies.
VS Code manages the key in its secret storage. To use your subscription
again, choose a model from your account in the picker.
[More restore options](#backups-and-previews).

## Codex CLI

To use your ChatGPT account, run `codex login` and choose an available model
in `/model`. If you are switching back from a custom provider, restore
the OpenAI provider and model in the user configuration. To connect
Codex to OpenCode Console, keep `OPENCODE_API_KEY` in
the environment and merge these settings into `~/.codex/config.toml`. Put
`model` and `model_provider` before the TOML tables to set the defaults
for local sessions. Define the provider in the user configuration file.
[Codex configuration](https://learn.chatgpt.com/docs/config-file/config-reference).

```toml
model = "claude-sonnet-5-5"
model_provider = "opencode"

[model_providers.opencode]
name = "OpenCode Console"
base_url = "https://opencode.ai/inference/openai/v1"
env_key = "OPENCODE_API_KEY"
wire_api = "responses"
```

Codex appends `/responses` to the base URL. An alternative provider needs
to implement the Responses API with streaming and tool calls. For Go, use
`https://opencode.ai/inference/go/openai/v1` with a model and API key from
a Go workspace. Start a new `codex` session and verify the model with
`/status`. Use `codex --model "MODEL_ID"` to select another ID from the
same provider for the next run. [OpenCode Console in Codex](https://opencode.ai/docs/console/harnesses/codex) · [Codex session commands](https://learn.chatgpt.com/docs/cli/slash-commands).

To use the OpenAI provider for one run without editing the TOML, use
`codex -c 'model_provider="openai"' --model "OPENAI_MODEL_ID"` and substitute
a model ID available to your account. Use `codex login` if you need to
authenticate. For a lasting switch, restore the previous `model_provider`
and `model` in the user file. Keep the gateway's table for future sessions.
Your organization may enforce a provider. With file-based login storage,
Codex manages `auth.json` in `CODEX_HOME`. Other modes use the operating
system credential store or session memory.
[Codex authentication](https://learn.chatgpt.com/docs/auth#credential-storage) · [Run options](https://learn.chatgpt.com/docs/developer-commands?surface=cli).

## Claude Code

To use your Claude account, run `claude auth login` and choose the model
via `/model`. To use OpenCode Console, Claude Code needs the Anthropic
Messages gateway base URL and a bearer token. When switching from a Claude
account to Console, follow the provider's instructions to sign out with
`/logout` before redirecting requests.
[OpenCode Console in Claude Code](https://opencode.ai/docs/console/harnesses/claude-code).

In Bash or Zsh, use the existing key to start a Console session.

```sh
ANTHROPIC_BASE_URL="https://opencode.ai/inference/anthropic" \
  ANTHROPIC_AUTH_TOKEN="$OPENCODE_API_KEY" \
  claude --model claude-sonnet-5-5
```

In PowerShell, set the variables in a dedicated terminal session.

```powershell
$env:ANTHROPIC_BASE_URL = "https://opencode.ai/inference/anthropic"
$env:ANTHROPIC_AUTH_TOKEN = $env:OPENCODE_API_KEY
claude --model claude-sonnet-5-5
```

Claude Code appends `/v1/messages` to the base URL. For Go, use
`https://opencode.ai/inference/go/anthropic` with the plan's API key and
model. For another Messages gateway, use the header required by the
provider. `ANTHROPIC_AUTH_TOKEN` sends `Authorization: Bearer` and
`ANTHROPIC_API_KEY` sends `x-api-key`. Confirm the URL and authentication
with `/status` and the model with `/model`.
[Claude Code gateway configuration](https://code.claude.com/docs/en/llm-gateway-connect).

To return to your subscription, close the gateway session and start
`claude` in a terminal without the gateway environment variables. If the
terminal had values before the example, restore those values. If you
stored the gateway in the user file, revert the settings you added or
restore their previous values. Run `claude auth login --claudeai` if the
client prompts you to sign in and check the login method in `/status`.
The client manages the login in macOS Keychain or in `.credentials.json`
in the Claude configuration directory, depending on the platform.
[Claude Code file scopes](https://code.claude.com/docs/en/settings) · [Authentication](https://code.claude.com/docs/en/authentication#credential-management).

## Other roadmap clients

The following paths use native client configuration. Integration with
AgentModelKit is on the [roadmap](ROADMAP.en.md).

### Google Antigravity

In the App and IDE, use your Google Account and the model picker. To return
to your personal plan, sign out and sign back in with the correct
Google Account. Local login is shared across surfaces. The documented
route for a Gemini-compatible endpoint is in the CLI. Set
`"modelProvider": "gemini"` in `~/.gemini/antigravity-cli/settings.json` and
supply `GEMINI_API_KEY` and, for a custom endpoint, `GOOGLE_GEMINI_BASE_URL`
in the environment.
To return to the default CLI login, restore or remove only
`modelProvider` and restart. The Gemini Enterprise integration uses managed
settings in the App, CLI, and supported IDE extensions. The
standalone Antigravity IDE falls outside that integration. Third-party
models in the IDE picker are part of Google's catalog.
[Antigravity authentication](https://antigravity.google/docs/install) · [CLI settings](https://antigravity.google/docs/settings?tab=cli#configuration-file-location) · [Antigravity Enterprise](https://antigravity.google/docs/enterprise).

### Cursor Desktop

Use **Settings > Models** to set **Use OpenAI API Key** and **Override
OpenAI Base URL** for the editor user. To return to your subscription,
turn off **Use OpenAI API Key** and choose a Cursor model. Cursor support
states that the key and URL are retained and requests using the custom
URL originate from Cursor's servers. Profile storage on each platform
still needs verification before choosing a file for automation.
[Cursor support guidance](https://forum.cursor.com/t/openai-byok-custom-base-url-hangs-on-windows-3-22-12-endpoint-works-in-other-clients/173471/6).

### Claude Desktop

Open **Help > Troubleshooting > Enable Developer Mode** from the login
screen, then **Developer > Configure Third-Party Inference**. After entering
the provider settings, use **Apply Changes** and **Save & Restart**. The app writes `<id>.json` and `_meta.json` to the local `configLibrary`
in the following directories.

- macOS `~/Library/Application Support/Claude-3p/configLibrary/`
- Windows `%LOCALAPPDATA%\Claude-3p\configLibrary\`
- Linux `~/.config/Claude-3p/configLibrary/`

To return to standard Claude, choose Anthropic sign-in on the login screen,
if your organization offers that option. Keep the configuration library
and local files. Keys may be bound to the operating system user.
`claude_desktop_config.json` configures local MCP servers. Third-party
model routing uses the library above.
[Third-party configuration files](https://claude.com/docs/third-party/claude-desktop/configuration-format#where-claude-desktop-reads-configuration-on-a-device) · [Switching to standard Claude](https://claude.com/docs/third-party/claude-desktop/installation#single-machine-setup).

### Codex in ChatGPT Desktop

In local execution, the app reads the same user `config.toml` as Codex CLI.
Use **Settings > Model Providers** to choose or add a provider where policy
allows. If you use a variable for the key, it must be available to the app
process. To return to your subscription, select OpenAI in settings or
restore `model_provider` and `model` in the TOML, restart the app, and start
a local session with your ChatGPT account. Keep the gateway's table. Cloud
settings follow the workspace. Native Windows and WSL can use different
user directories.
[Gateways in the ChatGPT app](https://learn.chatgpt.com/docs/enterprise/connect-to-a-gateway) · [Windows and WSL](https://learn.chatgpt.com/docs/windows/windows-app) · [Codex environments](https://learn.chatgpt.com/docs/environments/modes).

### OpenCode Desktop

The local server loads `~/.config/opencode/opencode.json` or
`~/.config/opencode/opencode.jsonc` as user configuration and can also load
the open project's configuration. Use the user file for a provider you
want available across projects. To return to your plan, use the desktop
picker to choose a model from the connected subscription provider and keep
the other provider's entries. If you changed the default `model`, restore
the field in the layer you edited.
[OpenCode files](https://opencode.ai/docs/config/#locations) · [Desktop model picker](https://opencode.ai/docs/build/plugins/gui/#choose-the-model) · [Subscription connections](https://opencode.ai/docs/providers).

### MiMo Code CLI

The CLI reads the user files `config.json`, `mimocode.json`, and
`mimocode.jsonc` in that order from `$XDG_CONFIG_HOME/mimocode/`
(defaults to `~/.config/mimocode/` on macOS and Linux). With a custom
`MIMOCODE_HOME`, it uses the `config/` subdirectory. For a project,
check for `mimocode.json(c)` at its root and in `.mimocode/`.
Pass the exact path of each file you plan to edit to
[`backup`](#backups-and-previews). The client stores
native credentials in `$XDG_DATA_HOME/mimocode/auth.json` or
`$MIMOCODE_HOME/data/auth.json`. Return to the MiMo Token Plan with
`/connect`, choose **Xiaomi MiMo**, enter your plan’s key, and use
`/models` to select a model. `mimo --model "PROVIDER/MODEL"` changes the selection for
a single run without rewriting the file.

For an OpenAI-compatible gateway, declare an entry under `provider`
with `npm: "@ai-sdk/openai-compatible"`, `options.baseURL`, and the
IDs under `models`. Use an environment reference for the key, such
as `options.apiKey: "{env:GATEWAY_API_KEY}"`. Start the CLI with
`MIMOCODE_MIMO_ONLY=false` in that process and select `PROVIDER/MODEL`.
The local gateway test uses this configuration.
[MiMo Code files and credentials](https://mimo.xiaomi.com/mimocode/config-overrides) · [Provider configuration](https://mimo.xiaomi.com/mimocode/config-files#provider) · [Connections and model selection](https://mimo.xiaomi.com/mimocode/models-provider).

### MiMo Code Desktop

Xiaomi confirms the desktop app. Its profile directory and native steps
to return to a subscription still need verification.
If you have identified a desktop configuration file to edit, pass its
exact path to [`backup`](#backups-and-previews).
[MiMo Code Desktop](https://mimo.xiaomi.com/mimocode/start).

## Resume sessions and recover artifacts after switching providers

If your history disappears after a restart, open the same project
with the original account and profile. The gateway routes
inference. Access to history, sections, artifacts, and subscription
features depends on the client and where it saved the work. The
rollback described in this guide applies only to the VS Code model
configuration.

- **Codex in ChatGPT Desktop and CLI.** Open the saved local session
  in its original environment. In the CLI, use `codex resume <ID>`.
  If you see a provider mismatch, select the saved provider and try
  again. To continue with a different provider, use Codex App Server
  to widen the provider filter with `thread/list` and
  `modelProviders: []` and start a new chat from the history with
  `thread/fork`. Use `thread/section/move` to assign the new chat to
  an existing section. Review the history before sending it to a
  gateway. To keep eligible account features in a managed workspace,
  OpenAI documents using ChatGPT sign-in with an organization-approved
  gateway. Available features depend on the workspace configuration.
  [Codex sessions and sections](https://learn.chatgpt.com/docs/app-server) · [Codex commands](https://learn.chatgpt.com/docs/developer-commands?surface=cli) · [Gateway with ChatGPT sign-in](https://learn.chatgpt.com/docs/enterprise/connect-to-a-gateway#enable-chatgpt-sign-in-recommended).
- **Claude Desktop.** To access work from your subscription, sign in
  to the original account and workspace. To bring work into
  third-party mode, use **Settings > Import & export > Import…** if
  your administrator has enabled the wizard and policy allows your
  source account. The wizard imports eligible chats and projects.
  The final version of an artifact may come across as an output file,
  subject to a size limit. Individual exports omit uploaded files.
  Keep original uploads separately and use
  **Export** or **Download** for artifact versions you want to keep.
  [Import wizard](https://claude.com/docs/third-party/claude-desktop/import) · [Migration coverage](https://support.claude.com/en/articles/18426225-move-from-claude-enterprise-to-claude-desktop-on-a-cloud-provider) · [Account export](https://support.claude.com/en/articles/9450526-export-your-claude-data) · [Artifact export](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them).
- **OpenCode Desktop and CLI.** Reopen the project on the same server
  to resume the session. To transfer a session between installations,
  run `opencode session list` and replace the example ID with your
  session ID. Export in a private directory and use a new filename,
  as in `opencode session export ses_4f2a1c > session.json`. For a
  redacted copy, add `--sanitize` before `>`. The option redacts
  titles, message text, file data, paths, and metadata. Review the result, then
  import at the destination with
  `opencode session import session.json --directory /path/to/project`.
  Transfer project files separately.
  [OpenCode session commands](https://opencode.ai/docs/cli/commands/#session) · [Export API reference](https://opencode.ai/docs/api).

When switching clients, save output files and a brief handoff with
the branch, last commit, decisions, and next step in the approved
project workspace. Open the same folder when you continue. Keep
full conversation exports private and share only the context the
new provider needs.

## Backups and previews

Close the affected clients. In the project directory, run
`agentmodelkit restore`. The command searches the project and known user
profiles. When the kit configured several clients in one run, an
unfiltered restore groups the files from that run that it finds, including
their associated records. A restore can remove files created by the first
setup.

```sh
agentmodelkit restore
agentmodelkit restore --dry-run
agentmodelkit restore vscode
agentmodelkit restore "/path/to/chatLanguageModels.json-pbai4devs.bak"
```

Run `restore` to apply directly. Pass a local path or a `file://` URL to
choose a specific copy. For a recorded copy, the command restores that
revision's configuration and checks for later edits before writing.
For a recorded configuration, running the command again without a path
keeps the restored state. With the GitHub installers, use `bash install.sh restore`
or `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 restore`.

Changes written by AgentModelKit automatically create adjacent copies
with the `-pbai4devs.bak` suffix. Configuration changes are recorded in
`<file>.agentmodelkit.restore.local.json`. Restoring preserves those copies.
For a standalone file, the optional command
`agentmodelkit backup "/path/to/file" --apply` saves the original and records
its name in `<copy>.agentmodelkit.restore.local.json`. Restoring a standalone
copy replaces the current contents
with the copy. Use `--dry-run` to check the selected file. Related files
require their own copies. Keep backups and local receipts out of Git.

[Documentation index](README.en.md)
