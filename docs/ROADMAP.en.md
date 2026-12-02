---
description: AgentModelKit roadmap.
status: planejado
---

# Roadmap

[Português (Brasil)](ROADMAP.md) · [Español](ROADMAP.es.md)

## Published

- [x] [0.0.1](releases/v0-0-1/RELEASE.en.md) on npmjs, GitHub Packages, and GitHub Releases.
- [x] [0.0.2](releases/v0-0-2/RELEASE.en.md) on npmjs, GitHub Packages, and GitHub Releases. It preserves VS Code headers and reports the CLI version.
- [x] [0.0.3](releases/v0-0-3/RELEASE.en.md) on npmjs, GitHub Packages, and GitHub Releases. The packaged guides now match the CLI version.

### Delivered features

- OpenCode, VS Code and Copilot CLI configuration through a picker or command-line parameters.
- Incremental additions, explicit replacement, removal based on availability and backups.
- Bundled catalogs, manual refresh and a monthly review workflow.
- OpenCode, FreeLLMAPI and endpoints defined through a manifest.
- Package testing and tag-based publishing with maintainer approval.

## 0.0.2 delivery

- [x] The maintainer approved the [requirements](PRD.en.md), [terminal experience](UX.en.md), and [design](ARCHITECTURE.en.md).
- [x] [0.0.2 spec](specs/release-0-0-2/SPEC.en.md). CI and public distribution verified all four acceptance criteria.

## Future work

- Monthly editorial review with PathBit's AI engine, including criteria and approval of changes. In the meantime, maintainers review the versioned selection against the monthly upstream patch.
- Additional client integrations and provider discovery from official catalogs.

## Next client integrations

These tasks follow AgentDevKit's MCP work and the
[model configuration guide](CLIENTS.en.md).

1. [ ] **VS Code Desktop and Google Antigravity.** Prioritize model setup
   in both clients. In VS Code, verify Custom Endpoint, editor secret
   storage, and the chat model picker. In Antigravity, verify sign-in
   and the model picker in the App and IDE. Confirm which plans and
   surfaces accept custom endpoints before defining automation.
   Google documents Gemini-compatible endpoints in the CLI and gateway
   routing in its enterprise offering.
   [VS Code Custom Endpoint](https://code.visualstudio.com/docs/agent-customization/model-providers#_add-a-custom-endpoint-model) · [Antigravity model picker](https://antigravity.google/docs/models) · [Antigravity authentication and endpoints](https://antigravity.google/docs/install) · [Antigravity changelog](https://antigravity.google/docs/changelog).
2. [ ] **Cursor Desktop.** Use an isolated profile to verify BYOK in
   **Settings > Models**, **Override OpenAI Base URL**, model selection,
   and restoring the previous settings. Cursor support says requests
   using the custom URL originate from Cursor's servers. An endpoint
   reachable only on `localhost` is unreachable from that flow. Verify
   the URL's scope within the profile and show that an authenticated HTTPS
   endpoint is reachable from the service before implementing the
   AgentModelKit integration.
   [Cursor support diagnosis](https://forum.cursor.com/t/openai-byok-custom-base-url-hangs-on-windows-3-22-12-endpoint-works-in-other-clients/173471/6).
3. [ ] **CLI clients.** Verify credentials, providers, and model selection
   in Claude Code CLI, Codex CLI, OpenCode CLI, and MiMo Code CLI. Reuse
   the workflows already in the guide.
4. [ ] **Desktop clients.** Document and verify Claude Desktop, Codex in
   the ChatGPT desktop app, OpenCode Desktop, and MiMo Code Desktop
   separately. Confirm the authentication methods, providers, and
   configuration location in each app.
   [MiMo Code documentation](https://mimo.xiaomi.com/mimocode/start).

[Documentation index](README.en.md)
