# AgentModelKit

[Português (Brasil)](README.pt-BR.md) · [English](README.md) · [npm][npm] · [Versiones][releases]

CLI que configura proveedores y modelos de IA en **OpenCode**, **VS Code** y
**GitHub Copilot CLI**, con vista previa y copia de seguridad, en Windows, macOS y Linux.
Escribe archivos de configuración y no instala editores, extensiones, proveedores ni modelos.
La ayuda y los mensajes de la CLI están en inglés.

## Requisitos previos

- [Node.js 18 o posterior](https://nodejs.org/es/download), preferiblemente LTS. Ya incluye `npx`.
- El cliente que va a configurar y la clave del proveedor elegido. FreeLLMAPI requiere un servidor en ejecución.

## Inicio rápido

En la carpeta del proyecto, vea lo que se escribiría. Con `--dry-run` no se modifica nada.

```console
npx --yes @pathbit/agentmodelkit@latest init --providers opencode --tiers payg --targets opencode --yes --dry-run
```

La vista previa muestra `[opencode] dry run · … selected model(s)` y la ruta
`.opencode/opencode.json`. Para aplicar, repita sin `--dry-run`. La CLI responde
`updated` o `no changes`. Defina `OPENCODE_API_KEY` en el entorno que inicia OpenCode
o use una [referencia a un archivo de clave](docs/CLIENTS.es.md#opencode-en-un-proyecto).
Si el servicio de OpenCode ya está en marcha sin la variable, ejecute `opencode service restart` en la terminal que la tiene.

Para elegir en la terminal, abra el menú. Pide los clientes, el plan o la conexión
y, cuando hace falta, la clave.

```console
npx --yes @pathbit/agentmodelkit@latest opencode
```

**↑↓** navega, **Espacio** marca, **A** marca o limpia todos y **Enter** confirma.

Sin Node.js en la máquina, use el [instalador](docs/INSTALL.es.md#instalador-de-github).

## Tareas comunes

Añada los argumentos de abajo a `npx --yes @pathbit/agentmodelkit@latest`.

| Para… | Argumentos |
| --- | --- |
| Configurar varios clientes | `opencode vscode copilot` (el proveedor y después los clientes) o `--targets all` |
| Usar un servidor FreeLLMAPI | `freellmapi vscode --connection local --url http://127.0.0.1:3001/v1` |
| Añadir un modelo o proveedor | `add --providers <id> --models <ids>` o `add --provider-file ./mi-proveedor.json` |
| Cargar los modelos recomendados | `add --providers opencode --tiers all --powerful` |
| Eliminar modelos que el proveedor ya no lista | `prune --providers <id>` los muestra, `--apply` los elimina |
| Actualizar el catálogo | `catalog update` |
| Ver los archivos y clientes detectados | `doctor` |
| Volver a la configuración anterior | `restore` muestra qué cambia y `restore --apply` lo aplica. [Restauración](docs/CLIENTS.es.md#copias-de-seguridad-y-simulación) |

`--help` muestra todos los comandos y opciones. Añada `--dry-run` para simular.
Fuera del menú, sin `--targets`, el destino es OpenCode en la carpeta actual, y `--project-dir <carpeta>` indica otra.
En scripts, `--yes` después del nombre del paquete desactiva las preguntas de la CLI.
`--yes` antes del nombre responde a la confirmación de npm.

Cada escritura guarda el archivo anterior en una copia `-pbai4devs.bak` en la misma
carpeta e informa la ruta. Un JSON de configuración no válido interrumpe la operación
antes de escribir.

## Documentación

- [Instalación y otras formas de ejecutar](docs/INSTALL.es.md)
- [Clientes: archivos, credenciales y restauración](docs/CLIENTS.es.md)
- [Proveedores, modelos y catálogos](docs/PROVIDERS.es.md)
- [Ejemplos](examples/README.es.md)
- [Cómo contribuir](CONTRIBUTING.es.md) y [registro de cambios](CHANGELOG.es.md) · [Incidencias](https://github.com/pathbit/AgentModelKit/issues)

## Licencia

[MIT](LICENSE). Desarrollado por [PathBit](https://www.pathbit.com.br/).

[npm]: https://www.npmjs.com/package/@pathbit/agentmodelkit
[releases]: https://github.com/pathbit/AgentModelKit/releases
