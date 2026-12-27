---
description: Experiencia de configuración de la CLI.
status: aprovado
---

# Experiencia en terminal

[Português (Brasil)](UX.pt-BR.md) · [English](UX.md) · [Requisitos](PRD.es.md)

1. Elija el proveedor y marque los clientes con **Espacio**. Use **A** para marcar o desmarcar todos y **Enter** para confirmar. El menú exige al menos un cliente.
2. Cuando haga falta, indique el plan, la URL y los modelos. Escriba la clave en el prompt oculto o use una variable de entorno o `--key-file`.
3. La salida muestra los clientes afectados, los archivos generados y las rutas de las copias. Use `--dry-run` para ver qué cambiaría. En automatizaciones, indique sus elecciones y use `--yes` como opción de la CLI.
4. Un error de validación previa indica qué archivo u opción hay que corregir. Consulte [clientes y copias](CLIENTS.es.md) para localizar los perfiles.

Compruebe el menú con [los ejemplos](../README.es.md#inicio-rápido) y [las pruebas](../CONTRIBUTING.es.md#entorno). La matriz usa pruebas automatizadas de selección y escritura. La revisión en una terminal real se registra por cliente y por versión.

El mantenedor aprobó esta base el 25 de noviembre de 2026 para la entrega de la versión `0.0.2`.
