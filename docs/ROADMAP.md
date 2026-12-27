---
description: AgentModelKit roadmap.
status: planejado
---

# Roadmap

[Português (Brasil)](ROADMAP.pt-BR.md) · [Español](ROADMAP.es.md)

The [changelog](../CHANGELOG.md) lists what has been published and links each release record.

## Future work

- Monthly review of the curation with PathBit's AI engine, including criteria and approval of changes. Meanwhile, the versioned curation is reviewed by hand with the monthly patch from the sources.
- More client integrations and discovery of new providers from official catalogs.

## Next client integrations

These tasks come after the AgentDevKit MCP and the delivery of the
[model configuration guide](CLIENTS.md).

1. [ ] **VS Code Desktop and Google Antigravity.** Put model configuration
   first in both clients. In VS Code, validate the Custom Endpoint, keys in
   the editor's secret storage and model selection in chat. In Antigravity,
   validate sign-in and the model picker of the App and IDE, and confirm
   which plans and surfaces accept custom endpoints before defining the
   automation. Google documents Gemini-compatible endpoints in the CLI and
   gateway routing in the enterprise offering.
   [VS Code Custom Endpoint](https://code.visualstudio.com/docs/agent-customization/model-providers#_add-a-custom-endpoint-model) · [Models in Antigravity](https://antigravity.google/docs/models) · [Authentication and endpoints in Antigravity](https://antigravity.google/docs/install) · [Antigravity changelog](https://antigravity.google/docs/changelog).
2. [ ] **Cursor Desktop.** In an isolated profile, validate BYOK in
   **Settings > Models**, the **Override OpenAI Base URL** field, model
   selection and the way back to the previous configuration. According to
   Cursor support, a custom URL is called from Cursor's servers, so an
   endpoint reachable only on `localhost` cannot serve that flow. The check
   must confirm the scope of the URL in the profile and the use of an
   authenticated HTTPS endpoint that the service can reach before the
   integration is implemented in AgentModelKit.
   [Cursor support diagnosis](https://forum.cursor.com/t/openai-byok-custom-base-url-hangs-on-windows-3-22-12-endpoint-works-in-other-clients/173471/6).
3. [ ] **CLI clients.** Validate credential, provider and model selection
   setup in Claude Code CLI, Codex CLI, OpenCode CLI and MiMo Code CLI.
   Reuse the flows already in the [manual setup guide](CLIENTS-MANUAL.md).
4. [ ] **Desktop clients.** Document and validate separately Claude Desktop,
   Codex in the ChatGPT desktop app, OpenCode Desktop and MiMo Code Desktop.
   Confirm in each app the authentication methods, the providers and where
   the configuration is stored.
   [MiMo Code documentation](https://mimo.xiaomi.com/mimocode/start).

[Documentation index](README.md)
