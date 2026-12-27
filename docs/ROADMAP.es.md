---
description: Hoja de ruta de AgentModelKit.
status: planejado
---

# Hoja de ruta

[Português (Brasil)](ROADMAP.pt-BR.md) · [English](ROADMAP.md)

El [registro de cambios](../CHANGELOG.es.md) recoge lo publicado y enlaza la nota de cada versión.

## Trabajo futuro

- Revisión mensual de la selección con el motor de IA de PathBit, incluidos los criterios y la aprobación de los cambios. Mientras tanto, la selección versionada se revisa a mano con el parche mensual de los orígenes.
- Más integraciones de clientes y descubrimiento de nuevos proveedores a partir de catálogos oficiales.

## Próximas integraciones de clientes

Estas tareas vienen después del MCP de AgentDevKit y de la entrega de la
[guía de configuración de modelos](CLIENTS.es.md).

1. [ ] **VS Code Desktop y Google Antigravity.** Priorizar la configuración
   de modelos en ambos clientes. En VS Code, validar Custom Endpoint, las
   claves en el almacén de secretos del editor y la selección en el chat. En
   Antigravity, validar el inicio de sesión y el selector de la App y del
   IDE, y confirmar qué planes y superficies admiten endpoints propios antes
   de definir la automatización. Google documenta endpoints compatibles con
   Gemini en la CLI y el enrutamiento por gateway en la oferta empresarial.
   [Custom Endpoint de VS Code](https://code.visualstudio.com/docs/agent-customization/model-providers#_add-a-custom-endpoint-model) · [Modelos de Antigravity](https://antigravity.google/docs/models) · [Autenticación y endpoints de Antigravity](https://antigravity.google/docs/install) · [Historial de cambios de Antigravity](https://antigravity.google/docs/changelog).
2. [ ] **Cursor Desktop.** En un perfil aislado, validar BYOK en **Settings >
   Models**, el campo **Override OpenAI Base URL**, la selección del modelo y
   el regreso a la configuración anterior. Según el soporte de Cursor, las
   llamadas con URL personalizada salen de los servidores de Cursor, así que
   un endpoint accesible solo en `localhost` no sirve para ese flujo. La
   prueba debe confirmar el alcance de la URL en el perfil y el uso de un
   endpoint HTTPS autenticado al que el servicio pueda llegar antes de
   implementar la integración en AgentModelKit.
   [Diagnóstico del soporte de Cursor](https://forum.cursor.com/t/openai-byok-custom-base-url-hangs-on-windows-3-22-12-endpoint-works-in-other-clients/173471/6).
3. [ ] **Clientes CLI.** Validar la configuración de credenciales,
   proveedores y selección de modelos en Claude Code CLI, Codex CLI, OpenCode
   CLI y MiMo Code CLI. Aprovechar los flujos que ya están en la
   [guía de configuración manual](CLIENTS-MANUAL.es.md).
4. [ ] **Clientes Desktop.** Documentar y validar por separado Claude
   Desktop, Codex en la aplicación ChatGPT para escritorio, OpenCode Desktop
   y MiMo Code Desktop. Confirmar en cada aplicación los métodos de
   autenticación, los proveedores y el lugar de la configuración.
   [Documentación de MiMo Code](https://mimo.xiaomi.com/mimocode/start).

[Índice de la documentación](README.es.md)
