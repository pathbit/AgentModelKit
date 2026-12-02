# AgentModelKit

[Português (Brasil)](README.md) · [English](README.en.md) · [Documentación](docs/README.es.md) · [Ejemplos](examples/README.es.md)
· [Paquete en npmjs][npm-package] · [Versiones en GitHub][github-releases]

AgentModelKit configura proveedores y modelos de IA en **OpenCode**, **VS Code** y **GitHub Copilot CLI**. La CLI se ejecuta en Windows, macOS y Linux, acepta parámetros para automatización e incluye un selector interactivo en la terminal. PathBit lo mantiene junto con [AgentDevKit](https://github.com/pathbit/AgentDevKit/blob/main/README.es.md).

La guía también cubre la configuración nativa de modelos en **Codex CLI**
y **Claude Code**. [Configuración de los cinco clientes](docs/CLIENTS.es.md).

La ayuda y los mensajes de la CLI están en inglés.

## Requisitos previos

El [instalador de GitHub](#instalar-desde-github) puede preparar Node.js
y npm. Los requisitos de Node.js de abajo se aplican al ejecutar el
paquete de npm directamente.

Instale [Node.js 18 o posterior](https://nodejs.org/es/download). Elija
una versión LTS con soporte. La distribución oficial incluye npm y npx.
Compruebe con `node --version` y `npm --version`. Si prefiere `dlx`, instale
[pnpm][pnpm-install] o [Yarn moderno][yarn-install].

Para usar los modelos, instale el cliente elegido y configure la credencial
del proveedor. FreeLLMAPI requiere una instancia en ejecución.
[Git][git-download] es necesario para ejecutar desde una URL Git o
clonar el repositorio.

## Inicio rápido

### Instalar desde GitHub

En la carpeta del proyecto, descargue y ejecute el script de su
sistema. El instalador reutiliza un Node.js compatible con npm o
descarga y verifica la distribución oficial LTS en la caché del
usuario. En una terminal interactiva, se abre el menú de configuración.

**macOS y Linux**

```sh
curl -fL -o install.sh https://raw.githubusercontent.com/pathbit/AgentModelKit/main/install.sh
bash install.sh
```

**Windows PowerShell**

```powershell
Invoke-WebRequest -UseBasicParsing -Uri https://raw.githubusercontent.com/pathbit/AgentModelKit/main/install.ps1 -OutFile install.ps1
Unblock-File -LiteralPath .\install.ps1
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1
```

El flujo usa Bash y curl o wget en macOS y Linux, y PowerShell en Windows.
En un clon, ejecute el script incluido. Para volver a la configuración
anterior, use `bash install.sh restore` o `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 restore`.

### Usar npm

En la carpeta del proyecto, ejecute el [paquete de npmjs][npm-package]
sin iniciar sesión. Compruebe la versión y previsualice la configuración de
OpenCode Console (PAYG) con el catálogo incluido en AgentModelKit.

```console
npx --yes @pathbit/agentmodelkit@latest --version
npx --yes @pathbit/agentmodelkit@latest init --providers opencode --tiers payg --targets opencode --yes --dry-run
```

La vista previa muestra una línea como `[opencode] dry run · … selected model(s)`
con la ruta `.opencode/opencode.json`. Para aplicar los cambios, quite
`--dry-run` y ejecute el mismo comando. La CLI indica `updated` o `no changes`.
Para autenticarse en Console, defina `OPENCODE_API_KEY` en el entorno que
inicia OpenCode o use una [referencia a un archivo de clave](docs/CLIENTS.es.md#opencode-en-un-proyecto).

Use el siguiente comando para abrir el menú interactivo.

```console
npx --yes @pathbit/agentmodelkit@latest opencode
```

Use **↑↓** para navegar, **Espacio** para marcar clientes, **A** para
marcar todos o borrar la selección y **Enter** para confirmar. El asistente
también solicita el plan o la conexión y la clave cuando corresponde.

Para usar otra carpeta en OpenCode, indique `--project-dir <ruta>`.
Compruebe las rutas y los recuentos de modelos con
`npx --yes @pathbit/agentmodelkit@latest doctor`. Para verificar la autenticación,
seleccione un modelo en el cliente, envíe un mensaje y confirme que
recibe una respuesta.

| Para… | Opción rápida |
| --- | --- |
| Elegir los clientes del proyecto | Marque varios en el asistente, indique `vscode copilot` tras el proveedor o use `--targets all`. |
| Añadir un modelo o proveedor | Use `add --providers <id> --models <ids>` o `add --provider-file ./mi-proveedor.json`. |
| Cargar los modelos recomendados | Añada `--powerful`. |
| Actualizar el catálogo | Use `catalog update`. |
| Revisar y eliminar los modelos ausentes | Ejecute `prune --providers <id>` y añada `--apply` para aplicar los cambios. |
| Volver a la configuración anterior | Ejecute `restore`. Indique una ruta de copia para elegir otra versión. [Restaurar archivos](docs/CLIENTS.es.md#copias-de-seguridad-y-simulación). |
| Ver los archivos y clientes detectados | Ejecute `doctor`. |

## Otras formas de ejecutar

Use uno de estos gestores de paquetes para ejecutar desde npmjs.
`@latest` pide la versión marcada como más reciente en npmjs. Fije una
versión para repetir la misma ejecución en una automatización.

| Gestor de paquetes | Última versión estable | Versión fija |
| --- | --- | --- |
| npm | `npx --yes @pathbit/agentmodelkit@latest --version` | `npx --yes @pathbit/agentmodelkit@0.0.3 --version` |
| pnpm | `pnpm dlx @pathbit/agentmodelkit@latest --version` | `pnpm dlx @pathbit/agentmodelkit@0.0.3 --version` |
| Yarn | `yarn dlx @pathbit/agentmodelkit@latest --version` | `yarn dlx @pathbit/agentmodelkit@0.0.3 --version` |

Después de comprobar la versión, sustituya `--version` por `init` y las
opciones del inicio rápido. Consulte
las referencias de [pnpm][pnpm-dlx] y [Yarn moderno][yarn-dlx].

Si pnpm o Yarn aplica un plazo mínimo desde la publicación, `@latest`
puede resolver a una versión anterior. Compruebe la salida de `--version`.
Una versión fija también puede quedar bloqueada durante ese plazo. Espere
a que la versión esté disponible o use `npx` para la versión recién
publicada. [Política de pnpm][pnpm-age] · [Política de Yarn][yarn-age]

### Fuentes opcionales de GitHub

También puede usar el tarball de un lanzamiento de GitHub o la rama `main`.
npm 12 o posterior requiere permiso para estos orígenes. En npm 11
o anterior, omita `--allow-remote=root` o `--allow-git=root`.
[Opciones oficiales de npm][npm-source-options].

#### Desde un lanzamiento de GitHub

Ejecute el archivo `.tgz` de una versión publicada. Basta con Node.js y el `npx` que incluye.

```console
npx --yes --allow-remote=root https://github.com/pathbit/AgentModelKit/releases/download/v0.0.3/agentmodelkit-0.0.3.tgz --version
```

#### Desde el código en GitHub

Con [Git instalado][git-download], ejecute la versión en desarrollo de la rama `main`.

```console
npx --yes --allow-git=root "git+https://github.com/pathbit/AgentModelKit.git#main" --version
```

## Uso directo y automatización

`npx` descarga el paquete en la caché de npm y ejecuta la CLI. El comando configura los archivos de los clientes y deja a su cargo la instalación de editores, extensiones, proveedores, entornos de ejecución y modelos. Una operación `--dry-run` conserva intactas la configuración, las credenciales y las copias de seguridad.

Para ejecutar los ejemplos desde GitHub, sustituya el prefijo `npx --yes @pathbit/agentmodelkit` por el [comando del origen elegido](#otras-formas-de-ejecutar) hasta la URL incluida. Conserve las opciones de npm que correspondan a su versión y añada los argumentos del ejemplo después de la URL.

```bash
# Configure OpenCode en VS Code y Copilot CLI.
npx --yes @pathbit/agentmodelkit opencode vscode copilot

# Configure FreeLLMAPI local en VS Code (el asistente solicita la clave unificada).
npx --yes @pathbit/agentmodelkit freellmapi vscode --connection local --url http://127.0.0.1:3001/v1

# Simule la configuración de FreeLLMAPI local en los tres clientes.
npx --yes @pathbit/agentmodelkit freellmapi --targets all --url http://127.0.0.1:3001/v1 --dry-run

# Simule la incorporación de los modelos seleccionados de Go y Console.
npx --yes @pathbit/agentmodelkit add --providers opencode --tiers all --powerful --dry-run
```

`--yes` **después del nombre del paquete** desactiva las preguntas de AgentModelKit. `--yes` antes del nombre confirma la pregunta de npm sobre la caché.

Para configurar OpenCode en otra carpeta, use `--project-dir <carpeta>`. Sin `--targets`, OpenCode también es el destino predeterminado en modo no interactivo. Use `--targets all` para incluir los tres clientes.

## Añadir, sustituir y eliminar modelos

- `add` e `init` añaden modelos y actualizan las entradas seleccionadas. Los demás modelos y proveedores quedan disponibles.
- `--replace` sustituye la selección administrada de los proveedores indicados después de crear copias de seguridad. Simule los cambios con `--dry-run`.
- `--models` acepta IDs separados por comas. Use `<grupo>/<modelo>` para distinguir el mismo ID en Go y PAYG.
- `--default-model` establece explícitamente el modelo predeterminado de Copilot CLI. Indique el ID del modelo o la selección completa que muestra el comando.
- `prune` consulta la lista completa del origen y muestra los modelos administrados que han desaparecido. Añada `--apply` para eliminarlos. Un modelo que FreeLLMAPI siga anunciando permanece configurado aunque le falte una clave o haya agotado su cuota.

```bash
npx --yes @pathbit/agentmodelkit prune --providers opencode
npx --yes @pathbit/agentmodelkit prune --providers opencode --apply
npx --yes @pathbit/agentmodelkit prune --url 'https://llm.example.com/v1/t/EXAMPLE_TOKEN'
```

Cada cambio de un archivo existente guarda sus bytes anteriores en una copia en la misma carpeta con el sufijo `-pbai4devs.bak`. La CLI muestra las rutas de las copias. Si la configuración contiene JSON no válido, la operación se interrumpe antes de escribir en cualquiera de los clientes.

## Proveedores y catálogos

| Proveedor | Opciones |
| --- | --- |
| OpenCode | `--tiers go` para la suscripción y `--tiers payg` para Console. `all` incluye ambos. OpenCode Free está reservado para el cliente OpenCode. Las entradas gratuitas aparecen en `catalog list` como referencia. |
| FreeLLMAPI | Para la conexión local, indique la URL y la clave unificada. Una URL de agente incluye la credencial. El enrutador predeterminado es `auto`. Consulte [la conexión remota y los modos avanzados](docs/PROVIDERS.es.md#freellmapi). |
| Proveedor manual | Indique un [manifiesto JSON](examples/provider.local.example.json) con `--provider-file`. Repita la opción para incluir varios proveedores. |

`--powerful` carga la selección editorial de [data/curation.json](data/curation.json). Para FreeLLMAPI incluye estrategias del enrutador. Para un proveedor manual, declare los modelos recomendados en `powerfulIds`. La selección está versionada y puede revisarse cada mes. AgentModelKit usa directamente los datos publicados al seleccionar los modelos.

```bash
# Liste los catálogos en uso.
npx --yes @pathbit/agentmodelkit catalog list

# Descargue el catálogo oficial de OpenCode y la distribución firmada de FreeLLMAPI.
npx --yes @pathbit/agentmodelkit catalog update

# Simule la actualización de un solo catálogo.
npx --yes @pathbit/agentmodelkit catalog update --source opencode --dry-run

# Cargue modelos de su endpoint mediante un manifiesto local.
npx --yes @pathbit/agentmodelkit add --provider-file ./mi-proveedor.json --dry-run
```

El paquete incluye archivos de catálogo en `data/`. `catalog update` utiliza una caché fuera del paquete. Use `--live` para consultar OpenCode durante la configuración. La configuración en vivo de FreeLLMAPI consulta su servidor. El catálogo público sirve como referencia del producto. [Orígenes, caché y actualización mensual](data/README.es.md).

## Credenciales y clientes

- **OpenCode 2** lee los modelos de `.opencode/opencode.json`. La clave permanece como referencia a una variable de entorno del proveedor o al archivo indicado con `--key-file`. Use `--no-save-key` para conservar solo el archivo que indicó.
- **Copilot CLI** usa `apiKey` en el esquema de proveedores con nombre de `providers.json`. Use `--key-file`, `OPENCODE_API_KEY`, `FREELLMAPI_API_KEY` o la entrada oculta de la terminal. `--no-save-key` omite la copia separada en `.key`. Los archivos administrados y las copias usan permisos restrictivos en sistemas POSIX.
- En **VS Code**, los comandos guiados configuran la autenticación mediante cabeceras en el perfil de usuario. Mantenga privados el perfil y sus copias. Para usar el almacén de secretos del editor, consulte [Clientes](docs/CLIENTS.es.md#vs-code).
- `doctor` indica las versiones, rutas y presencia de archivos de claves. Consulte [Clientes](docs/CLIENTS.es.md) para conocer las rutas personalizadas, las copias y la restauración.

## Desarrollo y publicación

```bash
npm run check
npm test
npm run test:package
```

En macOS, con los clientes instalados, ejecute `npm run test:gateways`
para añadir pruebas de inferencia con una puerta de enlace local
sintética. Cubren el endpoint personalizado de VS Code Desktop, los
motores de Codex y OpenCode, el protocolo de Claude Code y un
proveedor externo de MiMo Code CLI. Las pruebas usan perfiles
descartables y claves ficticias.

La [guía de contribución](CONTRIBUTING.es.md) explica cómo probar el
checkout sin instalar dependencias. Los cambios revisados se incorporan a
`main`. La persona responsable del mantenimiento aprueba la etiqueta
después de las pruebas. El [proceso de publicación](docs/RELEASE.es.md)
valida y reutiliza el mismo tarball en npmjs, GitHub Packages y GitHub Releases.

---

## AgentDevKit

La [carpeta compartida](https://github.com/pathbit/AgentModelKit/blob/main/.pbai4devs/README.md) reúne los recursos de AgentDevKit.

El archivo [.pbai4devs/project.json](https://github.com/pathbit/AgentModelKit/blob/main/.pbai4devs/project.json) selecciona portugués y el cliente Codex. Con [Node.js 24 LTS o posterior](https://nodejs.org/es/download), ejecuta estos comandos desde la raíz del clon:

```console
node .pbai4devs/scripts/sincronizar-agentes/SCRIPT.mjs
node .pbai4devs/scripts/sincronizar-agentes/SCRIPT.mjs --check
```

La sincronización restaura `AGENTS.md`, `.agents/` y `.codex/` en la copia de trabajo. Git ignora esos archivos. Git también ignora las referencias locales de Copilot en `.github` y versiona la infraestructura de GitHub. Para cambiar la selección compartida, revisa el manifiesto y sincroniza de nuevo.

---

<a id="contribución-y-protección-de-la-rama"></a>

## Contributing and Branch Protection

- Abre un pull request desde tu fork hacia `main` y verifica que la CI pase antes de solicitar una revisión.
- Consulta la [guía de contribución](CONTRIBUTING.es.md). Para errores o solicitudes de nuevos proveedores, abre una [incidencia](https://github.com/pathbit/AgentModelKit/issues).

---

<a id="-licencia"></a>

## 📄 License

El proyecto utiliza la licencia MIT. Lee el texto completo en [LICENSE](LICENSE).

Puedes usar, modificar y distribuir el software, incluso con fines comerciales, siempre que las copias incluyan los avisos de derechos de autor y de licencia. El software se proporciona sin garantía.

[npm-source-options]: https://docs.npmjs.com/cli/v12/commands/npm-install/#allow-remote
[npm-package]: https://www.npmjs.com/package/@pathbit/agentmodelkit
[github-releases]: https://github.com/pathbit/AgentModelKit/releases
[git-download]: https://git-scm.com/install/
[pnpm-install]: https://pnpm.io/installation
[yarn-install]: https://yarnpkg.com/getting-started/install
[pnpm-age]: https://pnpm.io/settings/dependency-resolution#minimumreleaseage
[pnpm-dlx]: https://pnpm.io/cli/pnx
[yarn-dlx]: https://yarnpkg.com/cli/dlx
[yarn-age]: https://yarnpkg.com/configuration/yarnrc#npmMinimalAgeGate

---

Developed with ❤️ by [Pathbit](https://www.pathbit.com.br/)
