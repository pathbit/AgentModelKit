---
description: Technical design of the AgentModelKit CLI.
status: aprovado
---

# Architecture

[Português (Brasil)](ARCHITECTURE.pt-BR.md) · [Español](ARCHITECTURE.es.md)

The CLI uses ESM modules and built-in Node.js APIs, with no runtime package dependencies. Adapters write each client's files. The application needs no daemon or database.

- [src/agentmodelkit.mjs](../src/agentmodelkit.mjs) exposes the CLI through the package's `agentmodelkit` and `amk` commands and prints errors in the terminal.
- [src/cli.mjs](../src/cli.mjs) parses options, gets credentials when needed, resolves models and prepares the files before any write.
- [src/providers](../src/providers) resolves connection metadata, tiers and models for each provider. Manual manifests use the same internal format.
- [src/catalogs](../src/catalogs) reads snapshots, normalizes the OpenCode APIs and verifies the signed public FreeLLMAPI catalog.
- [src/targets](../src/targets) turns groups into each client's configuration, preserves manual entries and changes only the selected or managed models.
- [src/utils/json.mjs](../src/utils/json.mjs) prepares temporary files, detects concurrent edits under locks, creates backups and renames the files. If a write fails, it tries to restore the files already changed.

OpenCode uses `.opencode/opencode.json` and an adjacent record of the managed models. Copilot CLI groups connections by protocol. VS Code records the endpoint in each model and keeps the ownership record in an adjacent file. Configurations from the preliminary version are recognized by the markers the project generated and can be migrated gradually.

Being listed by the source is different from being selectable for configuration. The removal commands use a complete, validated query. A partial, empty or invalid list stops the operation.

The release workflow uses one tarball built and tested by CI. Each destination receives that file. After publication, the npmjs check reads the public package, confirms the version selector and compares the downloaded bytes with the tarball integrity.

The maintainer approved this baseline on November 25, 2026 for the `0.0.2` delivery.

[Documentation index](README.md)
