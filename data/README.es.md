# Catálogos

[Português (Brasil)](README.pt-BR.md) · [English](README.md)

Los archivos de esta carpeta se incluyen en el paquete npm.

| Archivo | Origen y uso |
| --- | --- |
| `opencode-catalog.json` | API oficiales de Go y Console. Contiene los modelos de chat con los metadatos de protocolo y el conjunto completo de IDs por origen para auditoría. |
| `freellmapi-catalog.json` | Catálogo público mensual de FreeLLMAPI, verificado con la clave Ed25519 que publica el proyecto. Incluye modelos de referencia y las estrategias virtuales que usa la CLI. |
| `curation.json` | Selección editorial usada por `--powerful`, mantenida a mano, sin llamar a un modelo de IA. Revise los IDs, los criterios y la fecha cuando cambie el catálogo. |
| `awesome-free-providers.json` | Instantánea comunitaria de referencia. Úsela para investigar endpoints y cree un manifiesto manual con los datos que verifique. |

El usuario puede actualizar la caché con `catalog update [--source opencode|freellmapi|all]`. La caché está en `AGENTMODELKIT_CATALOG_DIR` cuando se define. La ruta predeterminada es `$XDG_CACHE_HOME/agentmodelkit/catalogs` o `~/.cache/agentmodelkit/catalogs`. La CLI usa la instantánea del paquete mientras un origen no tiene caché.

```console
# Muestra los catálogos en uso.
npx --yes @pathbit/agentmodelkit@latest catalog list

# Descarga el catálogo oficial de OpenCode y la distribución firmada de FreeLLMAPI.
npx --yes @pathbit/agentmodelkit@latest catalog update

# Actualiza un solo origen, sin escribir.
npx --yes @pathbit/agentmodelkit@latest catalog update --source opencode --dry-run
```

Quienes mantienen el repositorio ejecutan `npm run catalog:update -- --write` para regenerar las instantáneas de `data/`. La opción `--check` devuelve un error si hay diferencias. El flujo mensual descarga los orígenes oficiales y ofrece un parche para revisión. Los cambios en la selección `--powerful` se revisan en `curation.json`.

Las listas públicas vienen de las [API de modelos de OpenCode](https://opencode.ai/docs/console/api/models/) y del [catálogo mensual de FreeLLMAPI](https://github.com/tashfeenahmed/freellmapi/blob/main/docs/en/architecture/05-catalog-sync.md). La instantánea comunitaria usa el proyecto [Awesome Free LLM APIs](https://github.com/mnfst/awesome-free-llm-apis).
