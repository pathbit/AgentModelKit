# Clientes

[Português (Brasil)](CLIENTS.md) · [English](CLIENTS.en.md)

## Elija el cliente

| Cliente | Cómo configurarlo | Dónde verificar el modelo |
| --- | --- | --- |
| [VS Code Desktop](#vs-code) | AgentModelKit con `--targets vscode` | Selector del chat del editor |
| [GitHub Copilot CLI](#github-copilot-cli) | AgentModelKit con `--targets copilot-cli` | `/model` |
| [Codex CLI](#codex-cli) | Configuración nativa en `~/.codex/config.toml` | `/status` |
| [Claude Code](#claude-code) | Variables de entorno de la sesión | `/status` y `/model` |
| [OpenCode](#opencode-en-un-proyecto) | AgentModelKit con `--targets opencode` | `/models` |

Con el cliente instalado, use una clave de OpenCode Console para seguir el
ejemplo de pago por uso. Defina `OPENCODE_API_KEY` en el terminal desde el
que ejecutará los comandos. Para los tres destinos de AgentModelKit,
ejecute el comando en la carpeta del proyecto y deje en `--targets`
los clientes que quiera configurar.

```sh
npx --yes @pathbit/agentmodelkit add --providers opencode --tiers payg --models claude-sonnet-5-5 --targets vscode,copilot-cli,opencode --no-save-key --dry-run
```

Compruebe las rutas en la simulación y repita el comando sin `--dry-run`
para guardar los cambios. Después de seleccionar el modelo en el cliente,
envíe un mensaje breve para comprobar que el proveedor responde. La
solicitud puede consumir créditos.
[Acceso y protocolos de OpenCode Console](https://opencode.ai/docs/console/harnesses/).

## Archivos de la instalación

AgentModelKit escribe los destinos seleccionados. Los flujos nativos de
Codex y Claude Code son manuales y usan la configuración de cada cliente.

| Cliente | Archivos de modelos y alcance |
| --- | --- |
| VS Code Desktop | `chatLanguageModels.json` y `chatLanguageModels.json.agentmodelkit.json` en el perfil de usuario. Una ejecución que modifica estos archivos registra la operación en `chatLanguageModels.json.agentmodelkit.rollback.json`. El editor administra su almacén de secretos. |
| GitHub Copilot CLI | `providers.json` en `COPILOT_HOME` (`~/.copilot` por defecto), o el archivo que indica `COPILOT_PROVIDERS_CONFIG`. `settings.json` en `COPILOT_HOME` cambia al usar `--default-model` o cuando una eliminación borra una selección predeterminada que coincide. |
| OpenCode CLI | `.opencode/opencode.json` y `.opencode/agentmodelkit-models.json`, relativos a la carpeta del proyecto o a `--project-dir`. |
| Codex CLI | El ejemplo manual solo modifica el TOML de usuario `~/.codex/config.toml` (`%USERPROFILE%\.codex\config.toml` en Windows nativo, o `config.toml` en `CODEX_HOME` si está definido). `OPENCODE_API_KEY` permanece en el entorno del proceso. |
| Claude Code CLI | El ejemplo con variables de entorno configura la puerta de enlace durante la sesión sin guardar sus opciones en disco. Para persistirlas manualmente, use el bloque `env` en `~/.claude/settings.json` (`%USERPROFILE%\.claude\settings.json` en Windows, o `settings.json` en `CLAUDE_CONFIG_DIR` si está definido). |

Cuando AgentModelKit guarda una clave separada, escribe en `COPILOT_HOME`
`opencode.key`, `freellmapi.key`, `freellmapi-remote-<sha256>.key` o
`<ID_DEL_PROVEEDOR>.key` para un proveedor personalizado. El resumen
criptográfico del proveedor remoto corresponde a la URL configurada.
OpenCode almacena una URL de agente de FreeLLMAPI en
`freellmapi-url-<sha256>.key` en el mismo directorio, con una referencia
en el JSON del proyecto. Esa URL es una credencial y la copia se guarda
también con `--no-save-key`. Con `--key-file`, la CLI lee el archivo que
usted indica y puede guardar una copia según `--no-save-key`.

## OpenCode en un proyecto

Use `--targets opencode` o marque **OpenCode (current project)** con **Espacio** en el asistente. Ejecute el comando en la carpeta del proyecto o indique `--project-dir`. AgentModelKit escribe `.opencode/opencode.json` para **OpenCode 2** y registra los modelos administrados en `.opencode/agentmodelkit-models.json`. El archivo directo `opencode.json(c)` sigue disponible para sus ajustes.

Defina la variable del proveedor en el entorno que inicia OpenCode. Use `OPENCODE_API_KEY` para Console o `FREELLMAPI_API_KEY` para FreeLLMAPI. Con la clave en el entorno, `--no-save-key` evita crear una copia en `.key`. Si la CLI guarda o reutiliza un archivo de clave, la configuración puede apuntar a ese archivo privado. Para indicar un archivo existente, use `--key-file <archivo> --no-save-key`. Abra el proyecto en el cliente y seleccione los modelos en `/models`. [Configuración por proyecto de OpenCode](https://opencode.ai/docs/config/#locations).

En la rama `main`, volver a ejecutar `init` o `add` con el mismo endpoint conserva la referencia a la clave existente cuando la ejecución usa la referencia predeterminada de OpenCode. Indique `--key-file` de nuevo para cambiar el archivo.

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
según la API. Las copias anteriores pueden contener la clave original.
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

### Restaurar los archivos de un perfil de VS Code

Cierre las ventanas de VS Code que usan el perfil y ejecute
`agentmodelkit restore vscode`. El kit busca la última configuración de
VS Code en el perfil predeterminado y los perfiles con nombre que
encuentra. Si usó un directorio personalizado, conserve el mismo
`VSCODE_USER_DIR` para dirigir la búsqueda.

La restauración comprueba los archivos escritos y las copias registradas.
VS Code gestiona la clave en su almacén de secretos. Para volver a la
suscripción, seleccione un modelo de su cuenta.
[Más opciones de restauración](#copias-de-seguridad-y-simulación).

## Codex CLI

Para usar su cuenta de ChatGPT, ejecute `codex login` y elija un modelo
disponible en `/model`. Si vuelve de un proveedor personalizado,
restaure el proveedor y el modelo de OpenAI en la configuración de usuario.
Para conectar Codex a OpenCode Console, mantenga
`OPENCODE_API_KEY` en el entorno e incorpore estos ajustes al contenido
existente de `~/.codex/config.toml`. Escriba `model` y `model_provider`
antes de las tablas TOML para definir los valores predeterminados de las
sesiones locales. Declare el proveedor en el archivo de usuario.
[Configuración de Codex](https://learn.chatgpt.com/docs/config-file/config-reference).

```toml
model = "claude-sonnet-5-5"
model_provider = "opencode"

[model_providers.opencode]
name = "OpenCode Console"
base_url = "https://opencode.ai/inference/openai/v1"
env_key = "OPENCODE_API_KEY"
wire_api = "responses"
```

Codex añade `/responses` a la URL base. Un proveedor alternativo debe
implementar la API Responses con streaming y llamadas a herramientas.
Para Go, use `https://opencode.ai/inference/go/openai/v1` con un modelo y
una clave de un espacio de trabajo con Go. Abra una sesión con `codex` y
compruebe el modelo en `/status`. Use `codex --model "ID_DEL_MODELO"` para
elegir otro ID del mismo proveedor en la siguiente ejecución.
[OpenCode Console en Codex](https://opencode.ai/docs/console/harnesses/codex) · [Comandos de sesión de Codex](https://learn.chatgpt.com/docs/cli/slash-commands).

Para usar el proveedor OpenAI durante una sola ejecución sin editar el
TOML, use `codex -c 'model_provider="openai"' --model "OPENAI_MODEL_ID"`
y sustituya el ID por un modelo disponible para su cuenta. Use
`codex login` si necesita autenticarse. Para volver de forma persistente,
restaure los valores anteriores de `model_provider` y `model` en el
archivo de usuario. Conserve la tabla de la puerta de enlace para futuras
sesiones. Una política de su organización puede fijar el proveedor.
Con almacenamiento de credenciales en archivo, Codex administra
`auth.json` en `CODEX_HOME`. Otros modos usan el almacén del sistema
operativo o la memoria de la sesión.
[Autenticación de Codex](https://learn.chatgpt.com/docs/auth#credential-storage) · [Opciones de ejecución](https://learn.chatgpt.com/docs/developer-commands?surface=cli).

## Claude Code

Para usar su cuenta de Claude, ejecute `claude auth login` y seleccione el
modelo en `/model`. Para usar OpenCode Console, Claude Code necesita la
URL base de la puerta de enlace de Anthropic Messages y un token Bearer.
Al pasar de una cuenta de Claude a Console, siga la indicación del
proveedor de cerrar sesión con `/logout` antes de redirigir las solicitudes.
[OpenCode Console en Claude Code](https://opencode.ai/docs/console/harnesses/claude-code).

En Bash o Zsh, use la clave existente para iniciar una sesión en Console.

```sh
ANTHROPIC_BASE_URL="https://opencode.ai/inference/anthropic" \
  ANTHROPIC_AUTH_TOKEN="$OPENCODE_API_KEY" \
  claude --model claude-sonnet-5-5
```

En PowerShell, configure las variables en una sesión de terminal dedicada.

```powershell
$env:ANTHROPIC_BASE_URL = "https://opencode.ai/inference/anthropic"
$env:ANTHROPIC_AUTH_TOKEN = $env:OPENCODE_API_KEY
claude --model claude-sonnet-5-5
```

Claude Code añade `/v1/messages` a la URL base. Para Go, use
`https://opencode.ai/inference/go/anthropic` con la clave y el modelo del
plan. Para otra puerta de enlace de Messages, use la cabecera requerida por
el proveedor. `ANTHROPIC_AUTH_TOKEN` envía `Authorization: Bearer` y
`ANTHROPIC_API_KEY` envía `x-api-key`. Verifique la URL y la autenticación
en `/status` y el modelo en `/model`.
[Configuración de puertas de enlace en Claude Code](https://code.claude.com/docs/en/llm-gateway-connect).

Para volver a su suscripción, cierre la sesión de la puerta de enlace e
inicie `claude` en un terminal sin las variables de redirección. Si el
terminal ya tenía valores antes del ejemplo, restáurelos. Si guardó la
puerta de enlace en el archivo de usuario, revierta las opciones que
añadió o restaure sus valores anteriores. Ejecute
`claude auth login --claudeai` si el cliente solicita iniciar sesión y
compruebe el método de inicio en `/status`. Claude Code administra la
sesión en el llavero de macOS o en `.credentials.json`, dentro de la
carpeta de configuración de Claude, según la plataforma.
[Alcance de los archivos de Claude Code](https://code.claude.com/docs/en/settings) · [Autenticación](https://code.claude.com/docs/en/authentication#credential-management).

## Otros clientes de la hoja de ruta

Estas rutas usan la configuración nativa de cada cliente. La integración
con AgentModelKit está en la [hoja de ruta](ROADMAP.es.md).

### Google Antigravity

En la App y el IDE, use su cuenta de Google y el selector de modelos.
Para volver a su plan personal, cierre sesión y vuelva a iniciar sesión
con la cuenta de Google correcta. El inicio de sesión local se comparte
entre las interfaces. La ruta documentada para un endpoint compatible
con Gemini es la de la CLI. Defina `"modelProvider": "gemini"` en
`~/.gemini/antigravity-cli/settings.json` y proporcione `GEMINI_API_KEY` y,
para un endpoint propio, `GOOGLE_GEMINI_BASE_URL` en el entorno. Para
volver al inicio de sesión predeterminado de la CLI, restaure o quite solo
`modelProvider` y reinicie. La integración con Gemini Enterprise usa
configuración administrada en la App, la CLI y las extensiones de IDE
compatibles. El Antigravity IDE independiente queda fuera de esa
integración. Los modelos de terceros en el selector del IDE forman
parte del catálogo de Google.
[Autenticación de Antigravity](https://antigravity.google/docs/install) · [Configuración de la CLI](https://antigravity.google/docs/settings?tab=cli#configuration-file-location) · [Antigravity Enterprise](https://antigravity.google/docs/enterprise).

### Cursor Desktop

Use **Settings > Models** para configurar **Use OpenAI API Key** y
**Override OpenAI Base URL** en el usuario del editor. Para volver a la
suscripción, desactive **Use OpenAI API Key** y elija un modelo de Cursor.
Según el soporte de Cursor, la clave y la URL se conservan y las
solicitudes con la URL personalizada salen de sus servidores. Queda por
verificar dónde persiste la configuración del perfil en cada plataforma
antes de elegir un archivo para automatizar.
[Orientación del soporte de Cursor](https://forum.cursor.com/t/openai-byok-custom-base-url-hangs-on-windows-3-22-12-endpoint-works-in-other-clients/173471/6).

### Claude Desktop

En la pantalla de inicio, abra **Help > Troubleshooting > Enable Developer
Mode** y luego **Developer > Configure Third-Party Inference**. Después
de introducir la configuración del proveedor, use **Apply Changes** y
**Save & Restart**. La app escribe `<id>.json` y `_meta.json` en los siguientes
directorios de la biblioteca local `configLibrary`.

- macOS `~/Library/Application Support/Claude-3p/configLibrary/`
- Windows `%LOCALAPPDATA%\Claude-3p\configLibrary\`
- Linux `~/.config/Claude-3p/configLibrary/`

Para volver a Claude estándar, elija iniciar sesión con Anthropic en la
pantalla de inicio si su organización ofrece esa opción. Conserve la
biblioteca y los archivos locales. Las claves pueden estar vinculadas al
usuario del sistema operativo. `claude_desktop_config.json` configura los
servidores MCP locales. Los modelos externos usan la biblioteca anterior.
[Archivos de configuración de terceros](https://claude.com/docs/third-party/claude-desktop/configuration-format#where-claude-desktop-reads-configuration-on-a-device) · [Cambio a Claude estándar](https://claude.com/docs/third-party/claude-desktop/installation#single-machine-setup).

### Codex en ChatGPT Desktop

En ejecución local, la app lee el mismo `config.toml` de usuario que
Codex CLI. Use **Settings > Model Providers** para elegir o añadir un
proveedor cuando la política lo permita. Si usa una variable para la
clave, debe estar disponible al proceso de la app. Para volver a la
suscripción, seleccione OpenAI en los ajustes o restaure `model_provider`
y `model` en el TOML, reinicie la app e inicie una sesión local con su
cuenta de ChatGPT. Conserve la tabla de la puerta de enlace. La
configuración Cloud depende del espacio de trabajo. Windows nativo y
WSL pueden usar carpetas de usuario distintas.
[Puertas de enlace en la app de ChatGPT](https://learn.chatgpt.com/docs/enterprise/connect-to-a-gateway) · [Windows y WSL](https://learn.chatgpt.com/docs/windows/windows-app) · [Entornos de Codex](https://learn.chatgpt.com/docs/environments/modes).

### OpenCode Desktop

El servidor local carga `~/.config/opencode/opencode.json` o
`~/.config/opencode/opencode.jsonc` como configuración de usuario y
también puede cargar la del proyecto abierto. Use el archivo de usuario
para un proveedor disponible en todos los proyectos. Para volver al
plan, elija en el selector de la app un modelo del proveedor de la
suscripción que ya está conectado y conserve las entradas del otro
proveedor. Si cambió el valor predeterminado de `model`, restaure ese
campo en la capa que modificó.
[Archivos de OpenCode](https://opencode.ai/docs/config/#locations) · [Selector en Desktop](https://opencode.ai/docs/build/plugins/gui/#choose-the-model) · [Conexiones de suscripción](https://opencode.ai/docs/providers).

### MiMo Code CLI

La CLI lee los archivos de usuario `config.json`, `mimocode.json` y
`mimocode.jsonc`, en ese orden, desde `$XDG_CONFIG_HOME/mimocode/`
(`~/.config/mimocode/` por defecto en macOS y Linux). Con
`MIMOCODE_HOME` personalizado, usa el subdirectorio `config/`. En un
proyecto, compruebe si hay un `mimocode.json(c)` en la raíz o en
`.mimocode/`. Pase a [`backup`](#copias-de-seguridad-y-simulación)
la ruta exacta de cada archivo que vaya a editar. El cliente almacena
las credenciales nativas en
`$XDG_DATA_HOME/mimocode/auth.json` o en `$MIMOCODE_HOME/data/auth.json`.
Para volver al MiMo Token Plan, use `/connect`, seleccione **Xiaomi MiMo**,
introduzca la clave del plan y elija un modelo con `/models`. `mimo --model "PROVIDER/MODEL"`
cambia la selección de una sola ejecución sin volver a escribir el
archivo.

Para un gateway compatible con OpenAI, declare una entrada en
`provider` con `npm: "@ai-sdk/openai-compatible"`, `options.baseURL`
y los IDs en `models`. Use una referencia de entorno para la clave,
como `options.apiKey: "{env:GATEWAY_API_KEY}"`. Inicie la CLI con
`MIMOCODE_MIMO_ONLY=false` en el entorno de esa ejecución y seleccione
`PROVIDER/MODEL`. La prueba del gateway local usa esta configuración.
[Archivos y credenciales de MiMo Code](https://mimo.xiaomi.com/mimocode/config-overrides) · [Configuración de proveedores](https://mimo.xiaomi.com/mimocode/config-files#provider) · [Conexión y selección de modelos](https://mimo.xiaomi.com/mimocode/models-provider).

### MiMo Code Desktop

Xiaomi confirma la app Desktop. Su carpeta de perfil y los pasos
nativos para volver al plan siguen pendientes de verificación.
Si ha identificado el archivo de configuración de Desktop que va a
editar, pase su ruta exacta a [`backup`](#copias-de-seguridad-y-simulación).
[MiMo Code Desktop](https://mimo.xiaomi.com/mimocode/start).

## Reanudar sesiones y recuperar artefactos al cambiar de proveedor

Si el historial desaparece después de reiniciar, abra el mismo
proyecto con la cuenta y el perfil originales. El
gateway enruta la inferencia. El acceso al historial, las secciones,
los artefactos y las funciones de la suscripción depende del cliente
y de dónde se guardó el trabajo. La reversión descrita en esta guía
solo se aplica a la configuración de modelos de VS Code.

- **Codex en ChatGPT Desktop y CLI.** Abra la sesión local guardada
  en su entorno original. En la CLI, use `codex resume <ID>`. Si
  aparece una incompatibilidad de proveedor, seleccione el proveedor
  guardado y vuelva a intentarlo. Para continuar con otro proveedor,
  Codex App Server permite ampliar el filtro con `thread/list` y
  `modelProviders: []` y crear otra conversación a partir del
  historial con `thread/fork`. Use `thread/section/move` para
  asignarla a una sección existente. Revise el historial antes de
  enviarlo al gateway. Para conservar funciones elegibles de la
  cuenta en un espacio administrado, OpenAI documenta el inicio de
  sesión de ChatGPT con un gateway aprobado por la organización.
  Las funciones disponibles dependen de la configuración del espacio.
  [Sesiones y secciones de Codex](https://learn.chatgpt.com/docs/app-server) · [Comandos de Codex](https://learn.chatgpt.com/docs/developer-commands?surface=cli) · [Gateway con inicio de sesión de ChatGPT](https://learn.chatgpt.com/docs/enterprise/connect-to-a-gateway#enable-chatgpt-sign-in-recommended).
- **Claude Desktop.** Para acceder al trabajo de su suscripción,
  entre en la cuenta y el espacio originales. Para llevar trabajo al
  modo de terceros, use **Settings > Import & export > Import…** si
  el administrador habilitó el asistente y la política permite
  importar desde la cuenta de origen. El asistente importa
  conversaciones y proyectos elegibles. La última versión de un
  artefacto puede llegar como archivo, con un límite de tamaño.
  La exportación individual excluye los archivos subidos.
  Guarde los adjuntos originales por separado y use **Export** o
  **Download** para conservar las versiones de los artefactos.
  [Asistente de importación](https://claude.com/docs/third-party/claude-desktop/import) · [Alcance de la migración](https://support.claude.com/en/articles/18426225-move-from-claude-enterprise-to-claude-desktop-on-a-cloud-provider) · [Exportación de la cuenta](https://support.claude.com/en/articles/9450526-export-your-claude-data) · [Exportación de artefactos](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them).
- **OpenCode Desktop y CLI.** Vuelva a abrir el proyecto en el mismo
  servidor para reanudar la sesión. Para transferir una sesión entre
  instalaciones, ejecute `opencode session list` y sustituya el ID
  de ejemplo por el de su sesión. Use una carpeta privada y un nombre
  nuevo, como en `opencode session export ses_4f2a1c > sesion.json`.
  Para obtener una copia reducida, añada `--sanitize` antes de `>`.
  La opción oculta títulos, mensajes, datos de archivos, rutas y
  metadatos. Revise el resultado e impórtelo en el destino con
  `opencode session import sesion.json --directory /ruta/al/proyecto`.
  Transfiera los archivos del proyecto por separado.
  [Comandos de sesión de OpenCode](https://opencode.ai/docs/cli/commands/#session) · [Referencia de la API de exportación](https://opencode.ai/docs/api).

Al cambiar de cliente, guarde los archivos de salida y un resumen
breve con la rama, el último commit, las decisiones y el próximo
paso en el espacio autorizado del proyecto. Abra la misma carpeta
cuando reanude el trabajo. Guarde las exportaciones completas de
conversaciones en privado y comparta solo el contexto necesario con
el nuevo proveedor.

## Copias de seguridad y simulación

Cierre los clientes afectados. En la carpeta del proyecto, ejecute
`agentmodelkit restore`. El comando busca en el proyecto y los perfiles
de usuario conocidos. Cuando el kit haya configurado varios clientes en
una ejecución, la restauración sin filtros agrupa los archivos de esa
ejecución que encuentre, incluidos los registros asociados. También puede
retirar los archivos que creó la primera configuración.

```sh
agentmodelkit restore
agentmodelkit restore --dry-run
agentmodelkit restore vscode
agentmodelkit restore "/ruta/chatLanguageModels.json-pbai4devs.bak"
```

Use `restore` para aplicar directamente. Indique una ruta local o URL
`file://` para elegir una copia concreta. Para una copia registrada, el
comando restaura la configuración de esa revisión y comprueba los cambios
posteriores antes de escribir. En una configuración registrada, volver a
ejecutarlo sin ruta conserva el estado restaurado. Con los instaladores de GitHub, use
`bash install.sh restore` o `powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\install.ps1 restore`.

Los cambios escritos por AgentModelKit crean copias junto al archivo con
el sufijo `-pbai4devs.bak`. El archivo
`<archivo>.agentmodelkit.restore.local.json` registra los cambios de
configuración. La restauración conserva las copias. Para un archivo
independiente, puede guardar el original con
`agentmodelkit backup "/ruta/archivo" --apply`. El nombre original se
registra en `<copia>.agentmodelkit.restore.local.json`. Al restaurar una
copia independiente, `restore` sustituye el contenido actual. Use
`--dry-run` para comprobar el archivo seleccionado. Los archivos
relacionados requieren sus propias copias. Excluya de Git las copias y los
comprobantes locales.

[Índice de documentación](README.es.md)
