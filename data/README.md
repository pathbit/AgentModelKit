# Catalogs

[Português (Brasil)](README.pt-BR.md) · [Español](README.es.md)

The files in this folder are included in the npm tarball.

| File | Source and use |
| --- | --- |
| `opencode-catalog.json` | Official Go and Console APIs. Holds the chat models with protocol metadata and the full set of IDs per source for auditing. |
| `freellmapi-catalog.json` | FreeLLMAPI's public monthly catalog, verified with the Ed25519 key the project publishes. Includes reference models and the virtual strategies the CLI uses. |
| `curation.json` | Editorial selection used by `--powerful`, maintained by hand, without calling an AI model. Review the IDs, criteria and date when the catalog changes. |
| `awesome-free-providers.json` | Community reference snapshot. Use it to research endpoints and create a manual manifest with the data you verify. |

Users can update the cache with `catalog update [--source opencode|freellmapi|all]`. The cache lives in `AGENTMODELKIT_CATALOG_DIR` when set. The default is `$XDG_CACHE_HOME/agentmodelkit/catalogs` or `~/.cache/agentmodelkit/catalogs`. The CLI uses the bundled snapshot while a source has no cache yet.

```console
# Lists the catalogs in use.
npx --yes @pathbit/agentmodelkit@latest catalog list

# Fetches the official OpenCode catalog and the signed FreeLLMAPI distribution.
npx --yes @pathbit/agentmodelkit@latest catalog update

# Updates one source only, without writing.
npx --yes @pathbit/agentmodelkit@latest catalog update --source opencode --dry-run
```

Repository maintainers run `npm run catalog:update -- --write` to regenerate the snapshots in `data/`. The `--check` option returns an error when there is a difference. The monthly workflow downloads the official sources and offers a patch for review. Changes to the `--powerful` selection are reviewed in `curation.json`.

The public lists come from the [OpenCode model APIs](https://opencode.ai/docs/console/api/models/) and the [FreeLLMAPI monthly catalog](https://github.com/tashfeenahmed/freellmapi/blob/main/docs/en/architecture/05-catalog-sync.md). The community snapshot uses the [Awesome Free LLM APIs](https://github.com/mnfst/awesome-free-llm-apis) project.
