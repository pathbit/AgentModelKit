# Clientes

[Português (Brasil)](CLIENTS.pt-BR.md) · [English](CLIENTS.md)

## Elija el cliente

| Cliente | Cómo configurarlo | Dónde verificar el modelo |
| --- | --- | --- |
| [VS Code Desktop](#vs-code) | AgentModelKit con `--targets vscode` | Selector del chat del editor |
| [GitHub Copilot CLI](#github-copilot-cli) | AgentModelKit con `--targets copilot-cli` | `/model` |
| [OpenCode](#opencode-en-un-proyecto) | AgentModelKit con `--targets opencode` | `/models` |

Codex CLI, Claude Code y los demás clientes que la CLI todavía no configura tienen una guía aparte: [configuración manual](CLIENTS-MANUAL.es.md).

Con el cliente instalado, use una clave de OpenCode Console para seguir el
ejemplo de pago por uso. Defina `OPENCODE_API_KEY` en el terminal desde el
que ejecutará los comandos. Para los tres destinos de AgentModelKit,
ejecute el comando en la carpeta del proyecto y deje en `--targets`
los clientes que quiera configurar.

```sh
npx --yes @pathbit/agentmodelkit@latest add --providers opencode --tiers payg --models claude-sonnet-5-5 --targets vscode,copilot-cli,opencode --no-save-key --dry-run
```

Compruebe las rutas en la simulación y repita el comando sin `--dry-run`
para guardar los cambios. Después de seleccionar el modelo en el cliente,
envíe un mensaje breve para comprobar que el proveedor responde. La
solicitud puede consumir créditos.
[Acceso y protocolos de OpenCode Console](https://opencode.ai/docs/console/harnesses/).

## Archivos de la instalación

AgentModelKit escribe los destinos seleccionados.

| Cliente | Archivos de modelos y alcance |
| --- | --- |
| VS Code Desktop | `chatLanguageModels.json` y `chatLanguageModels.json.agentmodelkit.json` en el perfil de usuario. Una ejecución que modifica estos archivos registra la operación en `chatLanguageModels.json.agentmodelkit.rollback.json`. El editor administra su almacén de secretos. |
| GitHub Copilot CLI | `providers.json` en `COPILOT_HOME` (`~/.copilot` por defecto), o el archivo que indica `COPILOT_PROVIDERS_CONFIG`. `settings.json` en `COPILOT_HOME` cambia al usar `--default-model` o cuando una eliminación borra una selección predeterminada que coincide. |
| OpenCode CLI | `.opencode/opencode.json` y `.opencode/agentmodelkit-models.json`, relativos a la carpeta del proyecto o a `--project-dir`. |

Cuando AgentModelKit guarda una clave separada, escribe en `COPILOT_HOME`
`opencode.key`, `freellmapi.key`, `freellmapi-remote-<sha256>.key` o
`<ID_DEL_PROVEEDOR>.key` para un proveedor personalizado. El resumen
criptográfico del proveedor remoto corresponde a la URL configurada.
OpenCode almacena una URL de agente de FreeLLMAPI en
`freellmapi-url-<sha256>.key` en el mismo directorio, con una referencia
en el JSON del proyecto. Esa URL es una credencial y la copia se guarda
también con `--no-save-key`. Con `--key-file`, la CLI lee el archivo que
usted indica y puede guardar una copia según `--no-save-key`.

La CLI toma la clave de `-k, --key <valor>` o de `--key-file`. Si faltan, usa la variable del proveedor (`OPENCODE_API_KEY` o `FREELLMAPI_API_KEY`), la clave guardada por una ejecución anterior o la entrada oculta de la terminal, en ese orden. En sistemas POSIX, los archivos de perfil de VS Code y Copilot CLI, las claves guardadas y las copias usan permisos restrictivos. Los dos archivos de OpenCode en el proyecto guardan solo la referencia a la clave y quedan legibles como el resto del proyecto. `doctor` muestra versiones, rutas y la presencia de archivos de clave, sin imprimir los valores. `list` muestra las integraciones y `key <provider>` imprime la clave guardada.

## OpenCode en un proyecto

Use `--targets opencode` o marque **OpenCode (current project)** con **Espacio** en el asistente. Ejecute el comando en la carpeta del proyecto o indique `--project-dir`. AgentModelKit escribe `.opencode/opencode.json` para **OpenCode 2** y registra los modelos administrados en `.opencode/agentmodelkit-models.json`. El archivo directo `opencode.json(c)` sigue disponible para sus ajustes. El kit lee JSON estricto: los comentarios o las comas finales en `.opencode/opencode.json` detienen la escritura. Los ajustes comentados pueden ir en `.opencode/opencode.jsonc`, que OpenCode combina con él.

Defina la variable del proveedor en el entorno que inicia OpenCode. Use `OPENCODE_API_KEY` para Console o `FREELLMAPI_API_KEY` para FreeLLMAPI. OpenCode 2 puede dejar un servicio en segundo plano, por ejemplo después de abrir la TUI, que conserva el entorno con el que arrancó. Si ya está en marcha sin la variable, ejecute `opencode service restart` en la terminal que la tiene o use `opencode run --standalone`. Con la clave en el entorno, `--no-save-key` evita crear una copia en `.key`. Si la CLI guarda o reutiliza un archivo de clave, la configuración puede apuntar a ese archivo privado. Para indicar un archivo existente, use `--key-file <archivo> --no-save-key`. Abra el proyecto en el cliente y seleccione en `/models` los modelos de los proveedores `AgentModelKit: …`. [Configuración por proyecto de OpenCode](https://opencode.ai/docs/config/#locations).

Volver a ejecutar `init` o `add` con el mismo endpoint conserva la referencia a la clave existente cuando la ejecución usa la referencia predeterminada de OpenCode. Indique `--key-file` de nuevo para cambiar el archivo.

Con una [URL de agente de FreeLLMAPI](PROVIDERS.es.md#freellmapi), OpenCode lee la URL de un archivo privado fuera del proyecto. VS Code y Copilot CLI usan la URL en sus archivos de perfil sin una clave aparte.

Para volver a su suscripción, use la conexión nativa del proveedor con
`/connect` y elija su modelo con `/models`. Para OpenCode Go, seleccione
**OpenCode** e inicie sesión con la cuenta del plan. El selector le permite
usar la suscripción durante la sesión y conservar los proveedores del
proyecto. Si cambió el valor predeterminado de `model`, restaure ese
campo en la capa de configuración que modificó.
[Conexiones nativas de OpenCode](https://opencode.ai/docs/providers) · [Selección de modelos](https://opencode.ai/docs/models).

## GitHub Copilot CLI

El registro BYOK utiliza `providers.json` en `COPILOT_HOME` o la ruta indicada en `COPILOT_PROVIDERS_CONFIG`. De forma predeterminada usa `~/.copilot/providers.json`. Inicie una sesión con `copilot` tras la configuración y elija el modelo dentro del grupo del proveedor con `/model`. También puede iniciar con `copilot --model "PROVEEDOR/MODELO"` usando el nombre y el ID del registro. [Configuración de modelos en Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-llm-models).

El formato de proveedores con nombre lee `apiKey` del JSON. Las claves guardadas por la versión preliminar en `<COPILOT_HOME>/<proveedor>.key` siguen disponibles para migración. Al actualizar un proveedor, AgentModelKit escribe su `apiKey` estática. `--no-save-key` controla la copia en `.key`. Trate tanto el archivo de configuración como sus copias como credenciales. [Referencia oficial del registro BYOK](https://docs.github.com/es/copilot/reference/copilot-cli-reference/cli-config-dir-reference#providersjson).

Use `--default-model` para establecer un modelo predeterminado en `settings.json` de Copilot. La CLI valida que esté entre las opciones seleccionadas en la operación. Si se elimina un modelo predeterminado con proveedor indicado, AgentModelKit borra la selección para que Copilot utilice sus valores predeterminados.

Para volver a su suscripción de GitHub, use `/model` y seleccione un modelo
de GitHub. Para cambiar el valor predeterminado, use `/model --global`.
Puede conservar `providers.json` y los modelos BYOK registrados. Si la
sesión está desconectada, ejecute `/login` en Copilot CLI y confirme la
cuenta con la suscripción.
[Autenticación de Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli).

## VS Code

`chatLanguageModels.json` pertenece al perfil de VS Code. Configure `VSCODE_USER_DIR` para un perfil específico, VS Code Insiders o un directorio de datos separado. Las rutas que siguen corresponden a VS Code estable.

| Sistema | Directorio |
| --- | --- |
| Windows | `%APPDATA%\Code\User` o `%USERPROFILE%\AppData\Roaming\Code\User` si `APPDATA` no está definida |
| macOS | `~/Library/Application Support/Code/User` |
| Linux | `$XDG_CONFIG_HOME/Code/User` o `~/.config/Code/User` |

En VS Code Desktop, ejecute **Chat: Manage Language Models** desde la paleta de comandos y busque el grupo creado con **Custom Endpoint**. Use **Update API Key** en ese grupo si quiere guardar la clave en el almacén de secretos del editor. Abra el chat y seleccione el modelo. Si falta el grupo, ejecute **Developer: Reload Window** y compruebe que el perfil abierto es el que configuró. AgentModelKit conserva la referencia existente al añadir modelos. VS Code 1.148 no usa un valor literal de `apiKey` en el archivo para autenticar el endpoint. [Referencia oficial de Custom Endpoint](https://code.visualstudio.com/docs/agent-customization/model-providers#_add-a-custom-endpoint-model).

El archivo adyacente `chatLanguageModels.json.agentmodelkit.json` registra los modelos y endpoints generados por AgentModelKit. Consérvelo junto a la configuración. Al restaurar manualmente una copia de VS Code, restaure también el registro correspondiente cuando esté disponible.

El comando `add` del ejemplo utiliza el almacén de secretos del editor
para la clave de VS Code. Use **Update API Key** en el grupo. El asistente
puede guardar la clave en cabeceras del perfil privado. Para migrar un
perfil que ya tiene esas cabeceras, use **Update API Key** y sustituya el
valor literal de `requestHeaders`
por `Bearer ${apiKey}` en `Authorization` o por `${apiKey}` en `x-api-key`,
según la API. Las copias anteriores pueden contener la clave original. Mantenga privados el perfil y sus copias.
[Cabeceras de autenticación de VS Code](https://code.visualstudio.com/docs/agent-customization/model-providers#_custom-authentication-headers).

Al volver a aplicar la configuración del mismo endpoint, AgentModelKit conserva las cabeceras personalizadas. Si cambia el endpoint, configure esas cabeceras para la nueva dirección.

Para un perfil con nombre en VS Code estable, la carpeta es
`<directorio User>/profiles/<ID del perfil>/`. Abra el perfil deseado y
ejecute **Preferences: Open User Settings (JSON)** para localizar su
`settings.json`. Use `--vscode-path "/ruta/chatLanguageModels.json"` con
la ruta completa del archivo o configure `VSCODE_USER_DIR` con la
carpeta. Confirme el destino con `doctor` o `--dry-run` antes de instalar.
La configuración pertenece al perfil y queda fuera de la carpeta
`.vscode` del proyecto.
[Ubicaciones de la configuración por perfil](https://code.visualstudio.com/docs/configure/settings).

Para volver a su suscripción de GitHub, conserve el grupo **Custom
Endpoint** y elija un modelo de su cuenta de GitHub en el selector del
chat. Si usa perfiles distintos para BYOK y la suscripción, use
**Profiles: Switch Profile** y elija su perfil habitual. Con el comando
de VS Code disponible en el terminal, `code . --profile "NOMBRE_DEL_PERFIL"`
abre la carpeta actual con el perfil existente que indique. Si faltan
los modelos de GitHub, compruebe su cuenta en el menú **Accounts**.
[Perfiles de VS Code](https://code.visualstudio.com/docs/configure/profiles#_switch-profiles) · [Modelos en VS Code](https://code.visualstudio.com/docs/agent-customization/language-models).

## Copias de seguridad y simulación

Cierre los clientes afectados. En la carpeta del proyecto, ejecute `npx --yes @pathbit/agentmodelkit@latest restore` para ver qué cambiaría y añada `--apply` para escribirlo. El comando busca en el proyecto y los perfiles de usuario conocidos. Cuando el kit haya configurado varios clientes en una ejecución, la restauración sin filtros agrupa los archivos de esa ejecución que encuentre, incluidos los registros asociados. También puede retirar los archivos que creó la primera configuración.

```sh
npx --yes @pathbit/agentmodelkit@latest restore
npx --yes @pathbit/agentmodelkit@latest restore --apply
npx --yes @pathbit/agentmodelkit@latest restore vscode --apply
npx --yes @pathbit/agentmodelkit@latest restore "/ruta/chatLanguageModels.json-pbai4devs.bak" --apply
```

En VS Code, cierre las ventanas que usan el perfil antes de `restore vscode --apply`. El kit busca la última configuración en el perfil predeterminado y los perfiles con nombre que encuentra. Si usó un directorio personalizado, conserve el mismo `VSCODE_USER_DIR` para dirigir la búsqueda. La restauración comprueba los archivos escritos y las copias registradas, y VS Code sigue gestionando la clave en su almacén de secretos. `rollback vscode` muestra la última escritura del kit en el perfil y, con `--apply`, la deshace.

Cada archivo que `restore` sustituye queda guardado en una copia nueva, e indicarla deshace la restauración de ese cliente. Sin ruta, el comando solo elige copias que el kit registró o nombró. Con o sin el nombre de un cliente, deshace la última configuración registrada aunque una copia de `backup` sea más reciente. Indique una ruta local o URL `file://` para elegir una copia concreta, como esa. Un cliente con historial acepta las copias registradas en él, que restauran la configuración de esa revisión, y las de `backup`, que recuperan el archivo copiado. Si el kit escribió o sustituyó ese contenido, los demás archivos también vuelven al estado de ese momento. El comando no escribe sobre un archivo registrado que se editó fuera del kit. Sin historial, también sirve una `.bak` de la `0.0.3`. En una configuración registrada, volver a ejecutarlo sin ruta conserva el estado restaurado. Con el instalador de GitHub, consulte [instalación](INSTALL.es.md#instalador-de-github).

Antes de sustituir un archivo, AgentModelKit guarda una copia a su lado con el sufijo `-pbai4devs.bak`. Los cambios se registran en `<archivo>.agentmodelkit.restore.local.json`, sin la ruta de la carpeta, que se puede mover o copiar. En un repositorio Git, las copias y los registros entran en el `.gitignore` de su propia carpeta. Para un archivo independiente, `npx --yes @pathbit/agentmodelkit@latest backup "/ruta/archivo" --apply` guarda el original y registra su nombre en `<copia>.agentmodelkit.restore.local.json`. Los archivos relacionados requieren sus propias copias.

[Índice de documentación](README.es.md)
