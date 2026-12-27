---
description: Requisitos de AgentModelKit.
status: aprovado
---

# Requisitos del producto

[Português (Brasil)](PRD.pt-BR.md) · [English](PRD.md) · [Documentación](README.es.md)

AgentModelKit configura el acceso a modelos de IA en proyectos nuevos o existentes. Está pensado para quienes trabajan con más de un agente de código y necesitan mantener coherentes los proveedores y modelos sin configurar cada cliente a mano.

## Requisitos

1. Ejecutarse mediante `npx` con Node.js 18 o posterior. npmjs ofrece `@latest` y versiones fijas. Cada GitHub Release tiene además un tarball público.
2. Configurar OpenCode por proyecto, VS Code por perfil y Copilot CLI mediante el archivo del usuario. El menú permite marcar varios clientes. La automatización usa argumentos.
3. Configurar OpenCode Go/PAYG, FreeLLMAPI local o remoto y proveedores declarados en manifiestos. La ejecución predeterminada usa los catálogos incluidos.
4. Mostrar el efecto de los cambios con `--dry-run`, crear copias de seguridad al reescribir archivos existentes y conservar las entradas manuales.
5. Mantener la documentación en inglés, el idioma principal, con copias en portugués de Brasil y español. La CLI, el código y los scripts usan inglés.

## Cómo verificar

El [inicio rápido](../README.es.md) documenta el flujo de usuario. [Experiencia en terminal](UX.es.md) describe el menú y los errores. La [arquitectura](ARCHITECTURE.es.md) registra los límites entre el proyecto y el perfil. La [hoja de ruta](ROADMAP.es.md) vincula las entregas y las comprobaciones de la próxima versión.

## Límites y decisiones

Los clientes y los servidores de inferencia tienen instalaciones y credenciales propias. La CLI genera los archivos con los datos que recibe. Los nuevos clientes, las nuevas integraciones y los cambios en las reglas de credenciales entran en la hoja de ruta cuando hay requisitos verificables.

Base obtenida del código, la documentación y la versión publicada `0.0.1`. El mantenedor aprobó esta base el 25 de noviembre de 2026 para la entrega de la versión `0.0.2`.
