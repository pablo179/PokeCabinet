# Análisis de mejoras para facilitar el desarrollo

**Fecha:** 27 de diciembre de 2026  
**Alcance:** lectura del estado actual del repositorio, incluido el piloto de React/TypeScript y la aplicación estable. No se modificó código de la aplicación.

Para ejecutar estas recomendaciones con tareas y prompts listos para copiar, consulta la [guía paso a paso](prompts-paso-a-paso.md).

## Resumen

La mejora de mayor impacto es completar gradualmente la migración ya iniciada, no rediseñar la arquitectura desde cero. Hoy conviven una aplicación estable concentrada en un HTML grande y un piloto que reutiliza partes de ese HTML mediante transformaciones de texto. Esto conserva dos caminos para mantener y probar.

El piloto ya tiene una base útil: tipos estrictos, módulos por funcionalidad, lógica de inventario separada de Firestore y componentes con CSS Modules. El siguiente paso debería ser dar a esa base una interfaz React real, proteger con pruebas las reglas que ya se extrajeron y retirar la integración basada en buscar y cortar cadenas cuando cada flujo migre.

## Hallazgos priorizados

### 1. Hay dos implementaciones y todavía no existe una aplicación React completa

La aplicación publicada vive principalmente en [public/index.html](../public/index.html#L258), que tiene 1.491 líneas y reúne interfaz, estado, persistencia, catálogo, precios y respaldos. El punto de entrada React, [src/main.tsx](../src/main.tsx), monta actualmente la galería de ejemplos, mientras que el piloto obtiene su interfaz a partir de la página estable.

**Impacto:** una funcionalidad modificada en el piloto puede seguir teniendo su equivalente antiguo. Mantener ambas versiones aumenta el contexto necesario para cada cambio y hace más fácil que comportamiento y correcciones diverjan.

**Mejora recomendada:** migrar por flujos pequeños y verificables —sesión e inicio, grupo y cartas, inventario general, mazos y respaldos— manteniendo la versión estable disponible hasta que cada flujo esté cubierto. Evitar añadir nuevas funciones al HTML antiguo salvo correcciones necesarias para producción. No cambiar el modelo de Firestore como parte de esta simplificación.

### 2. La integración del piloto depende de la forma exacta del HTML

[src/pilot/connectInventory.ts](../src/pilot/connectInventory.ts#L5) sustituye bloques delimitados por texto, calcula segmentos con `indexOf`/`slice` y ensambla código a partir de partes del HTML original. [vite.config.ts](../vite.config.ts#L20) además modifica ese HTML con reemplazos de cadenas para configurar el entorno local.

**Impacto:** cambios inocentes de nombre, formato o ubicación en la página estable pueden romper el arranque del piloto o producir una página parcialmente transformada. La lógica de integración también es difícil de seguir porque el resultado depende del orden de muchas sustituciones.

**Mejora recomendada:** tratar esta técnica solo como puente temporal. A medida que se migre la interfaz, servir una entrada propia del piloto en vez de reescribir la aplicación estable. Si el puente debe permanecer durante una etapa, añadir una comprobación de integración que falle si falta cada marcador esperado y mantener las sustituciones reducidas al mínimo.

### 3. Falta una capa rápida de pruebas para las reglas de dominio

Hay pruebas Playwright para los ejemplos de componentes y un recorrido de inventario con emuladores en [tests/examples.spec.ts](../tests/examples.spec.ts) e [integration/inventory.spec.ts](../integration/inventory.spec.ts). Sin embargo, no hay pruebas de dominio en `domain-tests/`, aunque el directorio está incluido en [tsconfig.json](../tsconfig.json). Los módulos extraídos de inventario, documentos, respaldos y valoración contienen funciones que pueden probarse sin navegador ni Firebase.

**Impacto:** probar un caso de normalización, conflicto de revisión o JSON inválido exige hoy depender de recorridos de interfaz o inspección manual. Los fallos tardan más en diagnosticarse y es más arriesgado refactorizar la lógica durante la migración.

**Mejora recomendada:** añadir pruebas unitarias focalizadas para:

- [src/features/inventory/model.ts](../src/features/inventory/model.ts): normalización de números, consolidación, cantidades y traslado entre ubicaciones.
- [src/features/inventory/documents.ts](../src/features/inventory/documents.ts): decodificación, validación y detección de revisiones obsoletas.
- [src/features/backups/parseBackup.ts](../src/features/backups/parseBackup.ts): respaldos válidos e inválidos, duplicados y energías.
- [src/features/pricing/valuation.ts](../src/features/pricing/valuation.ts): cobertura parcial, cambios de cantidad y revisiones.

Mantener Playwright para accesibilidad e interacción, y los emuladores para concurrencia y persistencia. No sustituir esas pruebas por pruebas unitarias.

### 4. La revisión de mazos sigue mezclando reglas, consultas y presentación

[public/deck-review.js](../public/deck-review.js#L2) contiene reglas de validación y composición, caché de fichas, consultas a TCGdex y actualización del DOM. Además depende de funciones y elementos globales de la página.

**Impacto:** cambiar una regla de formato puede requerir entender código de red y presentación; probarla también depende del contexto global de la aplicación.

**Mejora recomendada:** cuando se migre el flujo de mazos, separar primero las funciones puras de análisis y clasificación, luego el servicio de consultas/caché y finalmente los componentes que muestran el informe. Mantener los datos/reglas con versión explícita y pruebas de ejemplos. No iniciar esta separación antes de que el flujo tenga un destino claro en React.

### 5. La validación de respaldos ofrece poca información diagnóstica

En [src/features/backups/parseBackup.ts](../src/features/backups/parseBackup.ts#L22), varios fallos de validación terminan en `Error()` sin mensaje. El consumidor puede saber que la importación falló, pero no qué dato del archivo necesita corregirse.

**Impacto:** aumenta el tiempo para depurar respaldos y limita la posibilidad de mostrar un error útil sin revelar detalles internos.

**Mejora recomendada:** introducir errores de validación con mensajes o códigos acotados por campo/categoría y traducirlos en la interfaz de importación. Añadir casos de prueba para que los errores sean estables y claros.

### 6. La guía y el plan no reflejan por completo el código ya incorporado

El [plan de migración](plan-migracion-react.md) sigue describiendo la fase 2 como primer entregable y presenta varias rutas de `src/` como propuestas. El repositorio ya contiene módulos de respaldo, inventario, precios y sesión, además de una prueba de integración del piloto. El [README](../README.md#L147) sí explica que la aplicación React aún es un piloto, pero la diferencia entre lo implementado y lo pendiente no está resumida en un único estado.

**Impacto:** quien retome el proyecto debe contrastar varios documentos para averiguar qué está hecho y cuál es el siguiente paso.

**Mejora recomendada:** actualizar el estado del plan al cerrar cada etapa: marcar lo completado, registrar pendientes concretos y enlazar las rutas reales. Conservar el README como instrucciones operativas y el plan como hoja de ruta; evitar duplicar listas de tareas en ambos.

## Orden de trabajo sugerido

| Prioridad | Acción | Resultado esperado |
| --- | --- | --- |
| Alta | Añadir pruebas rápidas para el modelo, decodificación, respaldos y valoración | Las reglas se pueden cambiar sin levantar navegador ni emuladores. |
| Alta | Migrar un flujo completo a React y dejar de derivarlo del HTML antiguo | Una sola implementación mantenible para ese flujo. |
| Alta | Retirar `connectInventory` y los reemplazos de HTML conforme deje de necesitarlos el piloto | El arranque local deja de depender de marcadores internos del HTML estable. |
| Media | Separar validación de mazos, consultas y presentación durante su migración | Las reglas se comprueban en aislamiento y la UI queda más simple. |
| Media | Mejorar los errores de importación y sincronizar el estado del plan con el código | Menos tiempo de diagnóstico y onboarding más directo. |
| Baja | Revisar alias duplicados en scripts de pruebas y documentar cuál es el comando recomendado | Menos opciones equivalentes al empezar una tarea. |

## Qué conservar

- El modelo de datos y las reglas actuales de Firestore durante la migración.
- La separación ya iniciada entre lógica de inventario, repositorio Firebase y componentes.
- Las pruebas de Playwright para comportamiento visible y los emuladores para integración.
- El despliegue estable hasta que los flujos equivalentes de React pasen las pruebas de aceptación.

No recomiendo añadir ahora una capa global de estado, cambiar de base de datos ni extraer más abstracciones sin un flujo consumidor. La simplificación principal proviene de completar la migración con pruebas y eliminar gradualmente la duplicación.

## Resultado medible

La transición está facilitando el desarrollo cuando una corrección de regla se puede localizar en un módulo de dominio, comprobar con una prueba rápida y validar en la interfaz correspondiente, sin editar la página estable, el código de integración del piloto y una segunda copia de la misma regla.
