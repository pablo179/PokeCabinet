# PokéCabinet · Plan de migración a React y TypeScript

**Estado** — La migración funcional (fases 1–5) está implementada, probada y publicada desde `origin/main` (`0d5c72c`). El `HEAD` local está un commit adelante; ese commit añade pruebas y documentación, no cambios de la aplicación. Queda pendiente registrar la línea base técnica y comparar tres tareas de edición; son objetivos diagnósticos que no bloquean el cierre técnico.
**Base revisada** — Commit `037bc33` del repositorio `pablo179/Pokedex`.
**Alcance** — Interfaz, organización del código, pruebas, automatización y publicación. Se conserva el modelo de datos de Firebase.

## 1. Qué queremos conseguir

El objetivo es que una persona pueda abrir el proyecto, encontrar el código de una función, modificarlo y comprobar el resultado por su cuenta. La IA podrá concentrarse en problemas como concurrencia, sincronización y reglas de negocio complejas. Una modificación habitual debería requerir conocer solo la pantalla o componente afectado y sus contratos públicos.

| Necesidad | Decisión propuesta | Cómo comprobarla |
| --- | --- | --- |
| Editar con facilidad | React, TypeScript estricto y archivos organizados por funcionalidad | Cambiar el control de cantidad desde su componente y su CSS, sin recorrer el inventario completo |
| Leer menos código por tarea | Separar vista, cálculos y acceso a servicios. Sacar los catálogos grandes del código de interfaz | Encontrar una regla de mazos y ejecutar su prueba sin abrir Firebase ni el catálogo |
| Reducir prompts repetitivos | Comandos reproducibles, tareas del editor y CI | Un clon limpio puede comprobarse siguiendo el README, sin instrucciones de chat |
| Evitar regresiones | Probar primero el comportamiento actual con ejemplos pequeños | Ejecutar los mismos escenarios contra la aplicación actual y la nueva |
| Conservar la operación diaria | Mantener Firebase, la PWA, el formato de respaldos y el flujo de publicación | Actualizar una instalación existente y acceder a la misma cuenta, grupos, cartas y preferencias |

El ahorro de tokens depende de cuánto contexto se necesita para cada cambio. React aporta componentes y TypeScript expone sus contratos. Para medir el resultado, registrar antes y después los archivos consultados, tiempo, intervenciones de IA y tokens cuando estén disponibles. Usar tres tareas comparables en una rama de prueba, por ejemplo cambiar un espacio del control de cantidad, ajustar una etiqueta de energía y modificar el orden de una lista. No fijar un porcentaje de ahorro antes de medirlo.

## 2. Diagnóstico de la versión de referencia (commit `037bc33`)

| Ubicación en la referencia | Responsabilidad y consecuencia |
| --- | --- |
| `public/index.html` | Reúne estilos, plantillas HTML, eventos, navegación, sincronización, catálogo, precios y respaldos. Una búsqueda de un componente puede arrastrar datos y código ajenos al cambio. |
| [public/deck-review.js](../public/deck-review.js) | Ya delimita parte de la validación. Combina análisis, caché, consultas y presentación, y depende de funciones globales de la página. Es un buen punto de partida para separar cálculos comprobables. |
| [sdk.js](../sdk.js) y `public/firebase.js` | El primero define las exportaciones de Firebase. El segundo es un paquete generado. La integración final usará importaciones del SDK desde npm y una sola inicialización. |
| [public/poke-assets/palette.json](../public/poke-assets/palette.json) | Los valores también aparecen en CSS. Dos copias editables permiten que los temas se desvíen. |
| `public/sw.js` | La caché de la aplicación se versiona a mano y enumera archivos. Al compilar con Vite habrá recursos cuyos nombres cambian con el contenido. |
| [firebase.json](../firebase.json) y [GitHub Actions](../.github/workflows/firebase-hosting-merge.yml) | Hoy se publica `public/` al enviar a `main`. El cambio a un directorio compilado debe hacerse junto con el flujo de construcción. |
| Pruebas locales | Existen scripts de Playwright y emuladores en el espacio de trabajo. Hay que adaptar los escenarios útiles para que funcionen tras clonar el repositorio y usen datos ficticios. |

La mayor dificultad de mantenimiento aparece cuando una acción modifica el DOM, el estado y Firestore desde la misma función. Por ejemplo, sumar una copia implica controles, validaciones, escritura, orden de modificación y valoración. La migración debe permitir probar esas responsabilidades por separado y mantener un único camino de escritura.

## 3. Contrato de compatibilidad

### Firestore y autenticación

Se mantendrán el proyecto `coucat-c1433`, los identificadores de la aplicación, el acceso con Google y las [reglas actuales](../firestore.rules). La migración se diseña para leer y escribir el inventario existente desde el primer día, sin conversiones masivas.

| Elemento | Comportamiento que se debe preservar |
| --- | --- |
| `users/{uid}/inventory` | Una suscripción al inventario de la sesión activa. Cancelarla al cambiar de usuario y descartar respuestas de sesiones anteriores. |
| Documento `meta` | Conservar `groups` y `rev`. Distinguir los identificadores de grupos de las claves reservadas `_modified` y `_valuation`. |
| Grupos | Conservar UUID, nombre, orden, energías, tipo y formato aplicable. Respetar los valores predeterminados de grupos antiguos. |
| Existencias | Mantener la generación de `cardKey` y `rowId` y los campos `code`, `number`, `name`, `group` y `qty`. Comparar números con y sin ceros iniciales. |
| Altas | Incremento atómico por grupo e impresión, incluida la captura pendiente sin conexión. Evitar duplicados al reconectar o volver a montar una pantalla. |
| Ajustes, movimientos e importación | Mantener transacciones, comprobación de revisión y tratamiento de conflictos. Conservar el aviso antes de quitar la última copia. |
| Inventario general | Derivarlo de las ubicaciones. Cada copia cuenta una vez. Un traslado conserva el total físico. |
| Valoración | Conservar el total compartido en centavos de MXN, cobertura y revisión. Una caché parcial debe respetar la valoración más completa y el aviso de recálculo pendiente. |

Una modificación futura de la base de datos requeriría una necesidad funcional concreta y un plan aparte. Esta migración no necesita nuevas colecciones, permisos, índices ni escrituras de inicialización sobre los inventarios reales.

### Compatibilidad local y archivos

- Mantener el origen de Hosting, `id`, `scope` y `start_url` del manifiesto, así como el registro del service worker en `/sw.js`.
- Conservar `pokecabinet.theme`, `cartadex.price.`, `cartadex.rules.v1.` y los nombres de caché de imágenes y catálogo vinculados al ámbito. Mantener la persistencia local y la coordinación entre pestañas de Firestore.
- Aceptar respaldos JSON v2 con las marcas `Cartadex` y `PokéCabinet` y los alcances `group` e `inventory`. Probar [el ejemplo existente](ejemplo.json) y otro con energías y cartas distribuidas entre varios grupos.
- Mantener el significado de `totalQuantity` según el alcance. Los informes derivados de mazos se recalculan tras restaurar. Los respaldos personales quedan fuera de los datos de prueba.

## 4. Arquitectura implementada

La estructura final conserva los componentes compartidos, agrupa la lógica de dominio por funcionalidad y mantiene React como capa de presentación. La entrada de producción integra las vistas React con la sesión existente; `main.tsx` monta la galería aislada de ejemplos.

~~~text
index.html                         Entrada de Vite para la galería de ejemplos
src/
  application.html                 Shell y orquestación de la aplicación publicada
  main.tsx, Examples.tsx            Galería React de componentes
  components/                      Controles compartidos
  features/
    backups/                        Validación, importación y exportación JSON
    energies/                       Tipos y operaciones de energías básicas
    inventory/                      Modelo, operaciones, documentos y filtros
    pricing/                        Precios y valoración compartida
  pilot/                            Vistas React, pantallas y composición de publicación
  services/                         Catálogo TCGdex y repositorio/sesión de inventario
  styles/                           Generación de variables desde la paleta
  sw.js, register-worker.ts          Plantilla y registro del service worker
public/                              Recursos estáticos y revisión de mazos
domain-tests/, integration/, tests/  Pruebas de dominio, integración y componentes
scripts/                             Tareas repetibles de desarrollo y comprobación
~~~

La integración de producción está en `src/pilot/productionBuild.ts`; el código de sesión y datos comparte la API tipada con las vistas React de `src/pilot/views.tsx`. La compilación genera `dist/` y no publica los recursos de desarrollo ni las pruebas.

### Responsabilidades y flujo de datos

~~~mermaid
flowchart LR
  F[Firestore] -->|onSnapshot| R[Repositorio]
  R --> S[Inventario de la sesión]
  S --> C[Cálculos y selectores]
  C --> V[Componentes React]
  V -->|Acción del usuario| A[Operación de inventario]
  A -->|Escritura validada| R
  R -->|Lote o transacción| F
  T[TCGdex y caché] --> C
~~~

- **React** presenta datos y recoge acciones. Cada formulario mantiene su borrador local hasta confirmar. Una actualización remota conserva los campos en edición siempre que el destino siga disponible.
- **Funciones puras** calculan totales, orden, ubicación, límites, cambios de cantidad y contenido de respaldos. Reciben entradas explícitas y devuelven resultados que se pueden probar sin navegador.
- **Repositorio de inventario** encapsula `onSnapshot`, lotes, incrementos y transacciones. Recibe operaciones concretas y conserva los campos reservados. Las vistas acceden a una única instancia por sesión.
- **Estado compartido** contiene la sesión, la instantánea de inventario y el estado de sincronización. Usar inicialmente hooks y contexto de React. Derivar totales y listas desde la instantánea para evitar copias desactualizadas.
- **Servicios externos** administran consultas y caché. Cancelar las búsquedas anteriores al cambiar expansión o número. Una respuesta tardía debe respetar la edición manual del nombre.
- **Efectos de React** se encargan de suscribirse y liberar recursos. Los comandos de guardado parten de acciones explícitas. Probar el montaje doble de desarrollo para detectar suscripciones repetidas.

### Ejemplo de edición independiente

El control segmentado puede exponer este contrato pequeño.

~~~ts
type QuantityControlProps = {
  quantity: number
  disabled: boolean
  onDecrease: () => void
  onEditExact: () => void
  onIncrease: () => void
}
~~~

El componente muestra los tres botones. La pantalla decide cuándo confirmar una eliminación y qué operación ejecutar. El repositorio se ocupa de escribirla. Para cambiar los espacios entre botones basta con abrir `QuantityControl.module.css` y comprobar la vista de ejemplo.

## 5. Etapas de ejecución

### Fase 0 · Fijar la referencia funcional

1. [x] Identificar el commit desplegado, registrar la versión de la PWA y conservar una compilación recuperable. Abrir una rama de migración.
2. [x] Revisar los scripts locales de cantidades, energías, temas, sincronización, vista dividida y actualización de la PWA. Portar los escenarios relevantes a `tests/` con rutas relativas y dependencias declaradas.
3. [x] Preparar pruebas con dos sesiones de la misma cuenta, una cuenta distinta y respuestas locales de TCGdex. Aislar Auth y Firestore mediante emuladores y un identificador de proyecto de prueba.
4. [x] Capturar las pantallas de referencia en los dos temas.
   - [ ] Registrar tiempos de arranque, tamaño de recursos y consultas de una sesión habitual. No encontré una medición de referencia reproducible en la documentación o los scripts.

**Salida verificable** — Un clon limpio reproduce el comportamiento de referencia sin escribir en producción. Los fallos previos quedan documentados para distinguirlos de regresiones.

### Fase 1 · Entorno de desarrollo y automatización

1. [x] Incorporar React, TypeScript estricto y Vite. Fijar una versión compatible de Node y registrar `package-lock.json` para instalar con `npm ci`.
2. [x] Configurar ESLint, Prettier, CSS Modules y formato al guardar. Excluir dependencias, paquetes generados y datos voluminosos de los recorridos de código.
3. [x] Crear el nuevo punto de entrada en la raíz. Mientras convivan ambas versiones, configurar Vite con `publicDir: false` y servir o copiar explícitamente los activos necesarios desde una lista permitida. Evitar que la página estable sobrescriba la entrada compilada.
4. [x] Separar los orígenes de desarrollo y usar el service worker solo al probar una compilación de producción. Comprobar que la configuración local falla de forma explícita si los emuladores requeridos están apagados.
5. [x] Añadir comandos de comprobación y una tarea de CI para cambios propuestos. Mantener el despliegue estable durante el piloto.

**Salida verificable** — La app estable y el piloto se ejecutan de forma independiente. Desarrollo, pruebas y compilación arrancan desde un clon limpio.

### Fase 2 · Primer cambio completo y editable

1. [x] Generar las variables CSS de ambos temas a partir de `palette.json` durante desarrollo y compilación. Actualizarlas al guardar. Preservar la preferencia individual y la selección inicial del sistema.
2. [x] Crear `QuantityControl`, `EnergyManager` y `EnergySummary` con sus estilos y pruebas. Utilizar los ocho SVG originales y sus nombres de tipo.
3. [x] Montar los componentes en una página local de ejemplos con nombres largos, cantidades límite, estados deshabilitados y mazos con distintos totales. Usar datos ficticios.
4. [x] Comparar con la interfaz actual, incluida la navegación por teclado, el foco del modal, las áreas táctiles y el indicador `60/60`.
5. [x] Hacer un ejercicio de edición manual del color, tamaño y texto de un control. Registrar cuántos archivos y pasos exige.

**Salida verificable** — Es posible editar un componente sin entrar a Firestore. Cancelar descarta las ocho cantidades, guardar produce una sola operación y el número central abre el ajuste exacto.

### Fase 3 · Datos y sincronización

1. [x] Extraer los tipos de grupo, impresión, existencia, ubicación, energía y valoración. Validar en tiempo de ejecución los datos externos y respaldos.
2. [x] Trasladar primero `cardKey`, `consolidate`, `merge` y los cálculos del inventario a funciones puras. Comparar sus resultados con la aplicación actual.
3. [x] Encapsular `receive` y `save` en el repositorio. Mantener la misma semántica de escrituras, colisiones, cantidades pendientes y descarte de resultados de sesiones cerradas.
4. [x] Conectar el piloto a los emuladores. Verificar movimientos, duplicados y eliminación de grupos con transferencia de cartas.
5. [x] Extraer `valuation`, `revisedValue` y `syncValue`. Probar un dispositivo con precios completos y otro con caché parcial, incluyendo cambios simultáneos de cantidad y precio.

**Salida verificable** — Dos sesiones convergen en cantidades y total compartido. La segunda cuenta queda aislada. Las reglas existentes aceptan las operaciones válidas. La migración no produce escrituras al abrir la app únicamente para convertir datos.

### Fase 4 · Migrar las pantallas por flujos

| Orden | Flujo | Criterio para integrarlo | Estado |
| --- | --- | --- |
| 1 | Sesión, cabecera e inicio | Google, cuenta, sincronización, instalación, tema, grupos y banners funcionan con los recursos aprobados. | [x] |
| 2 | Grupo y tarjetas | Crear, editar y eliminar grupos, cantidades, movimientos y energías funcionan con los controles del piloto. | [x] |
| 3 | Inventario general | Conserva ubicaciones, filtros, selección múltiple, traslados y orden por modificación. | [x] |
| 4 | Registro y vista ampliada | Autocompletado local, barra del número, última expansión, vista previa, advertencia de duplicado y actualización de precio. | [x] |
| 5 | Mazos | Separar análisis, consultas y presentación. Mantener reglas locales, caché, reimpresiones, composición y avisos por formato. | [x] |
| 6 | Respaldos | Importar y volver a exportar datos v2, comparar cantidades y comprobar que una entrada inválida deja intacto el inventario. | [x] |

Cada flujo se entrega con una prueba de su entrada normal y del caso de error más probable. Mantener la versión estable disponible hasta completar los recorridos críticos. Durante el cambio de interfaz cada sesión debe tener un único responsable de las escrituras.

### Fase 5 · PWA y publicación

1. [x] Generar `dist/` con el HTML de React, módulos compilados, manifiesto y recursos. Revisar que los archivos de prueba y maestros de diseño queden fuera del paquete.
2. [x] Generar la lista de precaché desde el resultado del build, incluidos los archivos con hash. Mantener las estrategias actuales de imágenes y catálogo. Conservar la versión anterior si falla la instalación de la nueva caché.
3. [x] Ensayar la actualización desde la PWA estable sobre el mismo origen de prueba, con dos pestañas, una copia pendiente de sincronización, tema elegido y precios guardados. Probar también el primer arranque desconectado después de actualizar.
4. [x] Preparar un canal de vista previa de Hosting con datos de prueba aislados. Validar acceso, recursos y navegación. El dominio de vista previa por sí solo no aísla la base de datos.
5. [x] Cambiar juntos `firebase.json` y GitHub Actions para publicar `dist/` después de instalar dependencias, comprobar y compilar. Conservar el dominio, la cuenta de servicio y el proyecto.
6. [x] Adaptar el publicador de Windows para verificar el identificador de la compilación desplegada. Eliminar la necesidad de editar manualmente la versión de caché o el commit a publicar.
7. [x] Tras validar el despliegue, retirar el HTML anterior y el SDK empaquetado que hayan dejado de utilizarse. Comprobar la versión publicada con una prueba de lectura.

**Reversión** — Si aparecen diferencias de inventario, fallos de autenticación o una PWA que no inicia, detener el avance y volver a publicar el artefacto estable. Verificar que el service worker recupera la versión compatible y que las escrituras pendientes se sincronizan. La reversión se realiza sobre el código y los recursos publicados, conservando los datos del usuario.

## 6. Automatizaciones de uso diario

Consulta los requisitos y las instrucciones de uso en el [README](../README.md#desarrollo-local).

| Acción | Comando | Resultado esperado |
| --- | --- | --- |
| Preparar un clon | `npm ci` | Instala las versiones registradas en el repositorio. |
| Desarrollar | `npm run dev` | Arranca la app y el entorno de prueba con recarga inmediata. |
| Editar la interfaz | `npm run ui` | Abre los ejemplos de componentes en ambos temas, sin cuenta real. |
| Formatear | `npm run format` | Aplica las reglas de estilo a los archivos fuente. |
| Probar una función | `npm test -- energies` | Ejecuta las pruebas del módulo indicado. |
| Comprobar el cambio | `npm run check` | Verifica formato, tipos, lint, pruebas unitarias, recursos y contraste. |
| Probar recorridos | `npm run test:e2e` | Inicia emuladores, carga ejemplos, ejecuta Playwright y cierra los procesos que inició. |
| Compilar y revisar | `npm run build` y `npm run preview` | Crea y sirve localmente el artefacto instalable. |

**En Windows**, ofrecer `Iniciar-PokeCabinet.cmd`, `Verificar-PokeCabinet.cmd` y actualizar `Publicar-PokeCabinet.cmd`. Cada acceso debe resolver rutas desde su propia carpeta y delegar en los mismos comandos de npm. Documentar las dependencias de Node, Java, Firebase CLI y navegadores de Playwright. Un error debe indicar qué falló y cómo repetir solo esa comprobación.

**En GitHub**, ejecutar las verificaciones al abrir o actualizar una solicitud de cambios. En `main` publicar el mismo artefacto que pasó las comprobaciones. Verificar HTML, versión y recursos esenciales después del despliegue. Las pruebas rutinarias usan respuestas locales de TCGdex para que la disponibilidad de terceros no determine el resultado.

**Tareas que requieren criterio humano** — Aprobar modificaciones visuales importantes, verificar cambios de rotación o prohibiciones con las fuentes oficiales y autorizar la primera sustitución de la versión estable. Automatizar los avisos de revisión y la validación del formato de esas reglas.

## 7. Guía para editar sin depender del chat

| Si quieres cambiar… | Abre primero… | Comprueba… |
| --- | --- | --- |
| Colores y contraste | `public/poke-assets/palette.json`, `src/styles/palettePlugin.ts` | Ejemplos claro y oscuro, contraste de controles y texto |
| Tamaño de los botones de copias | `src/components/QuantityControl.module.css` | Nombre largo, una copia y cantidades grandes |
| Espacio de las tarjetas | `src/application.html`, `src/pilot/Cards.tsx` | Una, dos y tres columnas y última fila incompleta |
| Iconos o etiquetas de energías | `src/features/energies/energyTypes.ts` | Ocho tipos, SVG disponibles y nombres persistentes intactos |
| Criterios de orden | `src/features/inventory/filterCards.ts` | Ambos sentidos y registros sin fecha |
| Reglas de un formato | `public/deck-review.js`, `src/features/decks/DeckReport.tsx` | Casos válidos, prohibidos, reimpresiones y datos incompletos |
| Precios de referencia | `src/features/pricing/valuation.ts` | Cobertura parcial y cálculo en centavos |
| Consultas externas | `src/services/catalog.ts` | Respuestas tardías, desconexión y caché |

Las etiquetas visibles deben poder cambiarse independientemente de los identificadores guardados.

### Contexto mínimo para trabajar con IA

- Crear un `AGENTS.md` breve con mapa del repositorio, comandos, restricciones de compatibilidad y ubicación de las pruebas. Añadir instrucciones por carpeta solo si hay reglas específicas.
- Mantener catálogos, archivos generados, imágenes y respuestas extensas de API separados de los componentes. Usar ejemplos mínimos que reproduzcan cada fallo.
- Dar nombres descriptivos a las funciones y props. Evitar expresiones de negocio extensas dentro del JSX. Comentar los motivos de una decisión cuando el tipo o el nombre no basten.
- Delegar a scripts todo lo que tenga una respuesta determinista. Un comando debe poder validar el contraste, detectar un SVG faltante o ejecutar una prueba, sin enviar la paleta completa a la IA.
- Cuando haga falta asistencia, proporcionar la función afectada, el comportamiento esperado y la prueba que falla. Ejemplo de petición breve: «En cantidades, al retirar la última copia se pierde el foco. Corrige el caso de teclado y ejecuta las pruebas del componente».

## 8. Matriz mínima de aceptación

| Área | Escenario reproducible | Resultado requerido |
| --- | --- | --- |
| Identidad de carta | Registrar tres copias de MEG 076 y otra como MEG 76 en el mismo grupo | Un registro con cuatro copias |
| Ubicaciones | Repartir siete copias entre dos grupos y mover dos | Cambia el reparto y el inventario sigue mostrando siete |
| Energías | Partir de 48 cartas y añadir 12 energías básicas de dos tipos | El grupo muestra 60/60. Inventario y valoración siguen considerando 48. El JSON del grupo incluye 60. |
| Cancelación | Editar las ocho energías y cancelar | Cantidades iniciales intactas en ambos dispositivos |
| Concurrencia | Ajustar el mismo registro desde dos sesiones con revisiones distintas | Se detecta el conflicto y se conserva el cambio confirmado |
| Sin conexión | Agregar una carta sin red y recuperar conexión | Una sola incorporación visible en la segunda sesión |
| Valoración | Abrir con precios completos en A y caché vacía en B | Mismo total compartido sin consulta masiva ni degradación por caché parcial |
| Mazos | Probar colección, informal, oficial Estándar y oficial Expandido | Se aplican las comprobaciones correspondientes. Los avisos permiten seguir editando. |
| Registro | Cambiar de 1023 a 1024 px con un borrador y ajustar una copia en la lista | Aparece la vista dividida con desplazamiento independiente y el borrador se conserva |
| Accesibilidad | Navegar por teclado y tacto en ambos temas, desde 320 px | Foco visible, controles táctiles de 44 px, contraste de texto de 4,5:1 y límites funcionales de 3:1 |
| Actualización | Abrir la PWA anterior, actualizar y volver a abrir sin red | Arrancan los recursos nuevos y se conservan preferencias y datos previamente disponibles |

### Repetir la aceptación

Ejecuta `npm run check` y `npm run test:e2e` desde la raíz. Las pruebas de [aceptación](../integration/acceptance.spec.ts) pausan la lectura de una transacción en el emulador para que otra sesión confirme siete copias. Al reanudar se exige el aviso de conflicto y se comprueba el resultado después de recargar.

Las pruebas de [accesibilidad](../integration/accessibility.spec.ts) usan Chrome o Chromium con entrada táctil simulada a 320 × 640 en claro y oscuro. Revisan inicio, creación de grupo, registro, grupo, carta ampliada, energías, cantidad e inventario. Comprueban controles activos de 44 × 44 px, navegación por teclado, foco visible y contraste de texto con axe. La [prueba de contraste](../scripts/contrast.test.mjs) comprueba los límites de controles y el foco con las superficies de ambos temas.

## 9. Cierre de la migración

El primer entregable hasta la fase 2 y la migración funcional completa están implementados. Se verificó `npm run check`, `npm run test:e2e` y `npm run test:preview` el 27 de diciembre de 2026.

- [x] El repositorio incluye instrucciones reproducibles para Windows y una versión de referencia recuperable.
- [x] Las pruebas de inventario y energías se ejecutan con datos ficticios desde un clon limpio.
- [x] React y TypeScript funcionan en paralelo con la versión estable durante la transición; la aplicación migrada se publica desde `dist/`.
- [x] Los temas se generan desde la paleta y los ejemplos muestran los controles de cantidad y energía.
- [x] Un programador puede localizar, modificar y validar esos controles siguiendo únicamente la guía del repositorio.
- [ ] Registrar la línea base de tiempos, recursos y consultas y comparar tres tareas de edición. La práctica documentada de la fase 2 registra una tarea, pero no hay datos comparables anteriores y posteriores.

Los recorridos de la matriz, la reversión, la actualización PWA y el flujo de publicación están cubiertos por pruebas. La versión publicada corresponde a `origin/main` (`0d5c72c`); el commit local siguiente añade pruebas y documentación, sin cambios de aplicación. El seguimiento pendiente son las mediciones cuantitativas iniciales y comparativas; no bloquean el cierre técnico ni el despliegue.
