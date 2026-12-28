# Guía paso a paso: prompts para simplificar el desarrollo

Esta guía refleja el estado posterior a la migración funcional. No repitas los prompts para migrar pantallas, crear la entrada React o retirar `public/index.html`: esos pasos ya se completaron. Las oportunidades vigentes y su prioridad están en el [análisis de simplificación](analisis-simplificacion.md).

## Antes de empezar

El repositorio puede tener cambios locales sin confirmar. Antes de cada tarea, el asistente debe leer `git status --short` y revisar los diffs de los archivos implicados. No debe descartar, sobrescribir ni incluir cambios preexistentes en su entrega.

### Instrucciones comunes

Pega estas instrucciones al inicio de cada prompt:

> Trabaja en el repositorio actual. Primero revisa `git status --short`, los diffs y el flujo real de los archivos que vas a tocar. Conserva los cambios existentes que no sean tuyos. Haz el cambio mínimo completo, sigue los patrones del proyecto y actualiza la documentación directamente relacionada. Ejecuta las pruebas pertinentes y reporta comandos y resultados. No cambies el esquema ni las reglas de Firestore, el formato de respaldo, las reglas de juego o el despliegue salvo que el objetivo lo pida. No añadas dependencias si las existentes bastan. No publiques ni despliegues.

## Paso 0 · Confirmar el punto de partida

**Objetivo:** distinguir el estado local, la versión publicada y los riesgos que ya tienen cobertura.

**Prompt copiable:**

> Revisa `git status --short --branch`, los diffs y los últimos commits. No modifiques archivos. Confirma qué cambios locales debo preservar, qué commit está publicado en Hosting, y distingue la entrada de producción (`src/application.html`/`src/pilot/productionBuild.ts`) de la galería (`index.html`/`src/main.tsx`). Ejecuta solo las comprobaciones seguras que correspondan al objetivo. Resume los tests existentes para el módulo afectado y los fallos encontrados. No uses cuentas reales, no publiques y no continúes con implementaciones.

**Criterio de cierre:** el informe distingue cambios preexistentes, código publicado y verificaciones pertinentes; no atribuye fallos previos al cambio nuevo.

## Paso 1 · Diagnosticar errores de respaldo

**Objetivo:** mostrar errores útiles y seguros sin cambiar la compatibilidad del JSON v2.

**Prompt copiable:**

> Ante un fallo de restauración, sigue `parseBackupJSON` desde [el validador](../src/features/backups/parseBackup.ts) hasta `importJSON` en [la aplicación](../src/application.html). Reproduce el caso con datos ficticios. Comprueba el código y el aviso, que los datos personales no aparezcan en el mensaje y que un rechazo conserve la revisión y el inventario exportado. Usa las pruebas de dominio e integración para corregir solo la regresión que hayas reproducido. Mantén el formato v2 y la confirmación antes de guardar.

**Criterio de cierre:** los archivos válidos siguen restaurándose; cada error esperado es reconocible; los fallos inesperados no aparentan ser errores normales de formato; el inventario queda intacto ante cualquier rechazo.

**Verificación:** `npm test -- inventory`, `npm run check` y la prueba de importación de `npm run test:e2e`.

## Paso 2 · Probar y aislar el análisis de mazos

**Objetivo:** separar las decisiones de reglas de la caché, la red y el DOM sin alterar las reglas actuales.

**Prompt copiable:**

> Para investigar una diferencia en el informe, reproduce el caso con fichas locales en [las pruebas de reglas](../scripts/rules.test.mjs). Sigue [analyze](../src/features/decks/analyze.ts) y sus clasificadores hasta [el servicio de fichas](../public/deck-review.js). Compara mensajes, composición y avisos del formato elegido. Deja las búsquedas y las equivalencias pendientes de confirmación en el servicio. Cualquier cambio competitivo requiere aprobación humana y fuente oficial.

**Criterio de cierre:** el análisis extraído se puede probar sin DOM ni red; la interfaz React y las consultas/caché siguen funcionando; las decisiones de reglas no cambian inadvertidamente.

**Verificación:** pruebas nuevas de dominio, `npm run check` y los recorridos de mazos de `npm run test:e2e`.

## Paso 3 · Reducir la transformación textual de mazos

**Objetivo:** evitar que el build dependa de fragmentos exactos de `public/deck-review.js`.

**Prompt copiable:**

> Comprueba que [la entrada de producción](../src/pilot/productionBuild.ts) integra [el motor completo](../public/deck-review.js) y que [DeckReport](../src/features/decks/DeckReport.tsx) recibe el informe, el progreso, el estado del botón y la acción de actualización mediante sus propiedades. Ejecuta la prueba de regresión de la entrada y verifica con fichas locales que una actualización cambia el informe visible y un fallo conserva la ficha anterior. Mantén los chequeos de estructura que protegen el orden de los scripts, los estilos y la inicialización.

**Criterio de cierre:** la integración de mazos usa contratos explícitos; el build detecta errores reales y no depende de offsets o frases accidentales del script.

**Verificación:** `npm run check`, `npm run test:e2e` y `npm run test:preview`.

## Paso 4 · Extraer una responsabilidad de la orquestación (opcional)

**Cuándo hacerlo:** solo cuando una tarea funcional concreta requiera cambiar la coordinación en `src/application.html`.

**Prompt copiable:**

> Si el cambio requiere modificar la coordinación en `src/application.html`, sigue primero la llamada hasta sus consumidores. El formato del precio por copia ya se extrajo a [priceLine.ts](../src/features/pricing/priceLine.ts) y cuenta con una [prueba de actualización](../domain-tests/priceLine.test.ts). Úsalo como referencia. Extrae una sola responsabilidad distinta si sus límites están claros, conecta el módulo al flujo real y añade una prueba del comportamiento trasladado. Conserva los contratos con las vistas, la sesión y el repositorio, sin introducir estado global. Si el límite es ambiguo, explica qué dependencia impide separarlo y detente.

**Criterio de cierre:** la responsabilidad elegida queda en un módulo identificable, conserva una sola ruta de escritura y pasa sus pruebas sin cambiar los demás flujos.

## Paso 5 · Actualizar documentación con evidencia

**Objetivo:** impedir que vuelvan a aparecer tareas de migración ya completadas.

**Prompt copiable:**

> Actualiza solo la documentación directamente afectada por el cambio. En `docs/analisis-simplificacion.md`, distingue tareas completadas de riesgos aún presentes y enlaza archivos existentes. En esta guía, elimina o adapta únicamente el prompt que haya quedado obsoleto. No marques una tarea como completada por crear un archivo: exige integración funcional y una prueba pertinente. No reabras la migración de pantallas ni propongas retirar `src/application.html`, `public/deck-review.js` o `src/pilot/productionBuild.ts` mientras tengan consumidores. Actualiza `README.md` solo si un comando o procedimiento público cambió. Revisa enlaces y `git diff`.

**Criterio de cierre:** las recomendaciones apuntan al código actual, las tareas terminadas no aparecen como pendientes y cada pendiente tiene un criterio verificable.

## Tareas que no hay que repetir

- Crear pruebas de dominio para inventario, energías, respaldos y valoración.
- Crear la galería React y migrar los flujos de sesión, grupos, inventario, respaldos y presentación de mazos.
- Migrar Hosting, service worker, manifiesto y actualización PWA.
- Retirar `public/index.html` y `connectInventory`: ya no son componentes del flujo actual. `src/application.html` sí sigue siendo fuente de producción.

## Revisión final para cada entrega

- [ ] Revisé `git status` y el diff; preservé cambios preexistentes.
- [ ] El alcance corresponde a una mejora concreta y no reabre la migración completa.
- [ ] No dupliqué reglas de negocio ni añadí una segunda ruta de escritura.
- [ ] Los errores y estados sin conexión siguen siendo explícitos.
- [ ] Ejecuté las pruebas pertinentes y reporté el resultado real.
- [ ] Actualicé solo la documentación directamente relacionada.
