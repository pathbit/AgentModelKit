# Clientes con configuración manual

[Português (Brasil)](CLIENTS-MANUAL.pt-BR.md) · [English](CLIENTS-MANUAL.md)

La CLI de AgentModelKit configura OpenCode, VS Code y GitHub Copilot CLI. La [guía de clientes](CLIENTS.es.md) cubre esos tres. Los clientes de esta página se configuran a mano, con los mecanismos de cada uno. Su integración con la CLI está en la [hoja de ruta](ROADMAP.es.md). Los ejemplos usan una clave de OpenCode Console en `OPENCODE_API_KEY` y el modelo `claude-sonnet-5-5`.

## Codex CLI

El ejemplo cambia solo el TOML de usuario `~/.codex/config.toml` (`%USERPROFILE%\.codex\config.toml` en Windows nativo, o `config.toml` en `CODEX_HOME` si está definido). `OPENCODE_API_KEY` queda en el entorno del proceso. Combine las opciones de abajo con el contenido existente del archivo. `model` y `model_provider` van arriba, antes de las tablas TOML, y definen los valores predeterminados de las sesiones locales. [Configuración de Codex](https://learn.chatgpt.com/docs/config-file/config-reference).

```toml
model = "claude-sonnet-5-5"
model_provider = "opencode"

[model_providers.opencode]
name = "OpenCode Console"
base_url = "https://opencode.ai/inference/openai/v1"
env_key = "OPENCODE_API_KEY"
wire_api = "responses"
```

- Codex añade `/responses` a la URL base. Un proveedor alternativo debe implementar la Responses API con streaming y llamadas a herramientas.
- Para Go, use `https://opencode.ai/inference/go/openai/v1` con un modelo y una clave de un workspace con Go.
- Abra una sesión nueva con `codex` y compruebe el modelo en `/status`. `codex --model "ID_DEL_MODELO"` elige otro ID del mismo proveedor en la próxima ejecución. [OpenCode Console en Codex](https://opencode.ai/docs/console/harnesses/codex) · [Comandos de la sesión de Codex](https://learn.chatgpt.com/docs/cli/slash-commands).

Para volver a la cuenta de ChatGPT:

- Ejecute `codex login` y elija un modelo disponible en `/model`.
- En una ejecución, sin cambiar el TOML, use `codex -c 'model_provider="openai"' --model "OPENAI_MODEL_ID"`, con un modelo disponible para su cuenta.
- De forma permanente, restaure los valores anteriores de `model_provider` y `model` en el archivo de usuario. Mantenga la tabla del gateway para futuras sesiones.
- Una política de la organización puede fijar el proveedor. Con almacenamiento del inicio de sesión en archivo, el cliente gestiona `auth.json` en `CODEX_HOME`. Los demás modos usan el almacén del sistema operativo o la memoria de la sesión. [Autenticación de Codex](https://learn.chatgpt.com/docs/auth#credential-storage) · [Opciones de ejecución](https://learn.chatgpt.com/docs/developer-commands?surface=cli).

## Claude Code

El ejemplo configura el gateway por el entorno, durante la sesión, sin escribir en ningún archivo. Para guardar las opciones a mano, use el bloque `env` de `~/.claude/settings.json` (`%USERPROFILE%\.claude\settings.json` en Windows, o `settings.json` en `CLAUDE_CONFIG_DIR` si está definido).

Claude Code necesita la URL base del gateway Anthropic Messages y un token Bearer. Al pasar de una sesión autenticada en la cuenta de Claude a Console, cierre la sesión con `/logout` antes de redirigir las llamadas. [OpenCode Console en Claude Code](https://opencode.ai/docs/console/harnesses/claude-code).

```sh
# Bash o Zsh
ANTHROPIC_BASE_URL="https://opencode.ai/inference/anthropic" \
  ANTHROPIC_AUTH_TOKEN="$OPENCODE_API_KEY" \
  claude --model claude-sonnet-5-5
```

```powershell
# PowerShell, en una sesión de terminal dedicada
$env:ANTHROPIC_BASE_URL = "https://opencode.ai/inference/anthropic"
$env:ANTHROPIC_AUTH_TOKEN = $env:OPENCODE_API_KEY
claude --model claude-sonnet-5-5
```

- Claude Code añade `/v1/messages` a la URL base. Para Go, use `https://opencode.ai/inference/go/anthropic` con la clave y el modelo del plan.
- Para otro gateway de Messages, siga la cabecera que exija el proveedor. `ANTHROPIC_AUTH_TOKEN` envía `Authorization: Bearer` y `ANTHROPIC_API_KEY` envía `x-api-key`.
- Compruebe la URL y la autenticación en `/status` y el modelo en `/model`. [Configuración de gateways en Claude Code](https://code.claude.com/docs/en/llm-gateway-connect).

Para volver a la suscripción:

- Cierre la sesión que recibió el gateway e inicie `claude` en una terminal sin las variables de redirección. Si la terminal ya tenía valores antes del ejemplo, restáurelos.
- Si guardó el gateway en el archivo de usuario, revierta solo las opciones que añadió o restablezca los valores anteriores.
- Para usar la cuenta de Claude, ejecute `claude auth login` y elija el modelo en `/model`. Ejecute `claude auth login --claudeai` si el cliente pide iniciar sesión y compruebe el método en `/status`.
- El cliente gestiona el inicio de sesión en el Llavero de macOS o en `.credentials.json` en la carpeta de configuración de Claude, según la plataforma. [Ámbito de los archivos de Claude Code](https://code.claude.com/docs/en/settings) · [Autenticación](https://code.claude.com/docs/en/authentication#credential-management).

## Otros clientes de la hoja de ruta

### Google Antigravity

- En la App y en el IDE, use la cuenta de Google y el selector de modelos. Para volver al plan personal, cierre la sesión y entre con la cuenta de Google correcta. El inicio de sesión local se comparte entre superficies.
- La ruta documentada para un endpoint compatible con Gemini está en la CLI. Defina `"modelProvider": "gemini"` en `~/.gemini/antigravity-cli/settings.json` y proporcione `GEMINI_API_KEY` y, para un endpoint propio, `GOOGLE_GEMINI_BASE_URL` en el entorno. Para volver al inicio de sesión predeterminado de la CLI, restaure o quite solo `modelProvider` y reinicie.
- La integración Gemini Enterprise usa configuración administrada en la App, en la CLI y en las extensiones de IDE compatibles. El Antigravity IDE independiente queda fuera de esta integración. Los modelos de terceros que aparecen en el selector del IDE forman parte del catálogo de Google.

[Autenticación de Antigravity](https://antigravity.google/docs/install) · [Configuración de la CLI](https://antigravity.google/docs/settings?tab=cli#configuration-file-location) · [Antigravity Enterprise](https://antigravity.google/docs/enterprise).

### Cursor Desktop

La ruta **Settings > Models** configura **Use OpenAI API Key** y **Override OpenAI Base URL** para el usuario del editor. Para volver a la suscripción, desactive **Use OpenAI API Key** y elija un modelo de Cursor. Según el soporte de Cursor, la clave y la URL quedan guardadas, y las llamadas con URL personalizada salen de los servidores de Cursor. La investigación todavía debe confirmar la persistencia en el perfil en cada plataforma antes de elegir un archivo para automatizar. [Orientación del soporte de Cursor](https://forum.cursor.com/t/openai-byok-custom-base-url-hangs-on-windows-3-22-12-endpoint-works-in-other-clients/173471/6).

### Claude Desktop

En la pantalla de inicio de sesión, abra **Help > Troubleshooting > Enable Developer Mode** y después **Developer > Configure Third-Party Inference**. Tras introducir la configuración del proveedor, use **Apply Changes** y **Save & Restart**. La aplicación escribe `<id>.json` y `_meta.json` en la biblioteca local `configLibrary`:

- macOS `~/Library/Application Support/Claude-3p/configLibrary/`
- Windows `%LOCALAPPDATA%\Claude-3p\configLibrary\`
- Linux `~/.config/Claude-3p/configLibrary/`

Para volver al Claude estándar, elija iniciar sesión con la cuenta de Anthropic en la pantalla de inicio de sesión, si la política de la organización ofrece esa opción. Conserve la biblioteca y los archivos locales. Las claves pueden estar vinculadas a la cuenta del sistema operativo. `claude_desktop_config.json` configura servidores MCP locales, mientras que el enrutamiento del modelo 3P usa la biblioteca anterior. [Archivos de la configuración 3P](https://claude.com/docs/third-party/claude-desktop/configuration-format#where-claude-desktop-reads-configuration-on-a-device) · [Cambiar al Claude estándar](https://claude.com/docs/third-party/claude-desktop/installation#single-machine-setup).

### Codex en ChatGPT Desktop

En ejecución local, la aplicación lee el mismo `config.toml` del usuario que Codex CLI. La opción **Settings > Model Providers** permite elegir o añadir un proveedor cuando la política lo permite. Si usa una variable para la clave, debe estar disponible para el proceso de la aplicación. Para volver a la suscripción, seleccione el proveedor OpenAI en los ajustes, o restaure `model_provider` y `model` en el TOML, reinicie la aplicación e inicie una sesión local con su cuenta de ChatGPT. Conserve la tabla del gateway. La configuración del entorno Cloud sigue al workspace, y Windows nativo y WSL pueden leer carpetas de usuario distintas. [Gateway en la aplicación ChatGPT](https://learn.chatgpt.com/docs/enterprise/connect-to-a-gateway) · [Windows y WSL](https://learn.chatgpt.com/docs/windows/windows-app) · [Entornos de Codex](https://learn.chatgpt.com/docs/environments/modes).

### OpenCode Desktop

El servidor local carga `~/.config/opencode/opencode.json` o `~/.config/opencode/opencode.jsonc` como configuración de usuario y puede cargar la configuración del proyecto abierto. Para un proveedor destinado a todos los proyectos, configure el archivo de usuario. Para volver al plan en Desktop, elija en el selector el modelo del proveedor de la suscripción ya conectado y conserve las entradas del otro proveedor. Si cambió el `model` predeterminado, restaure el campo en la capa donde lo editó. [Archivos de OpenCode](https://opencode.ai/docs/config/#locations) · [Selector de Desktop](https://opencode.ai/docs/build/plugins/gui/#choose-the-model) · [Conexiones de suscripción](https://opencode.ai/docs/providers).

### MiMo Code CLI

- Los archivos de usuario `config.json`, `mimocode.json` y `mimocode.jsonc` se leen en ese orden en `$XDG_CONFIG_HOME/mimocode/` (por defecto `~/.config/mimocode/` en macOS y Linux). Un `MIMOCODE_HOME` propio coloca estos archivos en el subdirectorio `config/`. Para la configuración del proyecto, revise `mimocode.json(c)` en la raíz y en `.mimocode/`.
- Pase al comando [`backup`](CLIENTS.es.md#copias-de-seguridad-y-simulación) la ruta exacta de cada archivo que vaya a editar.
- El cliente guarda las credenciales nativas en `$XDG_DATA_HOME/mimocode/auth.json` o en `$MIMOCODE_HOME/data/auth.json`. Vuelva al MiMo Token Plan con `/connect`, seleccione **Xiaomi MiMo**, indique la clave del plan y use `/models` para elegir un modelo. `mimo --model "PROVIDER/MODEL"` cambia la selección de una ejecución sin reescribir el archivo.
- Para un gateway compatible con OpenAI, declare el proveedor en `provider` con `npm: "@ai-sdk/openai-compatible"`, `options.baseURL` y los IDs de `models`. Use una referencia de entorno para la clave, como `options.apiKey: "{env:GATEWAY_API_KEY}"`. Inicie la CLI con `MIMOCODE_MIMO_ONLY=false` en el entorno de la ejecución y seleccione `PROVIDER/MODEL`. La prueba del gateway local usa esta configuración.

[Archivos y credenciales de MiMo Code](https://mimo.xiaomi.com/mimocode/config-overrides) · [Configuración de proveedores](https://mimo.xiaomi.com/mimocode/config-files#provider) · [Conectar y seleccionar modelos](https://mimo.xiaomi.com/mimocode/models-provider).

### MiMo Code Desktop

Xiaomi confirma la aplicación Desktop. La carpeta del perfil y el procedimiento nativo para volver al plan todavía necesitan verificación en esta superficie. Si identificó un archivo de configuración de Desktop que vaya a editar, pase su ruta al comando [`backup`](CLIENTS.es.md#copias-de-seguridad-y-simulación). [MiMo Code Desktop](https://mimo.xiaomi.com/mimocode/start).

## Retomar sesiones y artefactos al cambiar de proveedor

Si el historial desaparece después de reiniciar, abra el mismo proyecto con la cuenta y el perfil de origen. El gateway enruta la inferencia. La disponibilidad del historial, las secciones, los artefactos y las funciones de la suscripción depende del cliente y de dónde se guardó el trabajo. Los comandos `restore` y `rollback` de AgentModelKit actúan solo sobre archivos de configuración de modelos.

- **Codex en ChatGPT Desktop y CLI.** Abra la sesión local guardada en el entorno original. En la CLI, use `codex resume <ID>`. Si hay incompatibilidad de proveedor, seleccione el proveedor guardado e inténtelo de nuevo. Para continuar con otro proveedor, Codex App Server permite ampliar la búsqueda por proveedor con `thread/list` y `modelProviders: []` y crear otra conversación a partir del historial con `thread/fork`. Use `thread/section/move` para asignar la conversación nueva a una sección existente. Revise el historial antes de enviarlo a un gateway. Para conservar las funciones de la cuenta que correspondan en un workspace administrado, OpenAI documenta el inicio de sesión en ChatGPT junto a un gateway aprobado por la organización. Las funciones disponibles dependen de la configuración del workspace. [Sesiones y secciones en Codex](https://learn.chatgpt.com/docs/app-server) · [Comandos de Codex](https://learn.chatgpt.com/docs/developer-commands?surface=cli) · [Gateway con inicio de sesión en ChatGPT](https://learn.chatgpt.com/docs/enterprise/connect-to-a-gateway#enable-chatgpt-sign-in-recommended).
- **Claude Desktop.** Para acceder al trabajo de la suscripción, inicie sesión en la cuenta y el workspace originales. Para llevar trabajo al modo de terceros, use **Settings > Import & export > Import…** si el administrador habilitó el asistente y la política permite importar desde la cuenta de origen. El asistente importa los chats y proyectos que cumplen los requisitos. La versión final de un artefacto puede llegar como archivo, con límite de tamaño. La exportación individual deja fuera los archivos subidos. Guarde los adjuntos originales y use **Export** o **Download** para las versiones de los artefactos que quiera conservar. [Asistente de importación](https://claude.com/docs/third-party/claude-desktop/import) · [Qué incluye la migración](https://support.claude.com/en/articles/18426225-move-from-claude-enterprise-to-claude-desktop-on-a-cloud-provider) · [Exportación de la cuenta](https://support.claude.com/en/articles/9450526-export-your-claude-data) · [Exportación de artefactos](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them).
- **OpenCode Desktop y CLI.** Vuelva a abrir el proyecto en el mismo servidor para retomar la sesión. Para trasladar una sesión entre instalaciones, ejecute `opencode session list` y cambie el ID del ejemplo por el suyo. Exporte a una carpeta privada, con un nombre de archivo nuevo, como en `opencode session export ses_4f2a1c > sesion.json`. Para una copia reducida, añada `--sanitize` antes de `>`. La opción oculta títulos, mensajes, datos de archivos, rutas y metadatos. Revise el resultado e impórtelo en el destino con `opencode session import sesion.json --directory /ruta/al/proyecto`. Lleve los archivos del proyecto por separado. [Comandos de sesión de OpenCode](https://opencode.ai/docs/cli/commands/#session) · [Referencia de la API de exportación](https://opencode.ai/docs/api).

Entre clientes, guarde los archivos de salida y un resumen breve con la rama, el último commit, las decisiones y el siguiente paso en el workspace autorizado del proyecto. Abra la misma carpeta al retomar. Guarde en privado las exportaciones completas de conversaciones y comparta con el nuevo proveedor solo el contexto necesario.

[Índice de la documentación](README.es.md)
