# Guía paso a paso: prompts para simplificar el desarrollo

Esta guía convierte las recomendaciones de [análisis de mejoras](analisis-simplificacion.md) en tareas ejecutables con Copilot u otro asistente de código. Usa un prompt por sesión o por cambio pequeño; revisa el resultado antes de continuar.

## Antes de empezar

El repositorio puede tener cambios locales sin confirmar. Antes de cada tarea, el asistente debe leer `git status --short` y revisar los cambios que afecten a los archivos de la tarea. No debe descartar, sobrescribir, formatear en masa ni incluir cambios preexistentes en su entrega.

Secuencia recomendada:

1. Crear una rama de trabajo desde la rama que corresponda, después de identificar y proteger los cambios locales.
2. Ejecutar las comprobaciones iniciales y anotar cualquier fallo previo.
3. Completar los prompts en orden. Los pasos 4 a 7 son migraciones de flujo: no hay que empezarlos todos en una sola sesión.
4. Mantener la aplicación estable y su publicación sin cambios hasta que el flujo equivalente esté probado.
5. Al terminar cada paso, revisar el diff y comprobar que solo contiene el alcance solicitado.

### Instrucciones comunes

Se pueden pegar estas instrucciones al inicio de cada prompt:

> Trabaja en el repositorio actual. Primero revisa el estado del worktree y el contexto de los archivos que vas a tocar. Conserva todos los cambios existentes que no sean tuyos; no uses comandos destructivos ni reviertas archivos ajenos. Haz el cambio mínimo completo para el objetivo indicado, sigue los patrones del proyecto y actualiza la documentación directamente relacionada. Ejecuta las comprobaciones pertinentes y reporta los comandos y resultados. No cambies el esquema de Firestore, las reglas de producción ni el flujo de despliegue salvo que el objetivo lo pida expresamente. No añadas dependencias sin comprobar antes si las existentes sirven.

## Paso 0 · Establecer una línea base segura

**Objetivo:** saber qué está cambiado y si las verificaciones ya fallaban antes de empezar.

**Prompt copiable:**

> Revisa `git status --short` y los diffs actuales. No modifiques ningún archivo. Identifica qué cambios locales ya existían, qué partes del proyecto son la aplicación estable y cuáles son el piloto React/TypeScript. Revisa los comandos de comprobación documentados y ejecuta las verificaciones más pequeñas que sean seguras. Devuélveme: (1) cambios preexistentes que debo preservar, (2) comandos ejecutados y resultado, (3) fallos que ya existían, y (4) una lista breve de archivos que tocarías para el siguiente paso. No continúes con implementaciones.

**Criterio de cierre:** están identificados los cambios locales y no se atribuye al trabajo nuevo ningún fallo de línea base.

## Paso 1 · Añadir pruebas rápidas de dominio

**Objetivo:** poder proteger reglas puras sin iniciar Firebase ni el navegador.

**Prompt copiable:**

> Añade pruebas unitarias focalizadas para las funciones puras ya existentes en `src/features/inventory/model.ts`, `src/features/inventory/documents.ts`, `src/features/backups/parseBackup.ts` y `src/features/pricing/valuation.ts`. Antes de elegir un runner, revisa `package.json`, las dependencias instaladas y cómo se ejecuta TypeScript en este proyecto. Reutiliza una herramienta existente si es viable; si no, elige la opción más pequeña compatible y explica cualquier dependencia nueva. Cubre únicamente comportamientos importantes: equivalencia de números de carta con ceros iniciales; consolidación y cantidades inválidas; revisiones obsoletas; respaldo v2 válido e inválido, duplicados y energías; valoración completa/parcial y cambios de cantidad. Usa datos pequeños y deterministas, sin Firebase, red ni navegador. Añade un comando claro para ejecutar estas pruebas y haz que `npm run check` las ejecute si esto no duplica ni rompe las comprobaciones actuales. No cambies las reglas de negocio para facilitar las pruebas.

**Criterio de cierre:**

- Los casos relevantes se ejecutan de forma aislada y reproducible.
- Una prueba falla si se rompe el comportamiento cubierto.
- El comando nuevo y su relación con `npm run check` quedan documentados.
- Las pruebas Playwright y de emuladores siguen disponibles para sus respectivos niveles.

**Verificación:** ejecutar el comando unitario nuevo y `npm run check`. Ejecutar una prueba de Playwright solo si el cambio afectó su configuración.

## Paso 2 · Hacer más útiles los errores de respaldos

**Objetivo:** distinguir por qué un respaldo no se puede importar.

**Prompt copiable:**

> Mejora los errores de validación de `parseBackup` para que los respaldos inválidos produzcan errores identificables y útiles. Primero sigue el flujo de importación hasta la interfaz y averigua cómo se muestra hoy el error. Conserva la aceptación de archivos válidos de formato v2 y no cambies el formato del respaldo. Sustituye los `Error()` vacíos por errores tipados o códigos estables para las categorías de validación necesarias; evita incluir el contenido completo del archivo en los mensajes. Traduce esos errores a mensajes comprensibles en el punto de importación existente. Añade pruebas para al menos un caso válido y casos inválidos representativos, incluyendo estructura/formato, duplicado y cantidad. Mantén explícitos los errores inesperados; no uses un fallback que aparente éxito.

**Criterio de cierre:** un archivo válido sigue importándose y los errores esperados muestran una explicación accionable; errores inesperados no se ocultan.

**Verificación:** pruebas unitarias de respaldos, `npm run check` y prueba de importación existente si la hay.

## Paso 3 · Crear una entrada React independiente

**Objetivo:** que el piloto pueda arrancar sin reescribir `public/index.html`.

**Prompt copiable:**

> Prepara una entrada independiente para el piloto React/TypeScript usando el `src/main.tsx` existente y la configuración actual de Vite. Mantén intacta la aplicación estable servida desde `public/` y mantén ambos modos claramente separados en desarrollo. El piloto debe tener una URL o modo explícito, renderizar una pantalla React mínima con los componentes existentes y no depender de `connectInventory`, de extraer bloques de `public/index.html` ni de cargar el JavaScript de la aplicación estable. No migres aún funciones de inventario ni cambies Firebase, Firestore, Hosting o el service worker de producción. Revisa el modo de ejemplos y la prueba de integración antes de elegir la URL para evitar colisiones. Actualiza los scripts y el README solo si hace falta para que una persona pueda arrancar y distinguir ambos modos. Añade una comprobación pequeña que demuestre que la entrada del piloto no contiene ni ejecuta la aplicación estable.

**Criterio de cierre:**

- El piloto React arranca desde una entrada propia y muestra sus componentes.
- La aplicación estable sigue funcionando sin cambios.
- El piloto no obtiene su HTML ni su código de aplicación mediante reemplazos de texto.
- No se modifica el destino de publicación ni el esquema de Firestore.

**Verificación:** `npm run check`, prueba de humo del piloto y prueba de la galería si comparte configuración.

## Paso 4 · Migrar autenticación, sesión e inicio

**Objetivo:** conectar la nueva entrada a la sesión existente sin duplicar escrituras.

**Prompt copiable:**

> Migra a React únicamente el inicio de sesión, el estado de sesión y la vista inicial de grupos para el piloto local. Lee primero `src/services/inventorySession.ts`, `src/services/inventoryRepository.ts`, `src/pilot/api.ts`, la inicialización Firebase actual y las reglas de Firestore. Usa la autenticación y los emuladores locales ya configurados; nunca uses una cuenta o base de producción en pruebas. Mantén un solo propietario de la suscripción y de las escrituras por sesión, libera listeners al cerrar sesión y evita publicar respuestas de una sesión anterior. Representa estados de carga, error, desconexión y sesión cerrada explícitamente. No cambies el modelo de documentos ni agregues una librería de estado global. Migra solo los elementos necesarios para entrar y listar grupos; deja las pantallas aún no migradas fuera de alcance. Añade o adapta una prueba que cubra inicio/cierre de sesión y carga de la vista inicial con emuladores.

**Criterio de cierre:** el piloto React completa inicio y cierre de sesión en emuladores, muestra errores en vez de fallar silenciosamente y no se crean listeners duplicados.

**Verificación:** `npm run check` y la prueba de piloto/integración autenticada documentada.

## Paso 5 · Migrar el flujo de grupos y existencias

Conviene dividir este paso en entregas pequeñas. Cada prompt debe migrar solo la acción indicada y mantener las demás acciones antiguas hasta que tengan reemplazo probado.

### 5A · Crear, editar y eliminar grupos

**Prompt copiable:**

> Migra a React las operaciones de crear, editar y eliminar grupos en el piloto. Antes, identifica en la aplicación estable todos los campos, valores predeterminados y confirmaciones de estas operaciones. Usa los tipos y el repositorio existentes; conserva UUID, orden, energías, tipo y formato del grupo. Al eliminar un grupo con existencias, conserva la elección de destino y mueve las cartas sin perder cantidades. Rechaza conflictos de revisión con un error visible. No cambies la estructura de Firestore ni permitas una segunda ruta de escritura para este flujo. Añade pruebas unitarias para el plan de cambios que aplique y una prueba de integración con emuladores para crear, editar y eliminar con transferencia de cartas.

**Criterio de cierre:** datos y reglas coinciden con la aplicación estable en los casos cubiertos; no se pierden existencias al borrar.

### 5B · Ver grupos y ajustar cantidades

**Prompt copiable:**

> Migra a React la vista de un grupo y los controles de cantidad. Conserva la identidad `cardKey`, la consolidación, los límites y la confirmación al retirar la última copia. Los cambios exactos y los movimientos deben usar las operaciones ya encapsuladas en el repositorio, con revisión/conflicto explícito; las altas permitidas sin conexión deben mantener su semántica actual. No copies la lógica de `model.ts` dentro de componentes. Prueba accesibilidad básica por teclado, cantidades límite y foco; añade una prueba de integración que verifique el total desde dos sesiones cuando el flujo lo requiera.

**Criterio de cierre:** cantidades correctas, duplicados consolidados y una sola escritura por acción; no hay una segunda implementación de reglas en JSX.

### 5C · Inventario general, filtros y traslados

**Prompt copiable:**

> Migra a React el inventario general y sus filtros/orden usando el modelo existente. Deriva cantidades y ubicaciones de los grupos; no mantengas una copia mutable del total general. Migra los traslados como una operación atómica con validación de revisión. Conserva los criterios de búsqueda y orden de la aplicación estable, incluida la última modificación si forma parte del flujo actual. Añade pruebas para total físico constante al mover y para la distribución entre ubicaciones. No migres aún la vista ampliada, precios ni revisión de mazos.

**Criterio de cierre:** el total global coincide antes y después de un traslado y cada ubicación muestra la cantidad correcta.

### 5D · Energías básicas

**Prompt copiable:**

> Migra la edición y resumen de energías básicas a React reutilizando `EnergyManager`, `EnergySummary` y `energyTypes`. Conserva edición como borrador, Cancelar sin cambios, Guardar en una operación y el cálculo de 60 cartas. Las energías básicas no deben entrar en el inventario físico ni en la valoración. Integra el guardado en el flujo de grupos ya migrado, sin crear otro contrato de persistencia. Añade una prueba de guardar/cancelar y una prueba de integración que confirme la sincronización entre dos sesiones.

**Criterio de cierre:** energías y cartas registradas se cuentan donde corresponde, y cancelar no escribe cambios.

## Paso 6 · Migrar revisión de mazos

**Objetivo:** separar las reglas de mazo de TCGdex y del DOM.

**Prompt copiable:**

> Migra el flujo de mazos a React en etapas pequeñas. Separa las funciones puras de análisis y clasificación de `public/deck-review.js` del código de consultas/caché y de la presentación DOM. Conserva reglas y fecha de vigencia, formatos, reimpresiones, cartas sin clasificar, advertencias y el comportamiento ante fichas faltantes. Usa respuestas locales deterministas para pruebas; no hagas que las pruebas dependan de TCGdex. Primero añade pruebas de caracterización para las reglas actuales y luego conecta el servicio y los componentes. No cambies reglas de juego basándote en suposiciones: si una regla no está documentada o verificada, déjala intacta y anótala como pendiente.

**Criterio de cierre:** las reglas se prueban sin red ni navegador; la UI presenta los mismos avisos y estados que la versión estable.

## Paso 7 · Migrar exportación e importación

**Objetivo:** completar respaldos JSON v2 sin cambiar compatibilidad.

**Prompt copiable:**

> Migra exportación e importación de respaldos a la interfaz React usando `exportData` y `parseBackup`. Mantén compatibilidad con `PokéCabinet` y `Cartadex`, versión 2, alcances `group` e `inventory`, nombres de campos, energías y semántica de cantidades. Valida el archivo completo antes de escribir; ante un error, no modifiques el inventario. Conserva la confirmación para reemplazar todo el inventario y el rechazo de grupos duplicados según el comportamiento actual. Añade pruebas de ida y vuelta con el ejemplo del repositorio, energías y distribución en varios grupos, más un caso inválido que pruebe que no hubo escritura. No incluyas credenciales, precios ni datos personales en los archivos de ejemplo.

**Criterio de cierre:** exportar e importar mantiene cantidades, ubicaciones y energías; un archivo inválido no cambia el estado persistido.

## Paso 8 · Retirar el puente de transformación

**Cuándo hacerlo:** solo después de migrar y probar todos los flujos que dependan de él.

**Prompt copiable:**

> Comprueba todas las referencias a `connectInventory`, `localHome`, transformaciones de `public/index.html` y al SDK generado para el piloto. Confirma qué capacidades siguen dependiendo de cada pieza. Retira únicamente el código y los recursos que ya no tengan consumidores; no elimines la aplicación estable ni su SDK de producción mientras Hosting los necesite. Simplifica `vite.config.ts` conservando emuladores locales, modos de ejemplos, pruebas, recursos y límites de seguridad. Actualiza pruebas de humo y README. Compara explícitamente el resultado de desarrollo, compilación y vista previa. Si alguna capacidad solo existe en el puente, no lo retires todavía: documenta el bloqueo concreto.

**Criterio de cierre:** ninguna ruta migrada depende de sustituciones de texto; la versión estable y el piloto siguen aislados.

## Paso 9 · Sincronizar documentación y comprobaciones

**Prompt copiable:**

> Actualiza `README.md`, `docs/plan-migracion-react.md` y `docs/analisis-simplificacion.md` para reflejar únicamente los flujos realmente migrados y las pruebas que pasan. Marca entregables completos con evidencia (archivo o comando); no marques una etapa por haber creado archivos sin integrar la función. El README debe explicar los comandos actuales para desarrollar, probar, compilar y usar emuladores. Elimina instrucciones obsoletas y enlaces a rutas propuestas que aún no existan, o identifícalas claramente como futuras. No dupliques todo el análisis en el plan. Ejecuta los comandos documentados desde el estado actual y corrige solo las discrepancias relacionadas con esta tarea.

**Criterio de cierre:** alguien nuevo puede identificar la versión estable, el piloto, el siguiente flujo pendiente y el comando para comprobarlo sin depender de esta conversación.

## Revisión final para cada entrega

Antes de dar por terminado cualquier paso, usa esta lista:

- [ ] Revisé el diff y no incluí cambios locales preexistentes.
- [ ] El alcance corresponde a un solo flujo o una mejora concreta.
- [ ] No hay reglas de negocio duplicadas entre componentes y dominio.
- [ ] Los errores y estados sin conexión son visibles y no parecen éxitos.
- [ ] La aplicación estable, Firestore y el despliegue no cambiaron fuera del objetivo.
- [ ] Ejecuté y reporté pruebas pertinentes; distinguí fallos preexistentes de regresiones.
- [ ] Actualicé la documentación que describe ese flujo o comando.
