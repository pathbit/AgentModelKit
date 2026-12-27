# Publicación

[Português (Brasil)](RELEASE.pt-BR.md) · [English](RELEASE.md)

El paquete de este proyecto es `@pathbit/agentmodelkit`. Tiene su propio ciclo de versiones, con el código en la rama `main` y las publicaciones por etiqueta. El flujo valida el código, prueba el tarball con npm exec y publica el mismo archivo en npmjs, GitHub Packages y GitHub Release.

Cómo ejecutar el paquete publicado, por versión fija, tarball de GitHub Release o GitHub Packages: [instalación](INSTALL.es.md).

## Antes de publicar

1. Mantenga los cambios de código en `main` y confirme la matriz de CI del commit candidato.
2. Actualice la versión fija en los ejemplos de `docs/INSTALL.md`, `.pt-BR.md` y `.es.md`. Ejecute `npm run check`, `npm test` y `npm run test:package`, que comprueba esos ejemplos. Pruebe la versión local con las versiones de los clientes que quiera admitir.
3. En el mismo commit que sube la versión, quite de las guías las marcas de funciones aún no publicadas, como "a partir de la próxima versión" y "En la rama `main`", en `README.md` y `docs/CLIENTS.md`, en los tres idiomas. En `CHANGELOG.md` y sus traducciones, ponga el número de versión a la entrada que todavía no lo tiene. Ninguna comprobación automática cubre este paso, y el README va dentro del paquete.
4. Pida la aprobación explícita del mantenedor antes de integrar un aumento de versión en `package.json`. CI debe aprobar el commit exacto de `main` antes de que la automatización cree la etiqueta.
5. Configure el secreto `NPMJS_TOKEN` en GitHub Actions de AgentModelKit con un token de npm que permita publicar `@pathbit/agentmodelkit`. El trabajo de npmjs usa el entorno protegido `npmjs`.

## Validación de la etiqueta y destinos

Publique las versiones estables en orden creciente. npm actualiza `latest` de forma predeterminada en cada publicación estable. Después de publicar una versión estable nueva, confirme que `npm view @pathbit/agentmodelkit@latest version` devuelve el número publicado. Use `npm view @pathbit/agentmodelkit@<versión> dist.integrity`, con el número de la publicación, para comparar esa versión exacta con la integridad del tarball validado. [npm dist-tag](https://docs.npmjs.com/cli/v11/commands/npm-dist-tag/).

Tras un push aprobado a `main` que sube la versión, el flujo [Automatic release tag](https://github.com/pathbit/AgentModelKit/blob/main/.github/workflows/auto-release.yml) crea la etiqueta y activa [Release](https://github.com/pathbit/AgentModelKit/blob/main/.github/workflows/release.yml). El flujo comprueba el commit de la etiqueta y usa el tarball que CI probó y almacenó para ese commit. GitHub Packages y GitHub Release reciben el mismo tarball con `GITHUB_TOKEN`. La publicación recibe también `install.sh` e `install.ps1`, que CI marca con la versión y el SHA-256 del tarball. Si los archivos de [`.github/distribution-paths`](https://github.com/pathbit/AgentModelKit/blob/main/.github/distribution-paths) cambian sin que suba la versión, el flujo falla.

Para recuperar una etiqueta existente, ejecute el flujo `Release` en `main` con `tag`, `expected_commit` y `source_run_id`. Indique la etiqueta, el SHA original y la ejecución que contiene el artefacto. El flujo comprueba el origen y reutiliza el archivo validado.

Si ya hubo una publicación, el flujo compara la integridad de la versión existente con la del tarball. Si el archivo difiere, resuelva el conflicto antes de seguir. Las versiones publicadas son inmutables. Cuando un trabajo falle después de publicar en un destino, repítalo para la misma etiqueta en cuanto corrija la causa.
Antes de publicar en GitHub, el flujo consulta npmjs sin credenciales y espera el tarball público. La publicación confirma el selector estable y compara la integridad declarada y los bytes descargados con el artefacto de CI. Si existe una versión estable más nueva, repetir una publicación antigua solo valida su artefacto y conserva la versión que indica `latest`.

[Índice de la documentación](README.es.md)
