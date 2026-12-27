# Proveedores

[Português (Brasil)](PROVIDERS.pt-BR.md) · [English](PROVIDERS.md)

## OpenCode Console y Go

Use `--providers opencode` y seleccione `--tiers payg`, `go` o `all`. PAYG utiliza los créditos y la política de su espacio de trabajo. Go requiere una suscripción válida. `catalog list` también muestra los modelos Free, reservados para el cliente OpenCode. Los modelos de chat utilizan Chat Completions, Responses o Messages según el catálogo. Console puede traducir solicitudes para modelos con API nativa Gemini. [OpenCode Console y clientes externos](https://opencode.ai/docs/console/harnesses/).

OpenCode Go solicita un identificador de sesión por conversación. AgentModelKit usa encabezados estáticos con un identificador por perfil de VS Code o Copilot CLI, compartido por las conversaciones del perfil. OpenCode 2 envía su propio identificador en cada conversación (observado en la 2.6.7). La compatibilidad con Go también depende de los requisitos de sesión y las políticas de su cuenta. [Requisitos de Go y clientes validados](https://opencode.ai/docs/console/go/#where-can-i-use-it).

Puede proporcionar la clave en `OPENCODE_API_KEY` o con `--key-file`. La lista de disponibilidad para eliminar modelos procede de los endpoints públicos de Go y Console.

## FreeLLMAPI

Ejecute `freellmapi` y seleccione los clientes. **Local** es la primera opción. Indique la dirección del servidor, por ejemplo `http://127.0.0.1:3001/v1` para Docker o la URL que muestra la aplicación Desktop. Use la clave unificada del panel. Para automatizar, indique `--url` o `FREELLMAPI_URL` e introduzca la clave con `FREELLMAPI_API_KEY` o `--key-file`. `--port <número>` indica solo el puerto de un servidor local, en lugar de `--url`. La variable `FREELLMAPI_PORT` solo se aplica a `doctor` y `prune`.

**Remoto** usa la URL HTTPS de su propia instancia, definida en `FREELLMAPI_REMOTE_URL` o indicada con `--url`. La opción usa `FREELLMAPI_REMOTE_API_KEY` o solicita la clave de esa instancia. En scripts, elija con `--connection local` o `--connection remote`. El dominio público `api.freellmapi.co` sirve el catálogo. Consulte la [guía oficial de despliegue](https://github.com/tashfeenahmed/freellmapi/blob/main/docs/en/install/01-install.md) para exponer su instancia.

El panel **Keys → Agents** también genera una URL con token revocable, como `https://llm.example.com/v1/t/EXAMPLE_TOKEN`. La URL autentica el acceso por sí sola. El asistente oculta la entrada. OpenCode usa una referencia a un archivo privado. VS Code y Copilot CLI guardan la URL en los archivos de perfil.

`--freellmapi-mode` elige lo que se registra. El valor predeterminado es `auto`, o `ready` con `--live`.

- `auto` registra el enrutador predeterminado.
- `strategies` registra las estrategias virtuales incluidas en `data/`.
- `ready` consulta `/v1/models?execution_status=ready` y también incluye las estrategias. Un error en la consulta interrumpe la configuración.

El comando `prune` consulta `/v1/models` del servidor elegido. Los modelos que sigan apareciendo permanecen configurados, incluidos los que estén sin clave o temporalmente indisponibles.

El catálogo mensual publicado sirve como referencia. La disponibilidad depende de las claves, los límites y el estado del servidor configurado. [API de FreeLLMAPI](https://github.com/tashfeenahmed/freellmapi/blob/main/docs/en/api/01-rest-api.md#model-listing).

## Proveedores manuales

Cree un JSON a partir del [ejemplo](../examples/provider.local.example.json) e indique el archivo con `--provider-file`. Repita la opción para incluir más de un proveedor. Indique un ID único con formato `custom-*`, una URL HTTP(S), el protocolo y los límites de tokens de cada modelo. Mantenga las claves fuera del manifiesto. Si `requiresKey` es verdadero (valor predeterminado), use una variable derivada del ID, como `CUSTOM_MI_PROVEEDOR_API_KEY`, o indique `--key-file`.

`modelsUrl` es opcional y debe tener el mismo origen que el endpoint. Inclúyalo para usar `--live` y `prune`. La respuesta debe ser una lista completa compatible con OpenAI y sin paginación. Para `--powerful`, declare los IDs en `powerfulIds`. Con el protocolo Messages, incluya `/v1` en la base si forma parte de la ruta `/v1/messages`.

## Añadir, sustituir y eliminar modelos

- `add` e `init` añaden modelos y actualizan las entradas seleccionadas. Los demás modelos y proveedores quedan disponibles.
- `--replace` sustituye la selección administrada de los proveedores indicados después de crear copias de seguridad. Simule los cambios con `--dry-run`.
- `--models` acepta IDs separados por comas. Use `<grupo>/<modelo>` para distinguir el mismo ID en Go y PAYG.
- `--default-model` establece explícitamente el modelo predeterminado de Copilot CLI. Indique el ID del modelo o la selección completa que muestra el comando.
- `--powerful` carga la selección editorial de [data/curation.json](../data/curation.json). En FreeLLMAPI incluye estrategias del enrutador.
- `--live` consulta la disponibilidad en el origen antes de añadir: las API de OpenCode, el servidor FreeLLMAPI indicado o el `modelsUrl` del manifiesto.
- `prune` consulta la lista completa del origen y muestra los modelos administrados que han desaparecido. Añada `--apply` para eliminarlos.

```console
npx --yes @pathbit/agentmodelkit@latest prune --providers opencode
npx --yes @pathbit/agentmodelkit@latest prune --providers opencode --apply
npx --yes @pathbit/agentmodelkit@latest prune --url 'https://llm.example.com/v1/t/EXAMPLE_TOKEN'
```

Los comandos `catalog list` y `catalog update`, la caché y los orígenes están en [Catálogos](../data/README.es.md).

[Índice de documentación](README.es.md)
