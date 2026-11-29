# Contribuciones

[Português (Brasil)](CONTRIBUTING.md) · [English](CONTRIBUTING.en.md)

AgentModelKit es un proyecto de PathBit. Los cambios se incorporan a `main` después de su verificación.

## Entorno

Use [Node.js 18 o posterior](https://nodejs.org/es/download) con npm.
Clone el proyecto con Git y entre en el checkout antes de ejecutar las pruebas.

```console
git clone https://github.com/pathbit/AgentModelKit.git
cd AgentModelKit
npm run check
npm test
npm run test:package
```

El checkout usa módulos nativos de Node.js y se distribuye sin lockfile.
Ejecute las comprobaciones directamente después de clonar. Para consultar
la CLI local, ejecute `node src/agentmodelkit.mjs --help`.

`npm run check` valida la estructura y los catálogos, `npm test` ejecuta las
pruebas unitarias y de integración local y `npm run test:package` empaqueta
la CLI y ejecuta sus binarios con npm exec en una caché y perfiles temporales.
Las pruebas de integración usan fixtures y no necesitan credenciales reales.
Para previsualizar una actualización de fuentes externas de catálogo,
ejecute `npm run catalog:update -- --dry-run`.

Use `COPILOT_HOME`, `VSCODE_USER_DIR` y `AGENTMODELKIT_CATALOG_DIR` para
mantener las pruebas separadas de sus perfiles habituales.

Cuando cambie un proveedor o cliente, pruebe la configuración generada, su coexistencia con las entradas existentes y los errores de escritura o consulta al origen. Al actualizar los datos, regenérelos según [la guía de catálogos](data/README.es.md) y compruebe los IDs en [data/curation.json](data/curation.json).

Use inglés para el código fuente, los scripts, las pruebas y los mensajes de la terminal. Actualice en conjunto la documentación en portugués de Brasil, inglés y español. El Markdown sin sufijo corresponde al portugués brasileño predeterminado. Mantenga las traducciones en el mismo directorio con `.en.md` y `.es.md` y enlace al idioma correspondiente.

El mantenedor autoriza la creación de la etiqueta y la publicación según el [proceso de lanzamiento](docs/RELEASE.es.md).
