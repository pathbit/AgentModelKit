---
description: CLI setup experience.
status: approved
---

# Terminal experience

[Português (Brasil)](UX.pt-BR.md) · [Español](UX.es.md) · [Requirements](PRD.md)

1. Choose the provider and mark the clients with **Space**. Use **A** to mark or clear all and **Enter** to confirm. The menu requires at least one client.
2. When needed, enter the plan, the URL and the models. Type the key at the hidden prompt, or use an environment variable or `--key-file`.
3. The output shows the affected clients, the generated files and the backup paths. Use `--dry-run` to see what would change. In automation, pass your choices and use `--yes` as a CLI option.
4. A preflight error names the file or option to fix. See [clients and backups](CLIENTS.md) to locate the profiles.

Check the menu with [the examples](../README.md#quick-start) and [the tests](../CONTRIBUTING.md#environment). The matrix uses automated selection and write tests. Real terminal review is recorded per client and version.

The maintainer approved this baseline on November 25, 2026 for the `0.0.2` delivery.
