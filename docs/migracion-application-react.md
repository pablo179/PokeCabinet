# PokéCabinet · Migración gradual de application.html a React

**Objetivo.** Poder cambiar un formulario, una pantalla o una operación desde su archivo de funcionalidad, con tipos y una prueba local. Al final, el HTML solo describe el documento, sus metadatos y el contenedor de React. La compilación, la aplicación con emuladores y la demo siguen compartiendo las mismas pantallas.

**Estado actual.** Las entregas 1 a 8b se verificaron localmente. Las entregas se agruparon en un solo commit.

## El recorrido de una acción hoy

[CardRegistration](../src/ui/CardRegistration.tsx) conserva la expansión, el número, el nombre, la cantidad y el grupo seleccionado. [La captura](../src/features/inventory/cardRegistration.ts) prepara la fila y [la vista previa](../src/features/inventory/duplicateNotice.ts) calcula el aviso. Al confirmar, el formulario entrega una sola fila a `submitCard` en [acciones](../src/startApplication.ts). La sesión conserva la ruta de escritura existente. Solo se limpia el formulario tras confirmar el guardado.

| Responsabilidad | Consumidor actual | Destino de la decisión |
| --- | --- | --- |
| Dibujo y eventos de cada pantalla | [Aplicación](../src/ui/Application.tsx), [pantallas](../src/ui/Screens.tsx) y [cartas](../src/ui/Cards.tsx) | El componente controla su borrador, selección y foco. Recibe los datos y acciones por propiedades. |
| Cantidades, identidades y revisiones | [Modelo](../src/features/inventory/model.ts), [operaciones](../src/features/inventory/operations.ts) y [documentos](../src/features/inventory/documents.ts) | Probar las funciones de dominio con entradas explícitas. |
| Cuenta, inventario y escrituras | [Cuenta](../src/ui/AccountNavigation.tsx), [identidad](../src/services/accountSession.ts), [sesión](../src/services/inventorySession.ts) y [repositorio](../src/services/inventoryRepository.ts) | Mantener una escucha y una ruta de escritura por sesión. Las vistas solicitan cambios. |
| Construcción de la página | [Vite](../vite.config.ts), [entrada](../src/index.html) y [paquete](../src/build/applicationBuild.ts) | Resolver un solo adaptador por destino y comprobar los módulos y recursos generados. |

[Application](../src/ui/Application.tsx) mantiene una raíz para inicio, grupo, registro e inventario. Las actualizaciones del mismo formulario conservan el borrador y la selección. [mountViews.tsx](../src/ui/mountViews.tsx) aún monta el encabezado, la cuenta, los diálogos de edición y el informe del mazo.

## Entrega 1 · Aviso de carta repetida y botón de guardado

**Ejemplo de aceptación.** En un grupo con tres copias de `MEG 076`, escribe `MEG 76` y cantidad 1. Antes de enviar, el aviso debe mostrar las ubicaciones, el total de 3 a 4 y el destino. Al confirmar debe quedar una sola fila con cuatro copias. Cambiar de grupo modifica el destino del aviso y conserva el borrador.

- [x] **1a.** Se amplió [aceptación](../integration/acceptance.spec.ts) antes de la extracción. El caso pasó con el HTML original y se repitió tras la migración. Cubre carta nueva, duplicado, cantidad inválida, dos grupos y texto con caracteres especiales.
- [x] **1b.** [duplicateNotice.ts](../src/features/inventory/duplicateNotice.ts) devuelve las ubicaciones, destino, cantidad previa y total previsto. [Inventario](../domain-tests/inventory.test.ts) verifica el cálculo y la ausencia de mutaciones.
- [x] **1c.** [CardRegistration.tsx](../src/ui/CardRegistration.tsx) renderiza el aviso accesible y el botón. Los nombres se muestran como texto y la cantidad inválida conserva el total anterior.
- [x] **1d.** [La aplicación](../src/ui/Application.tsx) actualiza la raíz del formulario sin remontar la página. [La prueba entre sesiones](../integration/inventory.spec.ts) comprueba el aviso al cambiar las copias desde otro dispositivo y conserva el foco y la edición manual.

**Casos que pueden fallar en silencio.** Buscar cada llamada a `preview()`. Los botones de cantidad, el autocompletado, la creación de grupo en línea y una instantánea remota pueden actualizar valores sin emitir un evento de teclado. Al recibir un inventario más reciente, recalcular las coincidencias con los datos nuevos y conservar el número y el nombre escritos. Respetar el borrador entre 1023 y 1024 px. Una respuesta tardía del catálogo debe respetar una edición manual.

**Frontera vigente.** `registerCard` y `save()` siguen preparando y guardando la operación. [Application](../src/ui/Application.tsx) reacciona al cambio de usuario y al inventario. [El adaptador de Firebase](../src/backends/firebase.ts) prepara la identidad y el repositorio. [Las acciones](../src/startApplication.ts) coordinan guardado, diálogos, precios y mazos.

**Prueba corta.** Con `npm run dev` activo y la compilación de prueba preparada por `npm run check`, usar `npm test -- inventory` y `npx playwright test integration/acceptance.spec.ts integration/inventory.spec.ts`. Interceptar el catálogo con [los ayudantes de inventario](../integration/inventoryHelpers.ts).

**Enlace retirado en 2a.** El formulario ya no usa `preview()` ni `capture()` para leer campos del DOM. Los cambios de cantidad, la edición y las actualizaciones remotas recalculan el aviso en React.

## Entregas siguientes

Cada fila es independiente para revisión y reversión. Si la fila incluye varios pasos, terminar el primero con su prueba antes de iniciar el siguiente.

| Orden | Trabajo y código que se puede retirar | Evidencia de cierre |
| --- | --- | --- |
| 2a · Hecha · Formulario | [CardRegistration](../src/ui/CardRegistration.tsx) y [PrintingFields](../src/ui/PrintingFields.tsx) manejan selección, cursor, cantidades y envío. | El segundo registro suma copias. Se conservan expansión y grupo, el número recupera el foco y la cantidad vuelve a uno. |
| 2b · Hecha · Catálogo | [Sugerencias locales](../src/features/inventory/suggestSets.ts), [consulta](../src/services/cardLookup.ts) y [ficha](../src/ui/CardLookupPreview.tsx). | Teclado, cancelación de consultas obsoletas, precio, nombre manual, imagen ausente y alta manual con el catálogo caído. Véanse [aceptación](../integration/acceptance.spec.ts) y [dos sesiones](../integration/inventory.spec.ts). |
| 2c · Hecha · Panel de destino | [DestinationPanel](../src/ui/DestinationPanel.tsx) comparte [filtros](../src/ui/CardFilters.tsx) y [cartas](../src/ui/Cards.tsx) con el inventario. | El destino conserva búsqueda, expansión, orden y desplazamiento al guardar. Cambiar de grupo reinicia sus filtros y mantiene el borrador. La lista permite ajustar copias a 1024 px y se oculta a 1023 px. |
| 3 · Hecha · Listas y filtros | [Cards](../src/ui/Cards.tsx) comparte búsqueda, [filtros](../src/ui/CardFilters.tsx), resultados y selección por clave entre grupo, inventario y panel de destino. [La aplicación](../src/ui/Application.tsx) conservan la raíz al actualizar el mismo grupo o inventario. | [Aceptación](../integration/acceptance.spec.ts) verifica filtros después de editar. [Inventario](../integration/inventory.spec.ts) cubre ubicación, foco, pulsación larga y traslado. [Controles](../integration/controls.spec.ts) cubre cantidad exacta y última copia. |
| 4 · Hecha · Diálogos y respaldos | [Backup](../src/ui/Screens.tsx) controla el borrador y la apertura y cierre de [Restore](../src/ui/Dialogs.tsx). [prepareRestore](../src/features/backups/prepareRestore.ts) valida el archivo y prepara la incorporación de un grupo o el reemplazo del inventario. Solo la confirmación llama a `save()`. | [Restauración](../integration/restore.spec.ts) comprueba rechazo, cancelación, Escape, devolución de foco y una sola revisión ante dos envíos. Los demás diálogos siguen usando el adaptador de vistas. |
| 5 · Hecha · Navegación y avisos | [Application](../src/ui/Application.tsx) conserva la pantalla y el grupo, coordina la [navegación](../src/ui/AccountNavigation.tsx) y controla la duración del aviso. [El visor](../src/ui/CardDialog.tsx) gestiona el diálogo y cancela sus consultas al cerrar. | [Aceptación](../integration/acceptance.spec.ts) cubre el atajo y el borrador. [Inventario](../integration/inventory.spec.ts) verifica el salto a la ubicación. [Accesibilidad](../integration/accessibility.spec.ts) recorre los botones de regreso en móvil, el aviso, Escape y el foco en ambos temas. |
| 6 · Hecha · Sesión y cuenta | [Account](../src/ui/AccountNavigation.tsx) lee la [instantánea](../src/services/sessionState.ts) con `useSyncExternalStore`. [El observador de cuenta](../src/services/accountSession.ts) cierra el repositorio antes de cambiar de usuario. La [demo](../src/backends/demo.ts) usa el mismo contrato con almacenamiento local. | [Sesión](../domain-tests/session.test.ts) comprueba identidad estable, suscriptores y cierre. [Aceptación](../integration/acceptance.spec.ts) cambia de cuenta con una lectura pendiente y verifica el conflicto. [Inventario](../integration/inventory.spec.ts) cubre totales, desconexión y reconexión. Se verificó [la actualización](../integration/upgrade.spec.ts) y los totales compartidos. |
| 7 · Hecha · Tema y estilos | [El arranque](../public/theme.js) aplica la preferencia antes del módulo principal. [Header](../src/ui/AccountNavigation.tsx) usa [useTheme](../src/theme.ts) para seguir el sistema hasta una elección manual y guardarla en `pokecabinet.theme`. [El CSS Module](../src/ui/Header.module.css) utiliza [la paleta](../src/build/palettePlugin.ts). El CSS común se trasladó a [application.css](../src/styles/application.css). | [Controles](../integration/controls.spec.ts) verifica el inicio con el módulo bloqueado, almacenamiento restringido, persistencia, teclado e iconos. [Accesibilidad](../integration/accessibility.spec.ts) cubre foco, tacto y contraste a 320 px en ambos modos. |
| 8 · Hecha · Arranque | [main.ts](../src/main.ts) carga el arranque con el adaptador seleccionado por Vite. Las reglas y la caché se importan como módulo. | [Arranque](../scripts/check-startup.mjs), [actualización](../integration/upgrade.spec.ts) y [demo](../scripts/check-preview.mjs). |

## Retirada de archivos de prioridad media

**Decisión.** Desarrollar con `npm run dev` y verificar con `npm run check`. Las cuatro pruebas de la galería ya se trasladaron a la aplicación con emuladores. El informe de mazos sigue usando fichas locales en una demo aislada dentro de la misma suite. La migración de pantallas puede avanzar sin esperar al cambio de entrada de Vite.

### Inventario y sustitutos

Para recuperar el código anterior, consultar `git log --all -- <ruta>` y `git show <commit-anterior>:<ruta>`.

| Archivo original | Estado | Qué lo sustituye y qué comprobar antes de cerrar |
| --- | --- | --- |
| `src/Examples.tsx` | Retirado | [Los controles](../integration/controls.spec.ts) crean el mazo en la aplicación real. Confirmar que cancelar mantiene la revisión y un guardado de varios tipos la incrementa una vez. |
| `src/App.module.css` | Retirado | Comprobar que las vistas reales conservan sus propios estilos y que el control de [cantidad](../src/components/QuantityControl.tsx) y su CSS se siguen usando en cartas y energías. Revisar los dos temas y el desbordamiento en móvil. |
| `src/main.tsx` | Retirado | [Vite](../vite.config.ts) sirve la aplicación con emuladores. Buscar referencias en entradas HTML, TypeScript, observadores y recursos compilados. Eliminar el montaje de la galería no implica quitar las raíces activas de [mountViews.tsx](../src/ui/mountViews.tsx). |
| `tests/examples.spec.ts` | Retirado | [controls.spec.ts](../integration/controls.spec.ts) conserva dos recorridos de energías, uno de cantidad y tres de tema. Comparar las aserciones, además del recuento. Revisar el caso de desactivación descrito abajo. |
| `tests/startExamples.ts` | Retirado | [El arranque común](../integration/startTestServers.ts) prepara desarrollo y la versión compilada. Verificar que ambas respondan y se cierren al finalizar. Retirar toda referencia al modo `examples` y al puerto de la galería. |
| `playwright.config.ts` | Conservar | Es la [configuración única](../playwright.config.ts). Incluye directorio de integración, navegador, idioma, servidor y política de service workers. El ensayo de actualización permite el trabajador en su propio contexto. |
| `playwright.pilot.config.ts` | Retirado | Revisar `tsconfig.json`, scripts de npm y los dos flujos de CI. La instalación de Java y Chromium debe preceder a `npm run check`. Ejecutar el recorrido de navegador una sola vez por trabajo. |
| `tests/deckReport.spec.ts` | Trasladado | [integration/deckReport.spec.ts](../integration/deckReport.spec.ts) prueba progreso, fallo, conservación y reintento. Mantener las consultas interceptadas y el bloqueo del service worker en este caso. Conservar la función de prueba al retirar la ruta anterior. |
| `index.html` raíz | Retirado | [src/index.html](../src/index.html) genera directamente `dist/index.html`. |

### Comprobación de la retirada local

1. Ejecutar `npx playwright test --list` desde la raíz. Como referencia, antes había 5 casos de interfaz y 10 de integración. La configuración unificada descubre 15 casos en 7 archivos. Comparar por escenario al añadir pruebas nuevas.
2. En [controles](../integration/controls.spec.ts), revisar ambos temas, iconos, foco, áreas táctiles, límites e incrementos. Probar con teclado el ajuste exacto, el retorno del foco y la cancelación y aceptación de una única confirmación al retirar la última copia. Probar también la elección manual de tema tras una recarga.
3. **Cobertura por revisar.** La galería podía forzar tres botones deshabilitados mediante una propiedad que la pantalla de cartas no utiliza. Los casos de límite máximo y entrada inválida prueban otras condiciones. Buscar consumidores de `disabled` en [QuantityControl](../src/components/QuantityControl.tsx) y sus invocaciones. Si hay una situación real que bloquee los tres botones, probarla en esa pantalla. Si la opción solo servía al ejemplo, valorar retirar esa propiedad en un cambio independiente, conservando los límites y la validación de campos.
4. Ejecutar `npm run check` con `npm run dev` activo y después con ambos emuladores detenidos. En la primera ejecución la aplicación debe seguir disponible. En la segunda, los emuladores temporales deben cerrarse al terminar. Ambos recorridos pasaron en Windows con Chrome. En CI queda confirmar Ubuntu y macOS.
5. Revisar `git status --short`, `git diff --cached --name-status` y `git diff --cached --check`. Confirmar que se incluyen las pruebas nuevas, el arranque compartido y los cambios de CI. Buscar en el código, los scripts y los flujos las rutas de la tabla. Las menciones históricas en este inventario son intencionadas.

### Entrega 8b · Entrada única

Antes y después del cambio, `/` y `/index.html` entregan la misma página en desarrollo y en los tres paquetes. En desarrollo, Vite carga el CSS y el módulo principal en lugar de los scripts locales clásicos. Las compilaciones mantienen tema, iconos, manifiesto, CSS y módulos con hash en la [precaché](../src/build/precache.ts). Solo producción y pilot incluyen Firebase y Firestore. El [adaptador clásico](../integration/classicPage.ts) se limita a la prueba de actualización desde Git.

### Entrega independiente · Configuración de Firebase

[Firebase](../firebase/) reúne [Hosting estable](../firebase/firebase.json), [demo](../firebase/firebase.preview.json), [emuladores](../firebase/firebase.emulators.json), [reglas](../firebase/firestore.rules) y [proyecto predeterminado](../firebase/.firebaserc). La CLI usa como raíz el directorio del archivo de configuración. Ejecutar los comandos de npm desde la raíz del repositorio.

[La preparación de Hosting](../scripts/stage-hosting.mjs) copia los archivos compilados dentro de esa raíz. La demo usa `firebase/dist-preview/`. [El flujo de publicación](../.github/workflows/firebase-hosting-merge.yml) conserva el artefacto identificado en `dist/` y prepara `firebase/dist/` después de identificar la versión. El proyecto y las reglas se conservan. La prueba local de Hosting se realiza con un proyecto ficticio.

## Dependencias que pueden romper una entrega

| Antes de cambiar… | Revisar primero |
| --- | --- |
| El orden de los scripts o el bloque de estilos | [El ensamblador](../src/build/applicationBuild.ts) conserva el script de tema antes del módulo principal y espera dos scripts en línea, el motor de mazos en una posición concreta y un bloque de estilos. El [arranque local](../scripts/check-startup.mjs) comprueba llamadas concretas de las vistas. Sustituir cada comprobación textual por una prueba del contrato que protege antes de quitarla. |
| El acceso, la creación de sesión o la cuenta | Probar [producción](../src/backends/production.ts), [emuladores](../src/backends/emulators.ts) y [demo](../src/backends/demo.ts). La demo debe seguir sin credenciales ni SDK real. |
| Las reglas de mazos | [Las pruebas de reglas](../scripts/rules.test.mjs) importan el motor directamente. Mantener el [análisis](../src/features/decks/analyze.ts) compartido con el informe y la exportación. La caché y la consulta siguen en [el servicio](../src/services/deckReview.js). Usar fichas locales. Una modificación de reglas requiere fuente oficial y revisión humana. |
| Un identificador o una raíz React | Comprobar selectores en la aplicación, CSS, [vistas](../src/ui/mountViews.tsx) e integración. La raíz de [Application](../src/ui/Application.tsx) usa `flushSync` al cambiar de pantalla para poder enfocar la ubicación de inmediato. Liberar el informe del mazo antes de retirar su contenedor. |
| La sesión de prueba o el precio | La compilación con emuladores expone la sesión y la consulta de precios para los recorridos de integración. Revisar esos consumidores antes de cambiar sus nombres. Comprobar que sigan fuera del paquete publicado. |

## Cuándo cerrar una entrega

1. Anotar el consumidor, los selectores que va a dejar de usar y una prueba que pase con el comportamiento anterior. Para investigar un defecto, registrar primero cómo reproducirlo.
2. Cambiar una responsabilidad. Las vistas reciben datos y acciones tipadas. Los cálculos se prueban sin navegador. Usar estado local para borradores y datos derivados para totales. Mantener el modelo de Firestore, las reglas, el formato de respaldo y las claves locales.
3. Buscar referencias con `git grep -n -F -- 'nombre'` y revisar también archivos nuevos con `git status --short`. Retirar el código sustituido cuando dejen de usarlo los recorridos reales. No dejar dos rutas de guardado ni dos controladores sobre el mismo elemento.
4. Ejecutar la prueba específica y `npm run check`. Añadir `npm run test:preview` si cambia el arranque, la demo o el empaquetado. Revisar `git diff --check` y probar teclado, móvil y ambos temas cuando cambie la interfaz.
5. Registrar el commit, los resultados y lo pendiente en la tabla. Si una entrega integrada causa una regresión, revertir su commit con `git revert <hash>` y repetir el caso. Conservar las cuentas y los datos del usuario.

| Entrega | Commit | Prueba y resultado | Pendiente |
| --- | --- | --- | --- |
| Galería y configuración de pruebas | — | 15 recorridos locales en una configuración | Verificar el caso de desactivación y la matriz de CI. |
| 8 y 8b · Arranque y entrada | Commit de migración | `npm run check` y `npm run test:preview`. En desarrollo, pilot, producción y demo, `/` y `/index.html` devolvieron el mismo HTML y todos los recursos enlazados respondieron con HTTP 200. | Entrada raíz retirada. Publicación pendiente. |
| 1a–1d · Aviso y botón | Commit de migración | `npm run check` pasó con 25 pruebas de Node, 15 de navegador y 1 de caché PWA. | Entrega 2a: retirar el enlace temporal al migrar el borrador. |
| 2a–2c · Alta de cartas | Commit de migración | `npm run check`: 27 pruebas de Node, 17 de navegador y 1 de caché PWA. `npm run test:preview`: 28 recursos y dos perfiles aislados. | Entrega 3 verificada localmente. |
| 3 · Listas y filtros | Commit de migración | `npm run check`: 27 pruebas de Node, 17 de navegador y 1 de caché PWA. `npm run test:preview`: 28 recursos y dos perfiles aislados. | Entrega 4 comprobada localmente. |
| 4 · Restauración | Commit de migración | `npm run check`: 27 pruebas de Node, 17 de navegador y 1 de caché PWA. | Entrega 5 verificada localmente. |
| 5 · Navegación y avisos | Commit de migración | `npm run check`: 27 pruebas de Node, 17 de navegador y 1 de caché PWA. `npm run test:preview`: 28 recursos y dos perfiles aislados. | Entrega 6 comprobada localmente. |
| 6 · Sesión y cuenta | Commit de migración | `npm run check`: 29 pruebas de Node, 18 de navegador y 1 de caché PWA. `npm run test:preview`: 28 recursos y dos perfiles aislados. | Entrega 7 verificada localmente. |
| 7 · Tema y estilos | Commit de migración | `npm run check`: 29 pruebas de Node, 20 de navegador y 1 de caché PWA. `npm run test:preview`: 29 recursos y dos perfiles aislados. | Arranque verificado localmente. |

**Resultado.** El documento conserva los metadatos y los contenedores. React y los servicios gestionan sesión, inventario, formularios y navegación. Vite ensambla los tres destinos mediante importaciones explícitas.
