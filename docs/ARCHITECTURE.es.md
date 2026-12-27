---
description: Diseño técnico de la CLI AgentModelKit.
status: aprovado
---

# Arquitectura

[Português (Brasil)](ARCHITECTURE.pt-BR.md) · [English](ARCHITECTURE.md)

La CLI usa módulos ESM y API nativas de Node.js, sin dependencias de ejecución del paquete. Los adaptadores escriben los archivos de cada cliente. La aplicación no necesita daemon ni base de datos.

- [src/agentmodelkit.mjs](../src/agentmodelkit.mjs) expone la CLI mediante los comandos `agentmodelkit` y `amk` del paquete y muestra los errores en la terminal.
- [src/cli.mjs](../src/cli.mjs) interpreta las opciones, obtiene las credenciales cuando hacen falta, resuelve los modelos y prepara los archivos antes de escribir nada.
- [src/providers](../src/providers) resuelve los metadatos de conexión, los planes y los modelos de cada proveedor. Los manifiestos manuales usan el mismo formato interno.
- [src/catalogs](../src/catalogs) lee las instantáneas, normaliza las API de OpenCode y verifica el catálogo público firmado de FreeLLMAPI.
- [src/targets](../src/targets) convierte los grupos en la configuración de cada cliente, conserva las entradas manuales y modifica solo los modelos seleccionados o administrados.
- [src/utils/json.mjs](../src/utils/json.mjs) prepara archivos temporales, detecta cambios concurrentes mediante bloqueos, crea copias y renombra los archivos. Si falla la escritura, intenta restaurar los archivos ya modificados.

OpenCode usa `.opencode/opencode.json` y un registro adyacente de los modelos administrados. Copilot CLI agrupa las conexiones por protocolo. VS Code registra el endpoint en cada modelo y guarda el registro de propiedad en un archivo adyacente. Las configuraciones de la versión preliminar se reconocen por las marcas generadas por el proyecto y pueden migrarse de forma gradual.

Que un modelo figure en el origen es distinto de que se pueda seleccionar en la configuración. Los comandos de eliminación usan una consulta completa y validada. Una lista parcial, vacía o no válida interrumpe la operación.

El flujo de publicación usa un tarball construido y probado por CI. Cada destino recibe ese archivo. Después de publicar, la comprobación de npmjs consulta el paquete público, confirma el selector de versión y compara los bytes descargados con la integridad del tarball.

El mantenedor aprobó esta base el 25 de noviembre de 2026 para la entrega de la versión `0.0.2`.

[Índice de la documentación](README.es.md)
