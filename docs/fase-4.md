# Fase 4 · Pantallas del piloto

Con `npm run dev` puedes editar las pantallas usando cuentas de prueba en los emuladores. La galería sigue en `npm run ui`. Para cambiar el aspecto de un flujo, empieza en el archivo TSX correspondiente.

| Qué quieres cambiar | Archivo |
| --- | --- |
| Inicio de sesión, cuenta, sincronización, cabecera e instalación | `src/pilot/Session.tsx` |
| Inicio, grupos, mazos, inventario, valoración y botones de respaldo | `src/pilot/Screens.tsx` |
| Edición y eliminación de grupos, traslado y confirmación del respaldo | `src/pilot/Dialogs.tsx` |
| Cantidad, ubicaciones, selección táctil y movimiento de varias cartas | `src/pilot/Cards.tsx` |
| Búsqueda, expansión y orden de filas | `src/features/inventory/filterCards.ts` |
| Registro y destino | `src/pilot/Registration.tsx` |
| Imagen ampliada, precio y acciones de la carta | `src/pilot/Viewer.tsx` |
| Avisos por formato y composición del mazo | `src/features/decks/DeckReport.tsx` |
| Importación y exportación v2 | `src/features/backups/` |

## Convivencia con la versión estable

Vite prepara el piloto a partir de los recursos de la aplicación estable. `src/pilot/connectInventory.ts` conecta una sesión de Firestore y `src/pilot/connectScreens.ts` sustituye los bloques de presentación por llamadas a React. `src/pilot/views.tsx` monta las vistas y los diálogos. El adaptador comprueba los límites de los bloques al compilar. Si se renombra una función compartida en la versión estable, revisa esos límites.

El piloto reutiliza el inicio de sesión con Firebase, las sugerencias locales de expansiones, la captura y el autocompletado del formulario, la lectura y escritura de archivos, los datos locales de validación y las consultas de mazos. La presentación del informe está separada del análisis y de las consultas. Las modificaciones de inventario pasan por la sesión de la fase 3. Los componentes reciben datos y acciones y carecen de credenciales de Firebase.

## Comprobaciones

- `npm run check` revisa formato, ESLint, pruebas de dominio, TypeScript y compilación.
- `npm run test:ui` ejecuta la galería de cantidades, temas y energías.
- `npm run test:pilot` necesita los puertos de los emuladores disponibles. Inicia Auth y Firestore con un proyecto de demostración, verifica el aislamiento de desarrollo y compilación y ejecuta los recorridos de Playwright. Con los emuladores de desarrollo ya activos se puede usar `npm run verify:pilot`.
- Las pruebas cubren permisos, duplicados, edición y eliminación de grupos, cantidades inválidas, traslados, caché parcial, mazos sin catálogo, registro y vista ampliada con respuestas de prueba, búsqueda sin resultados y restauración de JSON v2 con cartas y energías. También prueban el rechazo de un total incorrecto y la cancelación antes de reemplazar el inventario.

El piloto muestra las instrucciones de instalación. La instalación real, el trabajador de servicio y el despliegue del piloto corresponden a la fase 5.
