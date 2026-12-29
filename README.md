<div align="center">
  <h1>
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/poke-assets/logo-dark.svg">
      <img src="docs/poke-assets/logo-light.svg" width="440" alt="PokéCabinet">
    </picture>
  </h1>
  <p>Organiza tu colección física de Pokémon TCG y encuentra cada copia en su caja, carpeta o mazo.</p>

  <a href="https://coucat-c1433.web.app/"><strong>Abrir PokéCabinet</strong></a> ·
  <a href="#primeros-pasos">Primeros pasos</a> ·
  <a href="#desarrollo-local">Desarrollo local</a> ·
  <a href="#despliegue">Despliegue</a>
</div>

## PokéCabinet en móvil y escritorio

PokéCabinet es una aplicación web instalable para organizar cartas físicas de Pokémon TCG. Cada copia pertenece a un solo grupo. Puedes consultar la colección desde el celular, registrar cartas en la computadora y sincronizar los cambios con tu cuenta de Google.

<p align="center">
  <img src="docs/home-light.png" width="32%" alt="Inicio en tema claro con una colección y un mazo oficial">
  <img src="docs/home-dark.png" width="32%" alt="Inicio en tema oscuro con el mismo inventario">
  <img src="docs/inventario.png" width="30%" alt="Inventario general con las ubicaciones de Riolu">
</p>

Si tienes tres Riolu en una caja y cuatro en un mazo, **Inventario general** muestra siete y te indica dónde están. Si pasas dos del mazo a la caja, el reparto cambia a cinco y dos. El total sigue siendo siete.

Pulsa la luna o el sol en la cabecera para alternar entre modo oscuro y claro. Hasta que elijas, se usa el tema del sistema. Tu elección se guarda en este navegador y es independiente de los demás dispositivos. En modo claro, los botones principales son de color petróleo sobre marfil. En modo oscuro, son de bronce sobre grafito. El álbum distingue las colecciones, las cartas alineadas con estrella identifican los mazos oficiales y las cartas en abanico los informales.

## Primeros pasos

1. Abre [PokéCabinet](https://coucat-c1433.web.app/) e inicia sesión con Google. Usa la misma cuenta en todos tus dispositivos.
2. Pulsa **Crear grupo** y ponle el nombre de una ubicación física, por ejemplo, *Caja azul*.
3. En **Agregar carta**, selecciona el grupo y escribe la expansión y el número impresos. Para Riolu puedes introducir `MEG` y `076`. Si escribes `076132`, la app inserta la barra y muestra `076/132`.
4. Comprueba el nombre y la imagen cuando estén disponibles. La cantidad inicial es una copia. Si la carta ya existe, revisa el reparto y pulsa **Sumar** para añadir las nuevas copias.
5. Abre **Inventario general** para buscar por nombre, código, número o grupo. Pulsa una ubicación para ir al registro correspondiente.

**Cómo se identifica una carta.** La clave combina expansión y número de colección. `MEG 76`, `MEG 076` y `MEG 076/132` representan la misma carta. El nombre es opcional. Las copias en distintos idiomas o acabados se cuentan juntas.

### Organizar y mover cartas

| Acción | Cómo hacerlo |
| --- | --- |
| Buscar y ordenar | Filtra por expansión y ordena por nombre, número, cantidad o última modificación en ambos sentidos. |
| Consultar una carta | Pulsa su nombre para abrir la imagen ampliada, consultar el precio y ver las acciones disponibles. |
| Corregir existencias | En la esquina superior derecha de la tarjeta, pulsa **−** o **+** para cambiar una copia. Pulsa el número central para introducir una cantidad exacta. Estos controles cambian el total físico. |
| Trasladar copias | Pulsa **Mover**, elige el destino e indica cuántas copias pasan de un grupo a otro. |
| Mover varias cartas | En móvil, mantén pulsada la primera carta y toca las demás. En escritorio, marca las casillas. Selecciona **Mover** y revisa las cantidades por origen. Usa cero para omitir una ubicación. |
| Eliminar un grupo | Abre **Editar grupo** y pulsa **Eliminar grupo**. Si contiene cartas, selecciona otro grupo que las reciba. Si es el único, crea primero un destino. |

El inventario general se calcula a partir de los grupos. No se puede eliminar ni seleccionar como destino.

### Tipos de grupo

Elige el tipo al crear el grupo o usa **Editar grupo** para cambiarlo sin perder cartas ni energías. Los grupos existentes se consideran colecciones hasta que elijas otro tipo.

| Tipo | Avisos |
| --- | --- |
| Colección | Sin límite de tamaño. |
| Mazo informal de juego | 60 cartas, mínimo un Pokémon Básico y máximo cuatro copias por nombre entre todas las impresiones. Se revisan también los límites especiales. |
| Mazo oficial de juego | Los controles del informal más la legalidad en Estándar o Expandido y la [lista oficial de prohibiciones](https://www.pokemon.com/us/pokemon-tcg-banned-card-list/) por expansión y número. |

Las energías básicas cuentan para las 60 cartas y quedan fuera del límite de copias. Ambos tipos de mazo admiten como máximo una carta ACE SPEC, un Pokémon Radiante y una Estrella Prisma de cada nombre.

Abre **Validación** para ver errores y avisos pendientes. Puedes seguir editando en cualquier estado. **Composición del mazo** desglosa Pokémon por etapa, Entrenadores por tipo y energías básicas y especiales. Las cartas sin clasificar siguen sumando al total.

Al abrir el mazo, PokéCabinet consulta las fichas faltantes en TCGdex y guarda los resultados en el dispositivo. Usa **Actualizar validación** con conexión para volver a consultar todas las fichas del mazo. Sin conexión se utilizan los datos disponibles. Las fichas incompletas, las contradicciones y las posibles reimpresiones requieren revisión. Compara el texto y las erratas antes de jugar. El informe es orientativo y puede omitir excepciones impresas o duplicados en idiomas distintos.

La revisión de Estándar contrasta las marcas H, I y J con TCGdex. En Expandido se consulta la legalidad de cada impresión y se buscan posibles reimpresiones de cartas anteriores a Blanco y Negro. Las reglas locales y la lista de prohibiciones se revisaron el 23 de diciembre de 2026. Para cambiarlas hay que actualizar el código y publicar la PWA.

El JSON guarda el tipo y formato en `groupSettings`, las fichas disponibles en `cards[].metadata` y los informes de mazos en `deckReports`. Los informes son una instantánea. Al restaurar, PokéCabinet vuelve a calcularlos con los datos del dispositivo.

## Registro en pantalla dividida

![Registro en escritorio con las cartas del grupo a la izquierda y el formulario a la derecha](docs/split.png)

Desde 1024 px, **Agregar carta** muestra a la izquierda las cartas del grupo de destino y a la derecha el formulario. Puedes cambiar cantidades, mover copias o cambiar el grupo sin perder lo que estás escribiendo. El formulario se centra verticalmente. Si falta altura, cada panel se desplaza de forma independiente. Al guardar, se conservan la expansión y el destino. En móvil se muestra solo el formulario.

En **Última modificación** elige **Más recientes** o **Más antiguas**. Los registros, cambios de cantidad y movimientos se ordenan con la hora del dispositivo que los hizo. El inventario general toma la modificación más reciente entre las ubicaciones actuales de cada carta. Las cartas anteriores sin fecha quedan al final hasta que cambien.

En los grupos y el inventario general, las cartas se distribuyen en columnas de hasta 440 px y se alinean a la izquierda.

<details>
  <summary>Ver la cuadrícula de escritorio y los controles del grupo en móvil</summary>
  <img src="docs/grid.png" alt="Cartas distribuidas en tres columnas con controles de cantidad y traslado">
  <img src="docs/grupo.png" width="320" alt="Vista móvil de Caja azul">
</details>

## Energías del mazo

Abre **Administrar energías básicas** o toca una energía del grupo. Ajusta los ocho tipos con **−**, **+** o escribiendo las cantidades finales. Usa cero para retirar un tipo. Revisa el total proyectado y pulsa **Guardar** para aplicar todos los cambios juntos o **Cancelar** para descartarlos. Al eliminar el grupo se eliminan también sus cantidades de energía básica.

Con 48 cartas registradas y 12 energías básicas, el grupo muestra 60 cartas. Solo las 48 registradas participan en el inventario general y la valoración. Usa **Agregar carta** para registrar energías especiales con su expansión y número. Para modificar las energías básicas se requiere conexión.

### Instalar en el celular

- **Android:** abre la web en Chrome y pulsa **Instalar app** o usa la opción de instalación del menú del navegador.
- **iPhone o iPad:** abre la web en Safari y elige **Compartir → Agregar a inicio**. Activa **Abrir como app web** si aparece.

Abre la aplicación instalada con conexión al menos una vez e inicia sesión. Espera a que aparezca **Sincronizado** antes de desconectarte.

## Sincronización y uso sin conexión

| Información | Dónde se guarda | Disponibilidad sin conexión |
| --- | --- | --- |
| Grupos, cartas y cantidades | Cloud Firestore, por cuenta de Google | Puedes consultar los datos ya cargados y registrar cartas en grupos existentes. Las altas pendientes se envían al recuperar la conexión. |
| Sugerencias de expansión | Catálogo incluido en la aplicación | Busca por código o nombre, incluso sin tildes. |
| Datos e imágenes de TCGdex | Caché del navegador | Pueden reutilizarse las consultas e imágenes guardadas. Una carta nueva puede requerir captura manual. |
| Valor de la colección | Cloud Firestore, por cuenta | Muestra el último total disponible y cuántas copias tienen precio. |
| Precios individuales | Almacenamiento local del navegador | Los precios guardados siguen disponibles en ese dispositivo. |
| Respaldos JSON | Archivo descargado por el usuario | Puedes conservar el archivo fuera de la aplicación. La restauración requiere conexión. |

Los traslados, ajustes, cambios de grupos e importaciones necesitan conexión y que terminen las escrituras pendientes. Si otro dispositivo modificó el inventario durante una operación, revisa las cantidades y vuelve a intentarlo.

> Usa dispositivos de confianza. La caché puede permanecer en el navegador después de cerrar sesión. Antes de borrar datos del navegador, comprueba que no haya cambios pendientes y descarga un respaldo.

## Precios en pesos mexicanos

PokéCabinet obtiene una referencia de [TCGdex](https://tcgdex.dev/markets-prices) al consultar una carta. Prioriza el precio de mercado de TCGplayer en USD, empezando por la versión normal si existe. Si faltan datos, puede usar otra impresión disponible o Cardmarket en EUR.

- **Actualizar precio** solicita una cotización nueva para esa carta desde la vista ampliada. Si la consulta falla, se conserva el valor anterior.
- Inicio e Inventario general comparten una valoración por cuenta. Para iniciar el cálculo, abre la app con conexión en el dispositivo que ya tiene precios. La app usa los precios locales sin consultar en masa a TCGdex. Los precios por carta y el cálculo de cada grupo siguen siendo locales.
- Firestore guarda el total en centavos de MXN, las cantidades valorada y total y la revisión del inventario en `users/{uid}/inventory/meta`, bajo `groups._valuation`. Esta clave reservada no es un UUID de grupo. Se comparte mediante la suscripción existente y queda fuera de los respaldos.
- Si una modificación requiere un precio que falta, se indica que la valoración anterior está pendiente de recalcular. Abre la app en el dispositivo con los precios para completar el cálculo. Una caché parcial no sustituye una estimación con mayor cobertura. No hay historial ni actualización periódica.
- La conversión usa tasas fijas aproximadas de 2025. **1 USD = 19.21 MXN** y **1 EUR ≈ 21.71 MXN**, a partir de las series [MXN por USD](https://fred.stlouisfed.org/series/AEXMXUS) y [USD por EUR](https://fred.stlouisfed.org/series/AEXUSEU).
- Cada estimación indica cuántas copias tienen precio. Suma todas las copias con precio en la vista, aunque se haya aplicado un filtro. No considera el estado físico, idioma ni acabado de cada copia.

## Respaldos JSON

En la pantalla principal, abre **Respaldo del inventario** para exportar o importar. Dentro de cada grupo puedes exportar solo sus cartas. El JSON incluye cantidades y ubicaciones, sin imágenes, precios ni credenciales.

| Alcance | Efecto al importar |
| --- | --- |
| `inventory` | Reemplaza todos los grupos y cartas de la cuenta tras la confirmación. Exporta primero el inventario actual. |
| `group` | Agrega un grupo. Si ya existe otro con el mismo nombre, la aplicación rechaza la importación para evitar duplicados. |

[Ver ejemplo completo de JSON v2](docs/ejemplo.json) · Contiene siete copias de Riolu en dos grupos. **Usa una cuenta de prueba** si quieres importarlo, porque es un respaldo completo.

Cada entrada de `cards` representa una carta. Su `quantity` equivale a la suma de las cantidades de `locations`. La lista `basicEnergies` guarda el grupo, el tipo y la cantidad de cada energía básica. En un archivo de grupo, `totalQuantity` suma las cartas y las energías básicas. En el respaldo completo, `totalQuantity` cuenta solo las cartas del inventario. Para reconstruir un mazo desde el respaldo, suma sus ubicaciones de `cards` y sus entradas en `basicEnergies` una sola vez.

## Diseño y recursos

El [símbolo vectorial](public/poke-assets/mark.svg) acompaña al nombre en la cabecera. Los iconos de instalación incluyen variantes para Android e iOS. Las [fuentes de diseño](docs/poke-assets) se conservan fuera del directorio que se publica en Firebase Hosting.

La [paleta](public/poke-assets/palette.json) define los colores de marca y de ambos temas. Si los modificas, actualiza también las variables CSS de [index.html](src/application.html) y verifica el contraste de textos, controles y estados de foco.

## Desarrollo local

Usa Node.js de `.nvmrc` y npm. Para Firestore necesitas JDK 21 o posterior (CI usa Temurin 25). Configura `JAVA_HOME` o agrega Java a PATH. Firebase CLI se instala desde el lockfile con `npm ci`. La primera ejecución descarga el emulador de Firestore.

### Flujo diario

Desde un clon nuevo, instala las dependencias y arranca la aplicación con datos locales:

```sh
git clone https://github.com/pablo179/PokeCabinet.git
cd PokeCabinet
npm ci
npm run dev
```

Abre [el piloto](http://127.0.0.1:5173/) cuando aparezca el enlace de Vite. Auth y Firestore deben estar listos antes de iniciar la interfaz. El proyecto local es `demo-pokecabinet`. Consulta los puertos de ambos servicios en [firebase.pilot.json](firebase.pilot.json).

Con la aplicación abierta, usa otra terminal desde la raíz. Para probar solo el formato del precio por copia, ejecuta `npm test -- priceLine`. Antes de entregar, ejecuta `npm run check`. Esta comprobación incluye formato, lint, pruebas unitarias, recursos, contraste, reglas, tipos y compilación de producción.

En Windows puedes abrir `Iniciar-PokeCabinet.cmd` para iniciar o `Verificar-PokeCabinet.cmd` para verificar. Los accesos usan la carpeta en la que están guardados. En macOS y Linux usa los mismos comandos de npm desde la raíz.

### Opciones de desarrollo

En Windows Terminal se abre un panel para Firebase y otro para Vite. Desde VS Code en Windows se abre una ventana de Windows Terminal si está disponible. Pulsa Ctrl+C en el panel de Vite para cerrar la sesión de desarrollo. Las cuentas y el inventario de prueba viven en los emuladores. Al detenerlos se descartan los datos temporales.

- Para usar una sola consola ejecuta `npm run dev:single`. Es la opción automática en Linux, macOS y equipos sin Windows Terminal.
- Si ya tienes los emuladores en marcha, ejecuta `npm run dev:app`. Para iniciarlos por separado usa `npm run emulators`.
- En PowerShell puedes usar `npm.cmd` si la política de ejecución bloquea npm.ps1. Si Java está fuera del PATH configura `JAVA_HOME`. En Windows también se buscan los JDK instalados en `Program Files/Java`.
- Edita la galería en `src/Examples.tsx` y sus estilos en `src/App.module.css`. El inicio del piloto se genera desde `src/application.html` con la configuración de prueba de `vite.config.ts`. Instala las extensiones sugeridas por VS Code para formatear al guardar.
- Ejecuta `npm run format` para aplicar Prettier y `npm test` para ejecutar todas las pruebas unitarias. Puedes elegir otro módulo con `npm test -- inventory` o `npm test -- energies`.

### Repetir una comprobación

Si falla `npm run check`, busca el nombre del archivo o de la prueba en la salida. Por ejemplo, para `scripts/contrast.test.mjs` repite solo `npm run check:contrast`. Los controles de recursos y de reglas también se pueden ejecutar por separado con `npm run check:assets` y `npm run check:rules`.

### Pruebas de navegador y emuladores

Instala Chromium una vez con `npx playwright install chromium` o `npx playwright install --with-deps chromium` en Linux. Antes de ejecutar `npm run test:e2e`, detén el servidor de desarrollo y los emuladores manuales para liberar sus puertos. El recorrido usa cuentas y cartas ficticias con respuestas locales de TCGdex.

- Para repetir un fallo de Playwright usa el archivo y la línea del error. Por ejemplo, `npm run test:ui -- tests/deckReport.spec.ts`. Para integración, inicia `npm run emulators` y ejecuta en otra terminal `npm run test:inventory -- integration/restore.spec.ts`.
- Usa `npm run test:ui` para la galería y el [informe de mazos con fichas locales](tests/deckReport.spec.ts) o `npm run test:pilot` para los recorridos de inventario con emuladores. Este último inicia y detiene Auth y Firestore.
- Las pruebas con emuladores compilan en `node_modules/.vite/pilot-build/`. Para abrir esa versión después de ejecutar las pruebas, inicia los emuladores y usa `npm run preview -- --mode pilot`.

### PWA y compilación de producción

- Ejecuta `npm run build` para generar `dist/` con la aplicación de React y la configuración de Firebase del proyecto estable. Los iconos de instalación se leen de `public/manifest.webmanifest`. La lista `runtimeAssets` de `src/build/productionBuild.ts` controla los demás recursos. Firebase Hosting publica `dist/`.
- Ejecuta `npm run preview` después de compilar para probar [la versión compilada](http://127.0.0.1:4173/). Esta vista usa el proyecto de Firebase de la versión estable. Tras la primera carga completa, el service worker conserva los recursos de la aplicación para abrirla sin conexión.
- Vite genera `dist/sw.js` desde [la plantilla](src/sw.js) y los archivos finales. La versión y las firmas de integridad se calculan automáticamente. La actualización espera al cierre de las ventanas de la versión anterior. Si falta un archivo o su contenido no coincide, sigue activa la versión anterior. Las cachés de TCGdex conservan hasta 400 imágenes y 800 respuestas del catálogo.
- El ensayo de actualización de [la PWA estable a React](integration/upgrade.spec.ts) se incluye en `npm run test:pilot`. Chrome o Chromium abre dos pestañas en un mismo origen local, guarda una copia pendiente, descarga la actualización con Firestore en pausa y abre React sin red después de cerrar ambas pestañas. Al reconectar, la prueba compara las cantidades y la revisión del emulador para detectar pérdidas o duplicados. También verifica la cuenta, el tema y dos precios guardados en el navegador. Usa un perfil temporal y una cuenta de demostración.
- Ejecuta `npm run test:pwa` para simular una actualización fallida y otra completa en Chromium. La prueba usa dos compilaciones en memoria, un servidor local y respuestas simuladas. En Windows puedes usar Chrome instalado con `$env:PILOT_BROWSER = 'chrome'` en PowerShell.

### Canal temporal de Hosting

Esta demo es pública para quien conozca el enlace. Usa **Abrir inventario de prueba** para entrar. Las cartas se guardan en el almacenamiento local de ese navegador y origen. **Cuenta → Salir y reiniciar demo** descarta la colección de prueba. Usa datos ficticios incluso al importar un JSON. La demo excluye las credenciales del proyecto y los módulos de Auth y Firestore. El catálogo de TCGdex puede consultar códigos y números de carta.

- `npm run test:preview` compila en `dist-preview/`, inicia el emulador de Hosting y comprueba los archivos, iconos, navegación y aislamiento de perfiles. Requiere Chromium de Playwright. Para usar Chrome instalado desde PowerShell, ejecuta primero `$env:PILOT_BROWSER = 'chrome'`.
- `npm run preview:local` abre el último paquete ficticio en el puerto 4318. Ejecuta antes `npm run build:preview` si cambiaste las vistas o los datos.
- `npm run preview:channel` prueba el paquete y publica únicamente el canal `fase5-react` durante 48 horas en el proyecto de `.firebaserc`. Requiere iniciar sesión en la CLI de Firebase. Usa [firebase.preview.json](firebase.preview.json) y omite la autorización del dominio en Firebase Auth. El canal estable conserva su configuración.
- `npm run preview:verify -- URL_DEL_CANAL` comprueba el enlace remoto contra el mismo paquete local y repite las pruebas de navegador. Este comando sirve para volver a comprobar el canal sin publicar otra versión.


La [prueba de inventario](integration/inventory.spec.ts) abre desarrollo y vista previa con dos sesiones independientes de la misma cuenta ficticia. Comprueba el acceso, la navegación y la recarga. Registra tres copias, ajusta a cinco, traslada dos y verifica el reparto 3/2. Tras cancelar y guardar energías, comprueba el 60/60 y el total de cinco copias físicas. Reserva los puertos 5193 y 4193 para esta prueba. Playwright debe tener Chromium instalado o usar el canal indicado en `PILOT_BROWSER`.

### Galería de componentes

Ejecuta `npm run ui` y abre [la galería](http://127.0.0.1:5174/). [Examples.tsx](src/Examples.tsx) proporciona los datos ficticios y cuenta las veces que guardas cada mazo. Recarga para restablecer los ejemplos. La preferencia de tema se guarda por origen.

Si tienes Google Chrome instalado puedes usar `PILOT_BROWSER=chrome npm run test:ui` en Bash o `$env:PILOT_BROWSER='chrome'` antes de ejecutar `npm.cmd run test:ui` en PowerShell. El servidor de pruebas usa el puerto 5175.

#### Cambiar el control de copias

1. En [QuantityControl.module.css](src/components/QuantityControl.module.css), cambia `--stepColor` de `var(--info)` a `var(--success)` y `--buttonSize` de 44 a 48 px. Guarda el archivo.
2. En [QuantityControl.tsx](src/components/QuantityControl.tsx), cambia el atributo `title` del botón central de «Ajustar cantidad» a «Editar copias». Guarda el archivo. El atributo controla el texto emergente al pasar el ratón.
3. En la primera tarjeta, pasa el cursor por el número y comprueba el texto emergente. Mide los botones laterales en las herramientas de desarrollo y revisa los dos temas. Deshaz solo las ediciones del ejercicio antes de ejecutar `npm run test:ui`.

En el ejercicio original, Chrome mostró botones de 48 px con el color de éxito del tema claro. Para probar la paleta global se editó solo [palette.json](public/poke-assets/palette.json). El token claro `primary` pasó temporalmente de `#35575D` a `#375E64`. Chrome recibió la variable nueva al guardar y conservó el documento abierto.

En **Bosque**, abre **Administrar energías básicas**. Modifica los ocho tipos y pulsa Escape. Comprueba que el foco vuelva al botón, que el contador siga en cero y que el total sea 60/60. Vuelve a abrir el diálogo, cambia dos tipos y guarda. El contador debe subir una vez. Hasta 700 px se muestra una columna y por encima, dos. Para revisar teclado, límites y la última copia, ejecuta `npm run test:ui -- tests/examples.spec.ts`. [Consulta los casos de la galería](tests/examples.spec.ts).

### Configurar un proyecto propio

1. Crea un proyecto de Firebase y registra una aplicación web.
2. En Authentication, habilita [Google](https://firebase.google.com/docs/auth/web/google-signin) y autoriza `localhost` y el dominio de tu aplicación.
3. Crea la base de Cloud Firestore `(default)`. Revisa y publica [firestore.rules](firestore.rules) en la consola. Si hay otras aplicaciones en el proyecto, integra las reglas existentes antes de publicar.
4. En [src/application.html](src/application.html), reemplaza el objeto de `FB.initializeApp(...)` por la configuración web de tu proyecto. Revisa también [.firebaserc](.firebaserc) y el flujo de despliegue antes de publicar un fork.
5. Reinicia la página y verifica el acceso con una cuenta de prueba.

### Dónde editar y qué probar

Para cambiar una pantalla, empieza por su componente React. [views.tsx](src/pilot/views.tsx) monta las vistas y conecta las acciones que recibe de [application.html](src/application.html). Los cambios de inventario pasan por la sesión, que comprueba la revisión antes de confirmar ajustes con el repositorio.

| Cambio | Dónde empezar |
| --- | --- |
| Acceso, cuenta, cabecera, sincronización e instalación | [Session.tsx](src/pilot/Session.tsx) para la interfaz y [inventorySession.ts](src/services/inventorySession.ts) para abrir y cerrar la sesión, gestionar operaciones pendientes y cancelar la escucha y el temporizador. |
| Inicio, grupos, mazos e inventario | [Screens.tsx](src/pilot/Screens.tsx) para el resumen y las acciones. [Dialogs.tsx](src/pilot/Dialogs.tsx) para editar o eliminar grupos, trasladar cartas y confirmar una restauración. |
| Cantidades, ubicaciones, búsqueda y selección táctil | [Cards.tsx](src/pilot/Cards.tsx) muestra las filas. [filterCards.ts](src/features/inventory/filterCards.ts) filtra y ordena; [operations.ts](src/features/inventory/operations.ts) ajusta cantidades y mueve copias. |
| Registro, destino y ficha ampliada | [Registration.tsx](src/pilot/Registration.tsx) y [Viewer.tsx](src/pilot/Viewer.tsx) muestran los controles. [catalog.ts](src/services/catalog.ts) consulta y reutiliza fichas. |
| Validación de mazos | [DeckReport.tsx](src/features/decks/DeckReport.tsx) presenta el informe. [analyze.ts](src/features/decks/analyze.ts) calcula los resultados y [deck-review.js](public/deck-review.js) actualiza las fichas. |
| Precio unitario y valor compartido | [priceLine.ts](src/features/pricing/priceLine.ts) formatea el precio. [valuation.ts](src/features/pricing/valuation.ts) evita que una caché parcial reduzca la cobertura del total compartido. |
| Respaldos JSON v2 | [exportData.ts](src/features/backups/exportData.ts) genera el archivo y [parseBackup.ts](src/features/backups/parseBackup.ts) lo valida antes de la confirmación. |
| Persistencia y edición simultánea | [model.ts](src/features/inventory/model.ts) define grupos y existencias. [documents.ts](src/features/inventory/documents.ts) procesa las revisiones y excluye filas de grupos eliminados. [inventoryRepository.ts](src/services/inventoryRepository.ts) aplica incrementos y transacciones por cuenta. |

Para comprobar un cambio desde la raíz con las dependencias instaladas:

1. Ejecuta `npm test -- inventory` para cantidades, traslados, conflictos, respaldos y valoración sin Firebase. Para cambios de mazos usa `npm run check:rules`.
2. Ejecuta `npm run test:ui` si cambias controles de cantidad, temas o energías. Para validar el conjunto, `npm run check` incluye las pruebas de dominio, el formato, los tipos y la compilación.
3. Para los recorridos de inventario, detén primero `npm run dev` y ejecuta `npm run test:pilot`. Si ya tienes Auth y Firestore activos con la configuración local del proyecto de demostración, mantenlos en marcha y ejecuta `npm run verify:pilot` en otra terminal.

En [inventario](integration/inventory.spec.ts) comprueba la sincronización entre móvil y escritorio y el aislamiento de una segunda cuenta. En [restauración](integration/restore.spec.ts) comprueba que cancelar o rechazar una restauración conserve el inventario. En [aceptación](integration/acceptance.spec.ts) comprueba la suma de copias al mover cartas, el guardado de energías y el aviso ante una revisión obsoleta.

### Diagnóstico de fallos

Antes de editar, revisa `git status -sb` y `git diff`. Reproduce el problema con el ejemplo ficticio más pequeño que falle. Anota la acción, el resultado esperado, el observado y el comando para repetirlo.

- **Restauración.** Sigue `parseBackupJSON` desde [el validador](src/features/backups/parseBackup.ts) hasta `importJSON` en [la aplicación](src/application.html). Comprueba el código y el mensaje con datos ficticios. Si cancelas o el archivo es inválido, compara la revisión y las cantidades exportadas antes y después. El aviso debe proteger los datos personales y distinguir un formato inválido de un fallo inesperado.
- **Informe de mazo.** Reproduce la carta con fichas locales en [las pruebas de reglas](scripts/rules.test.mjs). Compara la composición, los avisos y el formato con [el informe visible](tests/deckReport.spec.ts). Si falla la consulta, debe conservarse la ficha anterior y poder reintentarse. Verifica los cambios de rotación y prohibiciones con una fuente oficial y revisión humana.
- **Informe ausente tras compilar.** Revisa el orden de los scripts, los estilos y la inicialización en [la entrada de producción](src/build/productionBuild.ts). Comprueba que [la vista](src/features/decks/DeckReport.tsx) reciba el informe, el progreso y la acción de actualización. Repite `npm run check:rules` y `npm run build`.
- **Pantalla o sincronización.** Sigue el evento desde la vista hasta la sesión. Comprueba que un cambio de cuenta descarte respuestas anteriores y que una búsqueda tardía respete el nombre editado. Antes de extraer una operación, prueba la conducta original y repite el mismo caso con la función aislada.

Para pedir ayuda basta con compartir la función afectada, los pasos y la prueba que falla. Antes de entregar, revisa `git diff --check` y el diff preparado con `git diff --cached`. Indica en la solicitud de cambios qué pasó y qué quedó pendiente. Para revisar las decisiones anteriores, consulta el [análisis de simplificación](docs/analisis-simplificacion.md).

### Estructura del repositorio

| Archivo | Responsabilidad |
| --- | --- |
| [src/application.html](src/application.html) | Interfaz, catálogo local, autenticación, sincronización, consultas y JSON. |
| [public/deck-review.js](public/deck-review.js) | Validación, composición y caché de fichas de mazos. |
| [src/sw.js](src/sw.js) | Recursos para uso sin conexión y cachés de catálogo e imágenes. |
| [public/poke-assets](public/poke-assets) | Recursos de la aplicación y paleta. Los originales de diseño están en [docs/poke-assets](docs/poke-assets). |
| [public/manifest.webmanifest](public/manifest.webmanifest) | Identidad, iconos e instalación de la PWA. |
| [sdk.js](sdk.js) | Exportaciones de Firebase que utiliza Vite. |
| [firestore.rules](firestore.rules) | Autorización por usuario y validación de escrituras. |
| [firebase.json](firebase.json) | Directorio público y configuración de Firebase Hosting. |
| [Flujo de GitHub Actions](.github/workflows/firebase-hosting-merge.yml) | Publicación de Hosting al actualizar `main`. |

### Modelo de datos y permisos

La aplicación escucha la colección `users/{uid}/inventory` de la cuenta activa.

- El documento `meta` contiene los grupos con su nombre, orden y cantidades de energías básicas, además de la revisión `rev`. La clave reservada `groups._modified` guarda la última modificación por grupo e impresión, sin historial.
- Cada documento de existencias representa una carta en un grupo y almacena `code`, `number`, `name`, `group` y `qty`.
- Las altas usan incrementos atómicos. Los movimientos y ajustes comprueban la revisión dentro de una transacción. El total general se calcula a partir de las ubicaciones.

Las reglas exigen acceso mediante Google y coincidencia del UID con la ruta. Cada cuenta puede gestionar su propio inventario. La configuración web de Firebase es visible en el navegador. Nunca incluyas claves privadas de cuentas de servicio, tokens ni respaldos personales en el repositorio.

Vite empaqueta las exportaciones de `sdk.js` durante la compilación. La prueba de actualización requiere el historial de Git con el commit `037bc33`.

### Compatibilidad al modificar datos o la PWA

- Mantén una suscripción por cuenta y una sola ruta de escritura. Conserva los UUID, el orden, los valores predeterminados de grupos antiguos y las claves reservadas `_modified` y `_valuation`. Usa `cardKey` y `rowId` para identificar una impresión y su ubicación. Al cambiar de cuenta, cancela la escucha anterior y descarta sus respuestas tardías.
- Acepta JSON v2 de `PokéCabinet` y `Cartadex`. En `group`, `totalQuantity` incluye las energías básicas. En `inventory` suma las copias físicas. Prueba [el respaldo de ejemplo](docs/ejemplo.json) y un grupo con energías. Al restaurar se recalculan los informes.
- Conserva el origen, `id`, `scope` y `start_url` del [manifiesto](public/manifest.webmanifest), el registro en `/sw.js` y las cachés por ámbito. Respeta las claves `pokecabinet.theme`, `cartadex.price.` y `cartadex.rules.v1.`. Comprueba la persistencia entre pestañas con los emuladores.

## Comprobaciones antes de publicar

Ejecuta `npm run check` y `npm run test:e2e` con datos de prueba. Para la demo aislada añade `npm run test:preview`. Repite los casos que afecte tu cambio con cuentas ficticias en los emuladores.

| Área | Escenario reproducible | Resultado requerido |
| --- | --- | --- |
| Identidad de carta | Registrar tres copias de `MEG 076` y añadir una con el número `76` | Una entrada con cuatro copias |
| Ubicaciones | Mover dos copias a otro grupo | Dos copias en cada grupo y cuatro en total |
| Energías | Partir de 48 cartas y añadir 12 energías básicas de dos tipos | El grupo muestra 60/60. Inventario y valoración siguen considerando 48. El JSON del grupo incluye 60. |
| Cancelación | Editar las ocho energías y cancelar | Cantidades iniciales intactas en ambos dispositivos |
| Cuentas | Abrir la misma cuenta en dos navegadores y luego cambiar de usuario en uno | Los cambios se sincronizan y cada cuenta ve solo su inventario |
| Respaldo | Exportar y restaurar una copia de prueba en JSON v2 | Coinciden los grupos, las ubicaciones y los totales |
| Concurrencia | Ajustar el mismo registro desde dos sesiones con revisiones distintas | Se detecta el conflicto y se conserva el cambio confirmado |
| Sin conexión | Abrir sin red tras una visita en línea, registrar una copia y reconectar | Una sola incorporación visible en la segunda sesión |
| Valoración | Actualizar un precio en A, volver a abrir sin red y comparar con B sin caché | Precio disponible en A y mismo total compartido sin consulta masiva ni degradación por caché parcial |
| Mazos | Probar colección, informal, oficial Estándar y oficial Expandido | Se aplican las comprobaciones correspondientes. Los avisos permiten seguir editando. |
| Registro | Cambiar de 1023 a 1024 px con un borrador y ajustar una copia en la lista | Aparece la vista dividida con desplazamiento independiente y el borrador se conserva |
| Accesibilidad | Navegar por teclado y tacto en ambos temas, desde 320 px | Foco visible, controles táctiles de 44 px, contraste de texto de 4,5:1 y límites funcionales de 3:1 |
| Actualización | Abrir la PWA anterior, actualizar y volver a abrir sin red | Arrancan los recursos nuevos y se conservan preferencias y datos previamente disponibles |

En [aceptación](integration/acceptance.spec.ts), una sesión confirma siete copias mientras la otra mantiene una revisión anterior. Al reanudar, comprueba el aviso y recarga para confirmar que prevalece el cambio guardado. [Accesibilidad](integration/accessibility.spec.ts) recorre las pantallas y diálogos en ambos temas a 320 × 640 con tacto simulado, teclado y axe. [Contraste](scripts/contrast.test.mjs) comprueba bordes y foco. Revisa también la última fila de la cuadrícula con una, dos y tres columnas.

## Despliegue

Las solicitudes de cambios pasan por Linux y macOS. Revisa manualmente los cambios visuales en ambos temas y contrasta cualquier cambio de rotación o prohibiciones con las fuentes oficiales.

En Windows, abre `Publicar-PokeCabinet.cmd` para ejecutar `npm run release` con los cambios confirmados en `main` y el directorio limpio. Publica el commit actual en `origin/main` y espera hasta diez minutos. GitHub Actions genera `release.json` con el commit y las firmas SHA-256 del HTML y del service worker. Para repetir solo la comprobación del commit actual, ejecuta `npm run release:verify`.

Un envío a `main` ejecuta [Publicar PokéCabinet](https://github.com/pablo179/PokeCabinet/actions/workflows/firebase-hosting-merge.yml). El flujo instala las dependencias con `npm ci` y ejecuta `npm run check`, que incluye la compilación de producción. Si pasa las comprobaciones, guarda `dist/` como artefacto identificado por el SHA del commit y publica esa carpeta en el canal `live` de Firebase Hosting.

1. Ejecuta `npm run check` para validar el paquete localmente. Vite genera la versión de caché automáticamente.
2. Verifica que el proyecto de destino y el secreto de GitHub Actions `FIREBASE_SERVICE_ACCOUNT_COUCAT_C1433` correspondan al sitio previsto.
3. Si cambiaste las reglas, publícalas por separado en Firestore. El flujo actual solo despliega Hosting.
4. Comprueba el resultado en [GitHub Actions](https://github.com/pablo179/PokeCabinet/actions) y abre el [sitio publicado](https://coucat-c1433.web.app/).

Si una versión impide iniciar la aplicación, autenticar o sincronizar el inventario, detén la publicación y recupera el último artefacto estable. Verifica la actualización del service worker y la sincronización de las copias pendientes antes de reanudar los cambios. Conserva las cuentas, el inventario y las cachés de los usuarios.

## Solución de problemas

| Síntoma | Qué revisar |
| --- | --- |
| Google no abre la ventana de acceso | Permite las ventanas emergentes y revisa los dominios autorizados de Firebase Authentication. |
| Aparece `permission-denied` | Comprueba el proyecto, la cuenta de Google y las reglas publicadas en la base `(default)`. |
| Sigue visible una versión anterior | Cierra todas las pestañas y ventanas de PokéCabinet, incluida la PWA instalada, y vuelve a abrirla con conexión. Revisa la versión del service worker. |
| Faltan imágenes o precios | Comprueba la conexión y la expansión. TCGdex puede carecer de datos para una carta. El registro manual sigue disponible. |

## Contribuciones

Para [reportar un problema](https://github.com/pablo179/PokeCabinet/issues), indica navegador, dispositivo, pasos para reproducirlo y resultado esperado. Usa datos ficticios y oculta el correo electrónico en las capturas. Para proponer cambios, abre una rama y describe en el pull request cómo verificaste el comportamiento en móvil y escritorio.

## Créditos y licencia

PokéCabinet es un proyecto independiente, sin afiliación oficial con Pokémon. Los datos, imágenes y precios proceden de [TCGdex](https://tcgdex.dev/). Las marcas e ilustraciones pertenecen a sus respectivos titulares.

Este repositorio no incluye actualmente una licencia de distribución del código.
