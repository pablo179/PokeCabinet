# Análisis de mejoras para facilitar el desarrollo

**Fecha:** 27 de diciembre de 2026  
**Alcance:** estado del código después de integrar y publicar la migración funcional a React/TypeScript. No se modificó código de la aplicación durante esta revisión.

Para trabajar sobre las oportunidades que aún aplican, consulta la [guía paso a paso](prompts-paso-a-paso.md).

## Estado actual

La migración funcional está implementada y publicada desde `origin/main` (`0d5c72c`). La presentación de la aplicación usa vistas React y la lógica de inventario se reparte entre módulos de dominio, sesión y repositorio. La integración de producción todavía conserva HTML y JavaScript de coordinación, por lo que el estado es una migración funcional cerrada con algunas oportunidades de simplificación, no una reescritura total de cada archivo.

El estado de publicación corresponde a la revisión original. Para cerrar una tarea local se necesita un consumidor en funcionamiento y una prueba pertinente.

## Recomendaciones anteriores que ya no son tareas

| Recomendación anterior | Estado actual |
| --- | --- |
| Migrar la aplicación estable desde `public/index.html` a React | Completada. La publicación se genera en `dist/`; la entrada de producción se construye desde `src/application.html` y monta las vistas de `src/pilot/views.tsx`. |
| Crear una entrada React independiente | Completada. `index.html` y `src/main.tsx` sirven la galería de ejemplos; la aplicación publicada tiene su propio proceso de compilación. |
| Crear pruebas de dominio para inventario, energías, respaldos y valoración | Completada en `domain-tests/`; `npm run check` ejecuta `npm test`. |
| Migrar inicio de sesión, grupos, cartas, inventario, mazos y respaldos | Los flujos funcionales están integrados y cubiertos por pruebas de integración y aceptación. |
| Migrar PWA, Hosting y publicación | Completada. `dist/`, las pruebas de actualización y el flujo de publicación están implementados. |
| Retirar `connectInventory` y la aplicación antigua de `public/` | `connectInventory` y `public/index.html` ya no existen. No retirar `src/application.html`: sigue siendo una entrada fuente de producción. |

No conviene volver a ejecutar estos pasos como una migración nueva ni retirar el HTML fuente o el SDK npm por semejanza con los archivos antiguos.

## Cambios integrados y probados en local

- **Respaldos.** [El validador](../src/features/backups/parseBackup.ts) distingue los errores por código. [El importador](../src/application.html) muestra [avisos específicos](../src/features/backups/backupMessages.ts) y pide confirmación antes de guardar. Las [pruebas de dominio](../domain-tests/inventory.test.ts) comprueban los códigos y la [prueba de restauración](../integration/inventory.spec.ts) verifica que un rechazo conserve la revisión y los datos exportados.
- **Análisis de mazos.** [El motor](../public/deck-review.js) usa [el análisis](../src/features/decks/analyze.ts), la [clasificación](../src/features/decks/classifyDeckCard.ts) y las [marcas especiales](../src/features/decks/specialFlags.ts) para preparar el informe que también recibe la [exportación](../src/features/backups/exportData.ts). Las [pruebas de reglas](../scripts/rules.test.mjs) comprueban composición, mensajes, formatos y reimpresiones con fichas locales.
- **Informe React.** [La compilación de producción](../src/pilot/productionBuild.ts) incluye el motor completo. [La vista](../src/pilot/views.tsx) pasa a [DeckReport](../src/features/decks/DeckReport.tsx) el informe, el progreso, el estado del botón y la acción de actualizar. La [prueba de la entrada de producción](../scripts/rules.test.mjs) detecta si se vuelve a recortar el motor. En Chrome se comprobó con datos locales que la composición cambia al actualizar y que un fallo conserva la última ficha.
- **Precio por copia.** [La aplicación](../src/application.html) conecta [createPriceLine](../src/features/pricing/priceLine.ts) con la consulta y las tasas de [precios](../src/features/pricing/prices.ts) a través de la [API compartida](../src/pilot/sharedApi.ts). La lista de [cartas](../src/pilot/Cards.tsx), el [visor](../src/pilot/Viewer.tsx) y la vista previa del registro siguen usando `priceLine(key, full)`. La [prueba de precio](../domain-tests/priceLine.test.ts) comprueba la ausencia de precio, los formatos breve y detallado, USD, EUR y la actualización de la ficha. Se ejecuta con `npm test -- priceLine`.

## Riesgos que siguen presentes

### Estructura de la entrada de producción

[productionBuild.ts](../src/pilot/productionBuild.ts) sigue dependiendo del orden de los scripts, los estilos y el inicio de sesión de [application.html](../src/application.html). [Vite](../vite.config.ts) también sirve el motor en desarrollo. Si cambia la entrada, conserva los chequeos que protegen esas dependencias y comprueba el arranque en desarrollo y producción.

### Reimpresiones y legalidad

[deck-review.js](../public/deck-review.js) gestiona la caché y consulta las fichas y las posibles reimpresiones. Una búsqueda incompleta deja la legalidad pendiente. Al cambiar este flujo, verifica que un fallo conserve la ficha anterior y que el informe pida confirmar las equivalencias antes de darlas por válidas.

### Coordinación de la aplicación

[application.html](../src/application.html) sigue coordinando sesión, navegación, formularios y acciones de [las vistas React](../src/pilot/views.tsx). El formato del precio ya tiene su propio módulo. Si cambia un flujo, comprueba qué vistas lo consumen y que las escrituras sigan pasando por la misma sesión.

### Simplificar alias de comandos solo si aportan confusión

En `package.json`, `test:domain` es un alias de `npm test`. Es una duplicación menor, no un bloqueo ni una regresión.

**Siguiente paso opcional:** confirmar sus usos en README, CI y scripts antes de retirarlo; mantener un solo comando documentado si no aporta una función distinta.

## Qué conservar

- El modelo de Firestore, sus reglas y el formato de respaldos v2.
- Una sola suscripción y una sola ruta de escritura por sesión.
- Las pruebas de dominio para cálculos, Playwright para interacción/accesibilidad y emuladores para concurrencia y persistencia.
- La publicación desde `dist/`, la verificación de recursos y los ensayos de actualización PWA.
- Revisión humana de reglas competitivas, listas de prohibición y cambios visuales significativos.

No se recomienda añadir otra capa global de estado, cambiar de base de datos, repetir la migración React ni emprender una reescritura completa del HTML. La simplificación restante debe ser incremental y guiada por los riesgos concretos anteriores.
