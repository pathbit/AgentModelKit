# Registro de cambios

[Português (Brasil)](CHANGELOG.pt-BR.md) · [English](CHANGELOG.md)

## 0.0.5

- La automatización de etiquetas vuelve a consultar GitHub si falla la lectura de las tareas de CI y exige una única decisión de compilación antes de crear la etiqueta de la versión.
- La comprobación de idioma ahora sigue los comentarios HTML de varias líneas e indica la línea de cada incidencia.
- Las guías de contribución ahora usan el comando de sincronización de AgentDevKit 0.1.0. La CLI y los catálogos de modelos incluidos en el paquete siguen sin cambios.

## 0.0.4

- Comandos nuevos: `restore [cliente | copia]` vuelve a la configuración anterior del proyecto y de los perfiles, `backup <archivo> --apply` guarda una copia suelta y `rollback vscode --apply` deshace la última escritura en el perfil de VS Code. La `0.0.3` no los tenía.
- `restore` solo muestra lo que cambiaría. Con `--apply`, escribe y guarda cada archivo que sustituye. Sin ruta, solo elige copias que el kit registró o nombró, y la configuración registrada va antes que cualquier copia de `backup`. Con la ruta, acepta también las copias de `backup` y `rollback` y las de la clave guardada.
- Las copias automáticas usan ahora el sufijo `-pbai4devs.bak`, y cada escritura registra el historial en `<archivo>.agentmodelkit.restore.local.json`, sin la ruta de la carpeta.
- En un repositorio Git, las copias y los registros entran en el `.gitignore` de la propia carpeta. Antes, la copia de un `opencode.json` con la clave aparecía en `git status`.
- `install.sh` e `install.ps1` se publican en la release. Instalan el paquete de esa versión después de comprobar su SHA-256 y solo necesitan Node.js 18+, que descargan si falta.
- `--vscode-path <archivo>` indica el `chatLanguageModels.json` de un perfil concreto de VS Code.
- Volver a aplicar `init` o `add` en OpenCode conserva la referencia a la clave existente. Antes, la referencia `{env:…}` o `{file:…}` podía cambiarse.
- `doctor` solo ejecuta `copilot`, `code` y `opencode` encontrados en carpetas absolutas del `PATH`. Antes, un programa con ese nombre en la carpeta actual podía ejecutarse.
- `doctor` indica cuando encontró el programa pero no pudo leer su versión. Antes decía `not found on PATH` si tardaba más de 4 s o terminaba con error.
- La CLI avisa cuando la clave viaja por HTTP sin TLS a otra máquina.
- `--port` indica el servidor FreeLLMAPI aunque `FREELLMAPI_URL` esté definida en el entorno. Antes prevalecía la variable y la opción se ignoraba.
- Cuando la consulta de modelos o del catálogo no llega al servidor, el error indica el servidor y el motivo. Antes el mensaje era solo `fetch failed`.
- `catalog --source` con un valor desconocido indica los orígenes aceptados.
- El README recoge ahora el inicio rápido y las tareas habituales. El instalador, la versión fija, pnpm, Yarn y los orígenes de GitHub están en `docs/INSTALL.md`.
- `docs/CLIENTS.md` trata los tres clientes que configura la CLI. Codex CLI, Claude Code y los clientes de la hoja de ruta están en `docs/CLIENTS-MANUAL.md`.
- El inglés pasa a ser el idioma principal de la documentación, en los archivos sin sufijo, con copias en portugués (`.pt-BR.md`) y español (`.es.md`).
- CI valida la documentación sin construir el paquete y solo construye la distribución cuando cambian sus entradas.
- Ctrl+C en mitad de una escritura ya no deja el conjunto de archivos a medias. La escritura termina, se eliminan los bloqueos `.agentmodelkit.lock` y solo entonces sale el comando. Antes los bloqueos quedaban en el disco y todas las ejecuciones siguientes se detenían con `File busy`.
- El mensaje `File busy` indica la ruta del bloqueo `.agentmodelkit.lock`, que puede borrarse cuando no hay otro comando de AgentModelKit en ejecución. Un bloqueo dejado por una ejecución terminada a la fuerza bloqueaba el archivo sin decir qué quitar.
- Una opción escrita como `--key=valor` o `-kvalor` se rechaza sin repetir el valor en el mensaje de error, que pide el valor después de un espacio. Antes la clave aparecía entera en `Unknown option`.
- Las listas de modelos y los catálogos leídos de la red tienen un límite de 16 MiB. Una respuesta mayor, cortada o que no es JSON produce un error con el nombre del servidor. Antes el cuerpo se leía entero en memoria y el error era `Unexpected token` o solo el aviso de tiempo agotado.
- Se rechaza una lista de modelos con caracteres de control en algún ID, y un nombre que los tenga o que no sea texto se sustituye por el ID. Antes una secuencia de escape enviada por el servidor llegaba al menú y a la lista de eliminaciones y podía limpiar la pantalla o cambiar el título de la terminal.
- Las opciones pueden ir antes del comando, como en `--yes init` o `--dry-run restore`. Antes el comando tenía que ser el primer argumento y la CLI respondía `Unexpected argument: init`.
- `--key-file` y `--provider-file` aceptan un enlace simbólico al archivo, como los secretos montados por Docker y Kubernetes. Antes la CLI se detenía con `Expected a regular file`.
- Un `--provider-file` que no existe se indica como no encontrado. Antes, el error era `Invalid manifest`.
- En Windows, escribir un archivo justo después de borrar otro con el mismo nombre ya no falla con `File changed during writing`.
- La carpeta `.opencode` que crea la CLI tiene los permisos normales del proyecto (`755` con la umask predeterminada). Antes se creaba con `700`, y otros usuarios y contenedores no podían leer `opencode.json`, que se escribe legible. Las carpetas de perfil y de claves siguen en `700`.
- Una clave con un carácter de control o fuera de Latin-1, como el espacio de ancho cero que se cuela al copiar, se rechaza antes de escribir nada. Antes se guardaba en el archivo `.key` y en la configuración, y ningún cliente podía enviarla.
- Una caché de catálogo con JSON válido pero sin las listas de modelos produce `Invalid cache … Run catalog update`. Antes el error era `Cannot read properties of undefined`.
- `npm run test:package` funciona con npm 12, `npm test` usa un HOME temporal y `npm run check` valida las anclas de los enlaces y las reglas de idioma.
- La publicación automática falla cuando los archivos distribuidos cambian sin que suba la versión. Antes la publicación se omitía en silencio.
- Un proveedor manual cuya lista trae los IDs como `models/<id>`, como la de Google AI Studio, ya no pierde modelos. Antes `--live` los rechazaba todos y `prune --apply` eliminaba los que funcionan.
- En OpenCode, los proveedores del kit aparecen como `AgentModelKit: …`. Antes el del plan Go tenía el mismo nombre que el proveedor propio de OpenCode, `OpenCode Go`.
- `doctor` indica `none` cuando ningún servidor FreeLLMAPI respondió. Antes mostraba la URL predeterminada como detectada.
- El error de JSON no válido indica que no se leen comentarios ni comas sobrantes.

## 0.0.3

[Registro de la publicación](docs/releases/v0-0-3/RELEASE.es.md)

- Los comandos del paquete en portugués, inglés y español incluyen `@latest` y la versión fija `@0.0.3`.
- GitHub Release usa el formato `agentmodelkit-<versión>.tgz`.
- CI comprueba que los ejemplos de instalación coinciden con la versión del paquete.

## 0.0.2

[Registro de la publicación](docs/releases/v0-0-2/RELEASE.es.md) · [Especificación](docs/specs/release-0-0-2/SPEC.es.md)

- `--version` y `-v` muestran la versión declarada en el paquete.
- Volver a aplicar la configuración de VS Code conserva las cabeceras personalizadas y las referencias a secretos del mismo endpoint.
- La publicación comprueba que npmjs sirve el tarball público y que coincide con el artefacto de CI.
- Los requisitos, la experiencia en terminal y la hoja de ruta registran ahora el alcance y las comprobaciones de la entrega.

## 0.0.1

[Registro de la publicación](docs/releases/v0-0-1/RELEASE.es.md)

- CLI sin dependencias de ejecución para configurar VS Code y GitHub Copilot CLI con `npx`.
- OpenCode Go/PAYG, FreeLLMAPI y proveedores definidos por un manifiesto local.
- Altas incrementales, sustitución opcional, copias de seguridad y eliminación de modelos cuya ausencia confirma el origen.
- Catálogos incluidos en el paquete, caché actualizable, selección versionada y comprobación mensual de las fuentes.
- Compatibilidad con los protocolos Chat Completions, Responses y Messages.
- Flujo de validación y publicación en npmjs y GitHub tras la aprobación.
- Documentación en portugués de Brasil, inglés y español con la CLI en inglés.
- Configuración nativa de OpenCode 2 por proyecto y selección de agentes con casillas.
