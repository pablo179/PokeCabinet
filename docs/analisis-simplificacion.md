# PokéCabinet · Plan de simplificación y análisis del proyecto

Este plan cubre documentación, comandos, archivos y pruebas. La referencia de publicación del análisis anterior se conserva al final.

La primera entrega se resume en la sección siguiente. La [guía paso a paso](prompts-paso-a-paso.md) contiene ejemplos de comprobaciones.

## Entrega A · Limpieza documental

Las instrucciones vigentes de las fases 3 y 4 están en [Dónde editar y qué probar](../README.md#dónde-editar-y-qué-probar). Se retiraron los informes de transición y la captura repetida de la pantalla de inicio en modo claro. El [README](../README.md) ya muestra [esa pantalla](home-light.png). La [fase 2](fase-2.md) conserva el ejercicio de edición de la galería.

## Plan de simplificación y limpieza

### Punto de partida y alcance

Línea base anterior a la entrega A. Revisión local de `b781db0` en `main`. Git registra 153 archivos: 48 en `src/`, 27 en `public/`, 28 en `docs/` y 50 en el resto. El [manifest de npm](../package.json) ofrece 30 comandos, varios de ellos auxiliares de otros. El objetivo es que una persona encuentre antes dónde editar y cómo comprobar su cambio.

Se revisaron las importaciones locales, las referencias por nombre, las rutas de Vite, la lista de recursos de producción, las pruebas, los flujos de GitHub y los enlaces de la documentación. Una búsqueda vacía identifica un candidato. Antes de borrarlo hay que revisar también rutas dinámicas, comandos de Windows, enlaces externos y usos manuales. No se ha identificado ningún módulo completo de ejecución que pueda borrarse con seguridad.

### 0. Establecer la línea base

1. Registrar `git status -sb`, `git rev-parse HEAD` y `git diff --stat`. Trabajar en una rama local y separar el cambio de rutas de cualquier cambio funcional. Preservar las modificaciones ajenas y los archivos personales.
2. Guardar los resultados de `npm run check` y de las pruebas que protegen la zona que se vaya a tocar. Anotar sistema operativo, versión de Node de [la referencia de CI](../.nvmrc), navegador y bloqueos externos. Si el inicio de sesión no se puede completar, dejar ese recorrido pendiente.
3. Medir tres tareas desde el mismo equipo: localizar dónde cambiar el precio por copia, reproducir un rechazo de respaldo y probar un aviso de mazo con fichas locales. Registrar tiempo, archivos consultados y comandos utilizados. Repetir al final. Al comparar tiempos, distinguir instalación limpia de caché caliente.

**Cierre:** cada candidato tiene un consumidor identificado o una búsqueda reproducible, una prueba asociada y una forma de recuperar la versión anterior.

### 1. Cerrar y retirar documentos terminados

El [plan de migración](plan-migracion-react.md) conserva una tarea abierta de medición. Pasar los recorridos no demuestra cuánto tardan las ediciones. Extraer primero las instrucciones consultadas con frecuencia y conservar en Git el historial de las fases. Evitar otra carpeta de archivo que duplique los documentos.

| Candidato | Evidencia y decisión | Condición para retirarlo de la rama activa |
| --- | --- | --- |
| [fase-2.md](fase-2.md) | El README enlaza el ejercicio de edición de controles. | Conservar el ejercicio reproducible y su resultado en la guía de edición, actualizar el enlace y probar `npm run ui` y `npm run test:ui`. Después retirar el informe histórico. |
| [plan-migracion-react.md](plan-migracion-react.md) | El README lo enlaza. Contiene la matriz de aceptación, instrucciones de edición y la medición pendiente. | Conservar la matriz con sus pruebas y la guía con sus rutas. Registrar la medición o dejar constancia de que se ha decidido omitirla. Después, retirar el plan y corregir sus referencias en el mismo cambio. |
| [prompts-paso-a-paso.md](prompts-paso-a-paso.md) | Lo enlazan el README y este análisis. Varios pasos describen cambios que ya se integraron. | Conservar los procedimientos vigentes para reproducir fallos y verificar resultados. Eliminar las instrucciones de implementación ya resueltas. Si solo repite comandos del README, retirar la guía y sus enlaces. |

Para consultar los informes y la captura anteriores a la entrega A, usa `git ls-tree --name-only b781db0:docs` y después `git show b781db0:docs/<archivo>`. Al retirar otro documento, actualiza sus enlaces y conserva el procedimiento que lo sustituya en el mismo cambio.

**Conservar:** [ejemplo.json](ejemplo.json) se lee desde [la prueba de inventario](../domain-tests/inventory.test.ts). El README utiliza capturas y logotipos. Los [originales de diseño](poke-assets/README.md) sirven para futuras exportaciones. Las imágenes grandes pertenecen a la documentación y quedan fuera del paquete de Hosting. Revisar su uso editorial antes de decidir su destino.

**Cierre:** comprobar enlaces Markdown, imágenes HTML y rutas en los bloques de comandos. Buscar cada nombre retirado en el índice y verificar que solo queden referencias históricas intencionales. Ejecutar `npm test -- inventory` si se mueve algún ejemplo. Usar `git diff --cached --check` y revisar el diff preparado.

### 2. Entrega B · Comandos y espacio local

La [guía de desarrollo](../README.md#desarrollo-local) reúne los comandos de uso diario y separa las pruebas de navegador, la PWA y el despliegue. El [selector de pruebas](../scripts/unit.mjs) sigue admitiendo nombres de módulos como `npm test -- priceLine`. Si una automatización privada usaba el alias de dominio, debe llamar a `npm test` directamente. No se encontraron consumidores en los scripts, accesos de Windows ni flujos de Actions del repositorio.

| Cambio | Evidencia local |
| --- | --- |
| Controles de recursos, contraste y reglas en una sola invocación de Node | En Windows, seis pares de ejecuciones en orden alternado dieron medianas de 3,36 s con tres comandos de npm y 1,20 s con una invocación de Node. Son tiempos del bloque de 14 pruebas, no del proceso completo. Un fallo provocado en una copia temporal señaló el nombre y el archivo. Se restauró el archivo y pasaron las 14 pruebas. |
| Tipos compartidos entre las dos compilaciones | `build` y `build:preview` ejecutan `npm run typecheck`. En el mismo clon, los 28 archivos de la demo conservaron sus rutas y sus firmas SHA-256. Los 30 recursos de producción también coincidieron con la compilación local de referencia. La compilación normal contiene Firebase en `dist/`; la demo conserva los datos ficticios y la marca local en `dist-preview/`. |
| Comprobación desde un clon de la revisión local con los cambios de comandos | Pasaron `npm ci`, `npm test -- priceLine`, `npm run check`, `npm run test:e2e` y `npm run test:preview`. El inicio con `npm run dev` respondió en el puerto de desarrollo con ambos emuladores. Hosting local verificó navegación, persistencia y aislamiento entre dos perfiles. |
| Accesos y plataformas | Los tres accesos de Windows resolvieron su carpeta desde otro directorio y transmitieron el comando y el código de salida a través de un sustituto de npm. Publicación excluida. Falta validar los cambios en Ubuntu y macOS en el [flujo de verificación](../.github/workflows/pilot.yml). |

**Limpieza segura.** Antes de retirar artefactos, detén los procesos que los usan y revisa sus rutas y contenido. Conserva los paquetes de reversión, los informes de fallos, el JDK y los emuladores descargados. Las carpetas ignoradas `dist/`, `dist-preview/`, `test-results/`, `playwright-report/` y `.npm-temp/` pueden contener datos útiles aunque no aparezcan en Git. La limpieza de esta entrega se limita a las copias y registros temporales de esta verificación. No borres la configuración de Firebase ni los datos del navegador.


### 3. Agrupar archivos por consumidor

Los cuatro movimientos se hicieron por separado. Al mover otro módulo con `git mv`, actualiza sus importaciones, enlaces, pruebas y observadores de Vite en el mismo commit.

| Orden | Movimiento realizado | Qué protege el cambio |
| --- | --- | --- |
| 1 | [priceLine.ts](../src/features/pricing/priceLine.ts) a `src/features/pricing/`, junto a [prices.ts](../src/features/pricing/prices.ts) y [valuation.ts](../src/features/pricing/valuation.ts). | Conservar la consulta inyectada y la exportación de [sharedApi.ts](../src/pilot/sharedApi.ts). Ejecutar `npm test -- priceLine` y comprobar precio en lista, visor y registro tras actualizar. |
| 2 | [backupMessages.ts](../src/features/backups/backupMessages.ts) a `src/features/backups/`, junto a [parseBackup.ts](../src/features/backups/parseBackup.ts) y [exportData.ts](../src/features/backups/exportData.ts). | Mantener separados los códigos de validación y los textos de interfaz. Probar restauración válida, cancelación y rechazo con la misma revisión y cantidades. |
| 3 | [DeckReport.tsx](../src/features/decks/DeckReport.tsx) a `src/features/decks/`. | [views.tsx](../src/pilot/views.tsx) conserva el montaje, [analyze.ts](../src/features/decks/analyze.ts) el cálculo y [el servicio](../public/deck-review.js) la caché. Ejecutar `npm run check:rules` y comprobar progreso, reintento y conservación de fichas con respuestas locales. |
| 4 | Se agruparon [productionBuild.ts](../src/build/productionBuild.ts), [precache.ts](../src/build/precache.ts) y [emulatorPage.ts](../src/build/emulatorPage.ts) bajo `src/build/`. | Antes de moverlos, localizar imports, rutas en cadenas de texto, pruebas que leen fuentes, plantillas, filtros de Vite y configuración de integración. Probar desarrollo, producción, emuladores, actualización PWA y demo. Mantener el modo `pilot` mientras haya scripts que lo soliciten. |

**Qué unir y qué mantener separado.** Agrupar archivos por tema ayuda a encontrarlos. Fusionar solo si cambian por el mismo motivo y tienen el mismo ciclo de vida. Por ejemplo, [api.ts](../src/pilot/api.ts) añade la sesión real a [sharedApi.ts](../src/pilot/sharedApi.ts), mientras [demo.ts](../src/preview/demo.ts) comparte la API común. Conservar esa frontera para evitar incluir Firebase real en la demo. Mantener separados los estilos de cada componente y su lógica.

**Cierre:** las rutas antiguas desaparecen de los consumidores, los contratos públicos siguen disponibles y la edición en caliente funciona. Repetir la prueba específica más `npm run check`. Detener el movimiento si obliga a duplicar código o a crear reexportaciones sin consumidores.

### 4. Procesos compartidos

- **Flujos revisados.** [Verificar](../.github/workflows/pilot.yml) y [Publicar](../.github/workflows/firebase-hosting-merge.yml) ejecutan las mismas comprobaciones. Solo varía el orden de instalación de Java y Chromium. Si divergen las comprobaciones, extraer los pasos comunes. Mantener la matriz Linux/macOS y los avisos en Verificar. Solo Publicar usa la cuenta de Hosting y despliega el directorio identificado tras las pruebas.
- **Rama piloto.** La consulta de ramas remotas no mostró `piloto/fases-1-2`. Confirmar su desuso con el equipo antes de retirar el disparador. Conservar las solicitudes de cambios y la ejecución manual.
- **Navegador.** [Interfaz](../playwright.config.ts) y [emuladores](../playwright.pilot.config.ts) mantienen servidores, tiempos y políticas de service workers propios. La interfaz pasa de cuatro a cinco casos al separar [el informe de mazos](../tests/deckReport.spec.ts). La demo local usa dos copias y respuestas interceptadas para verificar progreso, conservación de fichas y reintento sin autenticación externa.
- **Inventario.** Los diez casos de integración mantienen sus nombres. [Restauración](../integration/restore.spec.ts) prepara su cuenta con [los ayudantes existentes](../integration/inventoryHelpers.ts). [Inventario](../integration/inventory.spec.ts) conserva la sincronización, los precios y el aislamiento de cuentas. [Aceptación](../integration/acceptance.spec.ts) mantiene el conflicto entre dos sesiones.

**Cierre:** la suite conserva su cobertura y cada fallo indica el comando para repetirlo. Si se modifica CI, verificar la matriz en una solicitud de cambios y el artefacto de publicación solo tras autorizar el envío a `main`. Un resultado local no acredita un despliegue.

### 5. Reducir API y complejidad solo con evidencia

- **API interna.** [documents.ts](../src/features/inventory/documents.ts) conserva las ocho llamadas a `objectData`. Se retiró únicamente su exportación. Se revisaron `git grep -n -F -- 'objectData'`, las importaciones de documentos, los módulos de producción y demo y las cargas dinámicas. El paquete es privado. La búsqueda externa se limitó a los proyectos vecinos de Documentos y no encontró consumidores.
- **Registro.** Antes, para comprobar el nombre que prevalece y el total había que ejecutar el controlador de [application.html](../src/application.html) y su auxiliar de combinación en dos puntos distintos. Se ejecutó la [prueba de caracterización](../domain-tests/inventory.test.ts) con el código original antes de moverlo. Ahora [registerCard](../src/features/inventory/operations.ts) recibe el inventario y la fila capturada. Devuelve el siguiente inventario, el incremento y el total. Se eliminaron diez líneas del HTML y se añadieron tres. La preparación evita clonar todos los grupos y filas. El formulario conserva validación, mensaje, foco y la única llamada a guardar. La [sesión](../src/services/inventorySession.ts) sigue enviando solo el incremento al repositorio. Para editar la regla basta un archivo y `npm test -- inventory`.
- **Decisiones.** Los filtros ya tienen su propia [función de dominio](../src/features/inventory/filterCards.ts). Se descartaron otra extracción y la limpieza periódica. [El análisis](../src/features/decks/analyze.ts) mantiene sus dependencias explícitas y [el servicio](../public/deck-review.js) conserva consultas y caché. Los cambios de reglas requieren fuente oficial y revisión humana.

#### Medición de las tres tareas

Windows, Node 24.22.0, Chrome 159. Mismo equipo, dependencias instaladas y caché caliente. Referencia local `4fd8e86` con los cambios pendientes de entregas anteriores. Se midió una ejecución por tarea con `Stopwatch`, incluido el arranque del proceso.

| Tarea y archivo consultado | Comando | Antes | Después |
| --- | --- | ---: | ---: |
| Localizar el formato en [priceLine.ts](../src/features/pricing/priceLine.ts) | `git grep -n -F -- 'MXN por copia' src/features/pricing` | 132 ms | 145 ms |
| Rechazo en [inventory.test.ts](../domain-tests/inventory.test.ts) | `node --test --test-name-pattern='El respaldo distingue' domain-tests/inventory.test.ts` | 483 ms | 508 ms |
| Aviso y caché en [rules.test.mjs](../scripts/rules.test.mjs) | `node --test --test-name-pattern='La vista, la actualización' scripts/rules.test.mjs` | 1497 ms | 1978 ms |

Los tres recorridos conservaron sus comandos y resultados. La segunda medición coincidió con otras pruebas en ejecución. Los tiempos aumentaron y una muestra por tarea no permite atribuir el cambio al código. La mejora comprobable es poder probar el registro sin montar la pantalla ni iniciar sesión. Para revertirlo, recuperar juntos el controlador, la operación, la API compartida y su prueba a partir de la referencia local.

### Archivos pequeños que sí se usan

| Archivo | Dependencia que justifica conservarlo |
| --- | --- |
| [index.html](../index.html), [main.tsx](../src/main.tsx) y [Examples.tsx](../src/Examples.tsx) | [Playwright](../tests/startExamples.ts) inicia Vite en modo `examples` para [las pruebas de la galería](../tests/examples.spec.ts). La misma entrada se abre con `npm run ui`. |
| [sdk.js](../sdk.js) y [api.ts](../src/pilot/api.ts) | [Vite](../vite.config.ts) lee ambos archivos por ruta para el SDK local. La compilación con Firebase los importa en el módulo generado. La prueba de actualización carga el SDK histórico desde Git. |
| [application.html](../src/application.html), [deck-review.js](../public/deck-review.js) y [productionBuild.ts](../src/build/productionBuild.ts) | [Vite](../vite.config.ts) carga la página fuente. El ensamblador integra el servicio de fichas y el [exportador](../src/features/backups/exportData.ts) usa su lectura y análisis. |
| [register-worker.ts](../src/register-worker.ts), [sw.js](../src/sw.js) y [precache.ts](../src/build/precache.ts) | El ensamblador genera el listado a partir del paquete y lo inserta en la plantilla del trabajador. [La prueba de actualización](../integration/upgradeServer.ts) recupera la versión clásica con `git show` desde `037bc33`. Conservar el historial completo en ambos flujos. |
| [smoke.mjs](../smoke.mjs) y [la prueba de caché PWA](../scripts/check-pwa.mjs) | `npm run test:inventory` comprueba el arranque en desarrollo y compilado. `npm run test:pwa` simula dos actualizaciones fallidas y la recuperación de la caché. |
| [La versión de Node](../.nvmrc) y [.node-version](../.node-version) | [Verificar](../.github/workflows/pilot.yml) y [Publicar](../.github/workflows/firebase-hosting-merge.yml) leen `.nvmrc`. Ambas referencias coinciden. Mantenerlas sincronizadas hasta confirmar qué gestores locales usan `.node-version`. |

### Entregas y control del riesgo

Las pruebas se ejecutaron en Windows. Cada hash identifica el cambio que se puede revertir por separado. Las comprobaciones de conjunto incluyen también los cambios posteriores indicados en la tabla.

| Entrega y commit | Consumidor verificado | Comando y resultado local | Pendiente |
| --- | --- | --- | --- |
| B · Procesos, `3c9787e` | [Scripts de npm](../package.json) y accesos de Windows | `npm run check` pasó y compiló producción. El bloque de 14 controles pasó de 3,36 a 1,20 s de mediana. `npm run test:preview` verificó 28 recursos y dos perfiles aislados. | Confirmar Ubuntu y macOS en la siguiente solicitud de cambios. |
| C · Precios, `d9d92e7` | [API compartida](../src/pilot/sharedApi.ts) y [vistas de inventario](../integration/inventory.spec.ts) | `npm test -- priceLine` pasó. `npm run test:pilot` verificó el precio en lista, visor y registro. | Al revertir, revisar la ruta del import y repetir la prueba de precios. |
| C · Respaldos, `a11cd8c` | [Restauración](../integration/restore.spec.ts) mediante la API compartida | `npm test -- inventory` pasó los ocho casos. `npm run test:pilot` verificó restauración, cancelación y rechazo sin cambios de revisión. | Al revertir, localizar el caso por título si se movió de archivo. |
| C · Mazos, `c7f7bb0` | [Vista React](../src/pilot/views.tsx) e [informe local](../tests/deckReport.spec.ts) | `npm run check` incluyó las reglas y la compilación. `npm run test:ui -- tests/deckReport.spec.ts` pasó con progreso, fallo y reintento. | Conservar la prueba del informe al resolver conflictos con el antiguo recorrido de inventario. |
| D · Compilación, `4fd8e86` | [Vite](../vite.config.ts), [actualización](../integration/upgradeServer.ts) y demo | `npm run test:e2e` pasó con 4 casos de interfaz, 10 de integración y 1 de caché en la revisión del movimiento. `npm run test:preview` confirmó el aislamiento. | Repetir la prueba de actualización si cambia la lista de recursos. |
| D · Recarga, `4560cf6` | [Página local de Vite](../vite.config.ts) y [comprobación de arranque](../smoke.mjs) | `npm run test:pilot` pasó en desarrollo y compilado. En la copia de prueba, cuatro ediciones produjeron cuatro recargas sin errores. | Comprobar la recarga al cambiar las rutas que observa Vite. |
| D · Pruebas, `6199dbf` y `d81282b` | [Interfaz](../playwright.config.ts) y [emuladores](../playwright.pilot.config.ts) | `npm run test:ui` pasó 5 casos frente a 4. Tras esperar en vano la ventana de acceso en la primera ejecución, `npm run test:pilot` pasó los 10 casos y la prueba de caché con acceso al SDK. | Mantener las dos configuraciones y revisar los tiempos en la matriz de CI. |
| 5 · Inventario, `c2b9e5b` y `e22d3c9` | [Documentos](../src/features/inventory/documents.ts) y [registro](../src/features/inventory/operations.ts) | `npm test -- inventory` pasó los ocho casos, incluidos documentos anteriores y registro de copias. | Al revertir el registro, revisar la API compartida y la llamada desde el formulario. |

La [comparación de tareas](#medición-de-las-tres-tareas) mostró tiempos mayores en la segunda ejecución. Se detuvo la extracción después del registro de cartas. La revisión de importaciones de C y D se puede repetir con `git grep -n -E "src/pilot/(priceLine|backupMessages|DeckReport|emulatorPage|precache|productionBuild)" -- src scripts integration vite.config.ts domain-tests`. La búsqueda devolvió cero coincidencias.

**Reversión.** Con el árbol limpio, identifica el commit integrado que causó la regresión y ejecuta `git revert <hash>`. Si hay cambios posteriores sobre el mismo consumidor, revisa el conflicto antes de continuar. Repite la prueba de la fila, `npm run check` y las pruebas de actualización y demo cuando cambie el empaquetado. Conserva el inventario, las cuentas, la persistencia de Firestore y la caché de usuarios.

## Contexto del análisis original

La migración funcional está implementada y publicada desde `origin/main` (`0d5c72c`). La presentación de la aplicación usa vistas React y la lógica de inventario se reparte entre módulos de dominio, sesión y repositorio. La integración de producción todavía conserva HTML y JavaScript de coordinación, por lo que el estado es una migración funcional cerrada con algunas oportunidades de simplificación, no una reescritura total de cada archivo.

Para cerrar una tarea local se necesita un consumidor en funcionamiento y una prueba pertinente.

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

- **Respaldos.** [El validador](../src/features/backups/parseBackup.ts) distingue los errores por código. [El importador](../src/application.html) muestra [avisos específicos](../src/features/backups/backupMessages.ts) y pide confirmación antes de guardar. Las [pruebas de dominio](../domain-tests/inventory.test.ts) comprueban los códigos y la [prueba de restauración](../integration/restore.spec.ts) verifica que un rechazo conserve la revisión y los datos exportados.
- **Análisis de mazos.** [El motor](../public/deck-review.js) usa [el análisis](../src/features/decks/analyze.ts), la [clasificación](../src/features/decks/classifyDeckCard.ts) y las [marcas especiales](../src/features/decks/specialFlags.ts) para preparar el informe que también recibe la [exportación](../src/features/backups/exportData.ts). Las [pruebas de reglas](../scripts/rules.test.mjs) comprueban composición, mensajes, formatos y reimpresiones con fichas locales.
- **Informe React.** [La compilación de producción](../src/build/productionBuild.ts) incluye el motor completo. [La vista](../src/pilot/views.tsx) pasa a [DeckReport](../src/features/decks/DeckReport.tsx) el informe, el progreso, el estado del botón y la acción de actualizar. La [prueba de la entrada de producción](../scripts/rules.test.mjs) detecta si se vuelve a recortar el motor. En Chrome se comprobó con datos locales que la composición cambia al actualizar y que un fallo conserva la última ficha.
- **Precio por copia.** [La aplicación](../src/application.html) conecta [createPriceLine](../src/features/pricing/priceLine.ts) con la consulta y las tasas de [precios](../src/features/pricing/prices.ts) a través de la [API compartida](../src/pilot/sharedApi.ts). La lista de [cartas](../src/pilot/Cards.tsx), el [visor](../src/pilot/Viewer.tsx) y la vista previa del registro siguen usando `priceLine(key, full)`. La [prueba de precio](../domain-tests/priceLine.test.ts) comprueba la ausencia de precio, los formatos breve y detallado, USD, EUR y la actualización de la ficha. Se ejecuta con `npm test -- priceLine`.

## Riesgos que siguen presentes

### Estructura de la entrada de producción

[productionBuild.ts](../src/build/productionBuild.ts) sigue dependiendo del orden de los scripts, los estilos y el inicio de sesión de [application.html](../src/application.html). [Vite](../vite.config.ts) también sirve el motor en desarrollo. Si cambia la entrada, conserva los chequeos que protegen esas dependencias y comprueba el arranque en desarrollo y producción.

### Reimpresiones y legalidad

[deck-review.js](../public/deck-review.js) gestiona la caché y consulta las fichas y las posibles reimpresiones. Una búsqueda incompleta deja la legalidad pendiente. Al cambiar este flujo, verifica que un fallo conserve la ficha anterior y que el informe pida confirmar las equivalencias antes de darlas por válidas.

### Coordinación de la aplicación

[application.html](../src/application.html) sigue coordinando sesión, navegación, formularios y acciones de [las vistas React](../src/pilot/views.tsx). El formato del precio ya tiene su propio módulo. Si cambia un flujo, comprueba qué vistas lo consumen y que las escrituras sigan pasando por la misma sesión.

## Qué conservar

- El modelo de Firestore, sus reglas y el formato de respaldos v2.
- Una sola suscripción y una sola ruta de escritura por sesión.
- Las pruebas de dominio para cálculos, Playwright para interacción/accesibilidad y emuladores para concurrencia y persistencia.
- La publicación desde `dist/`, la verificación de recursos y los ensayos de actualización PWA.
- Revisión humana de reglas competitivas, listas de prohibición y cambios visuales significativos.

No se recomienda añadir otra capa global de estado, cambiar de base de datos, repetir la migración React ni emprender una reescritura completa del HTML. La simplificación restante debe ser incremental y guiada por los riesgos concretos anteriores.
