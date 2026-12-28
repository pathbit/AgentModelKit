---
description: AgentModelKit product requirements.
status: approved
---

# Product requirements

[Português (Brasil)](PRD.pt-BR.md) · [Español](PRD.es.md) · [Documentation](README.md)

AgentModelKit configures access to AI models in new and existing projects. It serves people who work with more than one coding agent and need consistent providers and models without configuring every client by hand.

## Requirements

1. Run through `npx` with Node.js 18 or later. npmjs offers `@latest` and pinned versions. Each GitHub Release also has a public tarball.
2. Configure OpenCode per project, VS Code per profile and Copilot CLI through the user file. The menu selects several clients. Automation uses arguments.
3. Configure OpenCode Go/PAYG, local or remote FreeLLMAPI and providers declared in manifests. A default run uses the bundled catalogs.
4. Show the effect of changes with `--dry-run`, back up existing files before rewriting them and preserve manual entries.
5. Keep the documentation in English, the primary language, with Brazilian Portuguese and Spanish copies. The CLI, code and scripts use English.

## How to verify

The [quick start](../README.md) documents the user flow. [Terminal experience](UX.md) describes the menu and errors. The [architecture](ARCHITECTURE.md) records the boundaries between project and profile. The [roadmap](ROADMAP.md) links the deliveries to the checks of the next version.

## Boundaries and decisions

Clients and inference servers have their own installations and credentials. The CLI generates the files from the data it is given. New clients, new integrations and changes to credential rules enter the roadmap when there are verifiable requirements.

Baseline drawn from the code, the documentation and the published `0.0.1`. The maintainer approved this baseline on November 25, 2026 for the `0.0.2` delivery.
