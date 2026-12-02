---
description: Hoja de ruta de AgentModelKit.
status: planejado
---

# Hoja de ruta

[Português (Brasil)](ROADMAP.md) · [English](ROADMAP.en.md)

## Publicado

- [x] [0.0.1](releases/v0-0-1/RELEASE.es.md) en npmjs, GitHub Packages y GitHub Releases.
- [x] [0.0.2](releases/v0-0-2/RELEASE.es.md) en npmjs, GitHub Packages y GitHub Releases. Conserva las cabeceras de VS Code e informa la versión de la CLI.
- [x] [0.0.3](releases/v0-0-3/RELEASE.es.md) en npmjs, GitHub Packages y GitHub Releases. Las guías del paquete coinciden con la versión de la CLI.

### Funciones entregadas

- Configuración de OpenCode, VS Code y Copilot CLI mediante selector interactivo o parámetros.
- Incorporación incremental, sustitución explícita, eliminación por disponibilidad y copias de seguridad.
- Catálogos incluidos en el paquete, actualización manual y un flujo mensual de revisión.
- OpenCode, FreeLLMAPI y endpoints definidos mediante manifiestos.
- Prueba del paquete y publicación por etiqueta con aprobación del mantenedor.

## Entrega 0.0.2

- [x] El mantenedor aprobó los [requisitos](PRD.es.md), la [experiencia](UX.es.md) y el [diseño](ARCHITECTURE.es.md).
- [x] [Especificación de la 0.0.2](specs/release-0-0-2/SPEC.es.md). CI y la distribución pública verificaron los cuatro criterios de aceptación.

## Trabajo futuro

- Revisión mensual de la selección con el motor de IA de PathBit, incluidos los criterios y la aprobación de cambios. Mientras tanto, los mantenedores revisan la selección versionada con el parche mensual de los orígenes.
- Integración de más clientes y descubrimiento de proveedores mediante catálogos oficiales.

## Próximas integraciones de clientes

Estas tareas siguen al trabajo de MCP de AgentDevKit y a la entrega de la
[guía de configuración de modelos](CLIENTS.es.md).

1. [ ] **VS Code Desktop y Google Antigravity.** Priorizar la configuración
   de modelos en ambos clientes. En VS Code, verificar Custom Endpoint,
   el almacén de secretos del editor y el selector del chat. En Antigravity,
   verificar el inicio de sesión y el selector en App e IDE. Confirmar
   qué planes y aplicaciones admiten endpoints propios antes de definir la
   automatización. Google documenta endpoints compatibles con Gemini en la
   CLI y el uso de una puerta de enlace en su oferta empresarial.
   [Custom Endpoint de VS Code](https://code.visualstudio.com/docs/agent-customization/model-providers#_add-a-custom-endpoint-model) · [Modelos de Antigravity](https://antigravity.google/docs/models) · [Autenticación y endpoints de Antigravity](https://antigravity.google/docs/install) · [Historial de cambios de Antigravity](https://antigravity.google/docs/changelog).
2. [ ] **Cursor Desktop.** Verificar en un perfil aislado el uso de claves
   propias en **Settings > Models**, **Override OpenAI Base URL**, la
   selección del modelo y la recuperación de los ajustes anteriores.
   Según el soporte de Cursor, las solicitudes con URL personalizada
   salen de sus servidores. Un endpoint al que solo se accede en
   `localhost` queda fuera del alcance de ese flujo. Verificar el alcance
   de la URL en el perfil y el acceso desde el servicio a un endpoint
   HTTPS autenticado antes de implementar la integración en AgentModelKit.
   [Diagnóstico del soporte de Cursor](https://forum.cursor.com/t/openai-byok-custom-base-url-hangs-on-windows-3-22-12-endpoint-works-in-other-clients/173471/6).
3. [ ] **Clientes CLI.** Verificar credenciales, proveedores y selección
   de modelos en Claude Code CLI, Codex CLI, OpenCode CLI y MiMo Code CLI.
   Reutilizar los flujos que ya están en la guía.
4. [ ] **Clientes Desktop.** Documentar y verificar por separado Claude
   Desktop, Codex en la aplicación ChatGPT para escritorio, OpenCode
   Desktop y MiMo Code Desktop. Confirmar en cada aplicación los métodos
   de autenticación, proveedores y ubicación de la configuración.
   [Documentación de MiMo Code](https://mimo.xiaomi.com/mimocode/start).

[Índice de documentación](README.es.md)
