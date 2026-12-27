# Clients with manual setup

[Português (Brasil)](CLIENTS-MANUAL.pt-BR.md) · [Español](CLIENTS-MANUAL.es.md)

The AgentModelKit CLI configures OpenCode, VS Code and GitHub Copilot CLI. The [client guide](CLIENTS.md) covers those three. The clients on this page are set up by hand, with each one's own mechanisms. Integrating them with the CLI is on the [roadmap](ROADMAP.md). The examples use an OpenCode Console key in `OPENCODE_API_KEY` and the model `claude-sonnet-5-5`.

## Codex CLI

The example changes only the user TOML `~/.codex/config.toml` (`%USERPROFILE%\.codex\config.toml` on native Windows, or `config.toml` in `CODEX_HOME` if set). `OPENCODE_API_KEY` stays in the process environment. Merge the options below with the existing content of the file. `model` and `model_provider` go at the top, before the TOML tables, and set the defaults for local sessions. [Codex configuration](https://learn.chatgpt.com/docs/config-file/config-reference).

```toml
model = "claude-sonnet-5-5"
model_provider = "opencode"

[model_providers.opencode]
name = "OpenCode Console"
base_url = "https://opencode.ai/inference/openai/v1"
env_key = "OPENCODE_API_KEY"
wire_api = "responses"
```

- Codex appends `/responses` to the base URL. An alternative provider must implement the Responses API with streaming and tool calls.
- For Go, use `https://opencode.ai/inference/go/openai/v1` with a model and a key from a workspace with Go.
- Start a new session with `codex` and check the model in `/status`. `codex --model "MODEL_ID"` selects another ID from the same provider on the next run. [OpenCode Console in Codex](https://opencode.ai/docs/console/harnesses/codex) · [Codex session commands](https://learn.chatgpt.com/docs/cli/slash-commands).

To go back to your ChatGPT account:

- Run `codex login` and choose an available model in `/model`.
- For one run, without changing the TOML, use `codex -c 'model_provider="openai"' --model "OPENAI_MODEL_ID"` with a model your account can use.
- To switch for good, restore the previous `model_provider` and `model` values in the user file. Keep the gateway table for future sessions.
- An organization policy can fix the provider. With file-based login storage, the client manages `auth.json` in `CODEX_HOME`. Other modes use the operating system's storage or the session memory. [Codex authentication](https://learn.chatgpt.com/docs/auth#credential-storage) · [Run options](https://learn.chatgpt.com/docs/developer-commands?surface=cli).

## Claude Code

The example configures the gateway through the environment, for the session, without writing a file. To keep the options by hand, use the `env` block of `~/.claude/settings.json` (`%USERPROFILE%\.claude\settings.json` on Windows, or `settings.json` in `CLAUDE_CONFIG_DIR` if set).

Claude Code needs the base URL of the Anthropic Messages gateway and a Bearer token. When switching from a session signed in to a Claude account to Console, sign out with `/logout` before redirecting the calls. [OpenCode Console in Claude Code](https://opencode.ai/docs/console/harnesses/claude-code).

```sh
# Bash or Zsh
ANTHROPIC_BASE_URL="https://opencode.ai/inference/anthropic" \
  ANTHROPIC_AUTH_TOKEN="$OPENCODE_API_KEY" \
  claude --model claude-sonnet-5-5
```

```powershell
# PowerShell, in a dedicated terminal session
$env:ANTHROPIC_BASE_URL = "https://opencode.ai/inference/anthropic"
$env:ANTHROPIC_AUTH_TOKEN = $env:OPENCODE_API_KEY
claude --model claude-sonnet-5-5
```

- Claude Code appends `/v1/messages` to the base URL. For Go, use `https://opencode.ai/inference/go/anthropic` with the plan's key and model.
- For another Messages gateway, follow the header the provider requires. `ANTHROPIC_AUTH_TOKEN` sends `Authorization: Bearer` and `ANTHROPIC_API_KEY` sends `x-api-key`.
- Check the URL and authentication in `/status` and the model in `/model`. [Gateway configuration in Claude Code](https://code.claude.com/docs/en/llm-gateway-connect).

To go back to your subscription:

- Close the session that received the gateway and start `claude` in a terminal without the redirection variables. If the terminal already had values before the example, restore them.
- If you stored the gateway in the user file, revert only the options you added or restore the previous values.
- To use your Claude account, run `claude auth login` and choose the model in `/model`. Run `claude auth login --claudeai` if the client asks you to sign in and check the method in `/status`.
- The client manages the login in the macOS Keychain or in `.credentials.json` in the Claude configuration folder, depending on the platform. [Claude Code file scopes](https://code.claude.com/docs/en/settings) · [Authentication](https://code.claude.com/docs/en/authentication#credential-management).

## Other roadmap clients

### Google Antigravity

- In the App and the IDE, use your Google account and the model picker. To go back to your personal plan, sign out and sign in with the right Google account. The local sign-in is shared between surfaces.
- The documented route for a Gemini-compatible endpoint is in the CLI. Set `"modelProvider": "gemini"` in `~/.gemini/antigravity-cli/settings.json` and provide `GEMINI_API_KEY` and, for your own endpoint, `GOOGLE_GEMINI_BASE_URL` in the environment. To go back to the default CLI sign-in, restore or remove only `modelProvider` and restart.
- The Gemini Enterprise integration uses managed configuration in the App, the CLI and the compatible IDE extensions. The standalone Antigravity IDE is outside this integration. Third-party models listed in the IDE picker are part of Google's catalog.

[Antigravity authentication](https://antigravity.google/docs/install) · [CLI configuration](https://antigravity.google/docs/settings?tab=cli#configuration-file-location) · [Antigravity Enterprise](https://antigravity.google/docs/enterprise).

### Cursor Desktop

**Settings > Models** configures **Use OpenAI API Key** and **Override OpenAI Base URL** for the editor user. To go back to your subscription, turn off **Use OpenAI API Key** and choose a Cursor model. According to Cursor support, the key and URL stay saved, and calls with a custom URL come from Cursor's servers. Research still has to confirm how the profile is stored on each platform before choosing a file to automate. [Cursor support guidance](https://forum.cursor.com/t/openai-byok-custom-base-url-hangs-on-windows-3-22-12-endpoint-works-in-other-clients/173471/6).

### Claude Desktop

On the login screen, open **Help > Troubleshooting > Enable Developer Mode**, then **Developer > Configure Third-Party Inference**. After entering the provider configuration, use **Apply Changes** and **Save & Restart**. The app writes `<id>.json` and `_meta.json` in the local `configLibrary`:

- macOS `~/Library/Application Support/Claude-3p/configLibrary/`
- Windows `%LOCALAPPDATA%\Claude-3p\configLibrary\`
- Linux `~/.config/Claude-3p/configLibrary/`

To go back to standard Claude, choose to sign in with an Anthropic account on the login screen, if your organization's policy offers it. Keep the library and the local files. The keys may be bound to the operating system account. `claude_desktop_config.json` configures local MCP servers, while the 3P model routing uses the library above. [3P configuration files](https://claude.com/docs/third-party/claude-desktop/configuration-format#where-claude-desktop-reads-configuration-on-a-device) · [Switching to standard Claude](https://claude.com/docs/third-party/claude-desktop/installation#single-machine-setup).

### Codex in ChatGPT Desktop

In local execution, the app reads the same user `config.toml` as Codex CLI. **Settings > Model Providers** selects or adds a provider when policy allows it. If you use a variable for the key, it must be available to the app process. To go back to your subscription, select the OpenAI provider in settings, or restore `model_provider` and `model` in the TOML, restart the app and start a local session with your ChatGPT account. Keep the gateway table. Cloud environment configuration follows the workspace, and native Windows and WSL can read different user folders. [Gateway in the ChatGPT app](https://learn.chatgpt.com/docs/enterprise/connect-to-a-gateway) · [Windows and WSL](https://learn.chatgpt.com/docs/windows/windows-app) · [Codex environments](https://learn.chatgpt.com/docs/environments/modes).

### OpenCode Desktop

The local server loads `~/.config/opencode/opencode.json` or `~/.config/opencode/opencode.jsonc` as user configuration and can load the configuration of the open project. For a provider meant for all projects, configure the user file. To go back to your plan in Desktop, choose in the picker the model of the already connected subscription provider and keep the other provider's entries. If you changed the default `model`, restore the field in the layer where you edited it. [OpenCode files](https://opencode.ai/docs/config/#locations) · [Desktop model picker](https://opencode.ai/docs/build/plugins/gui/#choose-the-model) · [Subscription connections](https://opencode.ai/docs/providers).

### MiMo Code CLI

- The user files `config.json`, `mimocode.json` and `mimocode.jsonc` are read in this order from `$XDG_CONFIG_HOME/mimocode/` (by default `~/.config/mimocode/` on macOS and Linux). A custom `MIMOCODE_HOME` puts these files in its `config/` subfolder. For project configuration, check `mimocode.json(c)` at the root and in `.mimocode/`.
- Give the [`backup`](CLIENTS.md#backups-and-previews) command the exact path of each file you are going to edit.
- The client keeps native credentials in `$XDG_DATA_HOME/mimocode/auth.json` or in `$MIMOCODE_HOME/data/auth.json`. Go back to the MiMo Token Plan with `/connect`, select **Xiaomi MiMo**, enter the plan key and use `/models` to choose a model. `mimo --model "PROVIDER/MODEL"` changes the selection for one run without rewriting the file.
- For an OpenAI-compatible gateway, declare the provider under `provider` with `npm: "@ai-sdk/openai-compatible"`, `options.baseURL` and the IDs of `models`. Use an environment reference for the key, such as `options.apiKey: "{env:GATEWAY_API_KEY}"`. Start the CLI with `MIMOCODE_MIMO_ONLY=false` in that run's environment and select `PROVIDER/MODEL`. The local gateway test uses this configuration.

[MiMo Code files and credentials](https://mimo.xiaomi.com/mimocode/config-overrides) · [Provider configuration](https://mimo.xiaomi.com/mimocode/config-files#provider) · [Connect and select models](https://mimo.xiaomi.com/mimocode/models-provider).

### MiMo Code Desktop

Xiaomi confirms the Desktop app. Its profile folder and the native way back to the plan still need verification on this surface. If you identified a Desktop configuration file that you are going to edit, give its path to the [`backup`](CLIENTS.md#backups-and-previews) command. [MiMo Code Desktop](https://mimo.xiaomi.com/mimocode/start).

## Resume sessions and artifacts after switching providers

If the history disappears after a restart, open the same project with the original account and profile. The gateway routes inference. Availability of history, sections, artifacts and subscription features depends on the client and on where the work was saved. AgentModelKit's `restore` and `rollback` commands act only on model configuration files.

- **Codex in ChatGPT Desktop and CLI.** Open the saved local session in the original environment. In the CLI, use `codex resume <ID>`. If the providers do not match, select the saved provider and try again. To continue with another provider, Codex App Server can widen the provider search with `thread/list` and `modelProviders: []` and create another conversation from the history with `thread/fork`. Use `thread/section/move` to put the new conversation in an existing section. Review the history before sending it to a gateway. To keep eligible account features in a managed workspace, OpenAI documents ChatGPT sign-in with a gateway approved by the organization. The available features depend on the workspace configuration. [Sessions and sections in Codex](https://learn.chatgpt.com/docs/app-server) · [Codex commands](https://learn.chatgpt.com/docs/developer-commands?surface=cli) · [Gateway with ChatGPT sign-in](https://learn.chatgpt.com/docs/enterprise/connect-to-a-gateway#enable-chatgpt-sign-in-recommended).
- **Claude Desktop.** To reach your subscription work, sign in to the original account and workspace. To bring work into third-party mode, use **Settings > Import & export > Import…** if the administrator enabled the assistant and policy allows importing from the source account. The assistant imports eligible chats and projects. The final version of an artifact may arrive as a file, with a size limit. Individual export leaves out uploaded files. Keep the original attachments and use **Export** or **Download** for the artifact versions you want to keep. [Import assistant](https://claude.com/docs/third-party/claude-desktop/import) · [What the migration includes](https://support.claude.com/en/articles/18426225-move-from-claude-enterprise-to-claude-desktop-on-a-cloud-provider) · [Account export](https://support.claude.com/en/articles/9450526-export-your-claude-data) · [Artifact export](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them).
- **OpenCode Desktop and CLI.** Reopen the project on the same server to resume the session. To move a session between installations, run `opencode session list` and replace the example ID with yours. Export into a private folder, to a new file name, as in `opencode session export ses_4f2a1c > session.json`. For a redacted copy, add `--sanitize` before `>`. The option hides titles, messages, file data, paths and metadata. Review the result and import it at the destination with `opencode session import session.json --directory /path/to/project`. Move the project files separately. [OpenCode session commands](https://opencode.ai/docs/cli/commands/#session) · [Export API reference](https://opencode.ai/docs/api).

Between clients, save the output files and a short summary with the branch, the last commit, the decisions and the next step in the project's approved workspace. Open the same folder when you resume. Keep full conversation exports private and share with the new provider only the context it needs.

[Documentation index](README.md)
