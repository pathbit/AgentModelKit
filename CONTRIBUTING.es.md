# Contribuciones

[Português (Brasil)](CONTRIBUTING.pt-BR.md) · [English](CONTRIBUTING.md)

AgentModelKit es un proyecto de PathBit. Los cambios entran en `main` después de verificarse.

## Entorno

Use [Node.js 18 o posterior](https://nodejs.org/es/download) con npm.
Clone el proyecto con Git y entre en el checkout para probar.

```console
git clone https://github.com/pathbit/AgentModelKit.git
cd AgentModelKit
npm run check
npm test
npm run test:package
```

El checkout usa módulos nativos de Node.js y no tiene lockfile. Ejecute las
comprobaciones justo después de clonar. Para probar solo un cambio en la CLI,
use `node src/agentmodelkit.mjs --help` o `npm run cli -- --help`.

`npm run check` comprueba la estructura y los catálogos, `npm test` ejecuta las
pruebas unitarias y de integración locales y `npm run test:package` empaqueta
la CLI y ejecuta sus binarios con npm exec en una caché y unos perfiles
temporales. Las pruebas de integración usan servidores HTTP de prueba y
perfiles y claves ficticios temporales, sin credenciales reales. CI ejecuta
las comprobaciones en Windows, macOS y Linux. Para previsualizar las fuentes
externas de catálogo, ejecute `npm run catalog:update -- --dry-run`.

En macOS con los clientes instalados, `npm run test:gateways` añade las
pruebas de inferencia con un gateway local sintético. Cubren el Custom
Endpoint de VS Code Desktop, los motores de Codex y OpenCode, el protocolo de
Claude Code y un proveedor externo de MiMo Code CLI, con perfiles
desechables y claves ficticias.

Use `COPILOT_HOME`, `VSCODE_USER_DIR` y `AGENTMODELKIT_CATALOG_DIR` para
separar los experimentos de sus perfiles habituales.

Al cambiar un proveedor o un cliente, pruebe la configuración generada, su convivencia con las entradas existentes y los fallos de escritura o de consulta al origen. Al actualizar los datos, regenérelos según [data/README.es.md](data/README.es.md) y compruebe los IDs en [data/curation.json](data/curation.json).

Use inglés para el código fuente, los scripts, las pruebas y los mensajes de la terminal. Todo documento existe en inglés (sin sufijo), portugués de Brasil (`.pt-BR.md`) y español (`.es.md`), en la misma carpeta, con el selector de idioma en la primera línea bajo el título. Actualice los tres a la vez y apunte los enlaces al mismo idioma. `npm run check` rechaza el portugués fuera de las traducciones y un documento sin ellas.

Envíe el pull request desde su fork a `main` y revise las pruebas de CI antes de pedir revisión. El mantenedor autoriza la etiqueta y la publicación según el [proceso de publicación](docs/RELEASE.es.md).

## AgentDevKit

PathBit mantiene el proyecto junto con [AgentDevKit](https://github.com/pathbit/AgentDevKit). La [carpeta compartida](https://github.com/pathbit/AgentModelKit/blob/main/.pbai4devs/README.md) reúne sus recursos.

El archivo [.pbai4devs/project.json](https://github.com/pathbit/AgentModelKit/blob/main/.pbai4devs/project.json) registra el idioma portugués y el cliente Codex. Con [Node.js 24 LTS o posterior](https://nodejs.org/es/download), ejecute en la raíz del clon:

```console
node .pbai4devs/scripts/sincronizar-agentes/SCRIPT.mjs
node .pbai4devs/scripts/sincronizar-agentes/SCRIPT.mjs --check
```

La sincronización vuelve a crear `AGENTS.md`, `.agents/` y `.codex/` en el checkout. Git ignora esos archivos. Las referencias locales de Copilot en `.github` también quedan ignoradas, y la infraestructura de GitHub sigue versionada. Para cambiar la selección compartida, revise el manifiesto y sincronice de nuevo.
