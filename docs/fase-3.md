# Fase 3 · Datos y sincronización del piloto

El piloto usa las vistas actuales y la lógica de inventario en TypeScript. Vite conecta ambas partes en `src/pilot/connectInventory.ts`. El adaptador busca límites de funciones en el HTML estable y detiene la compilación si faltan. Antes de renombrar una función en `public/index.html`, comprueba si aparece en ese archivo. Al migrar cada pantalla a React se podrá retirar su adaptación.

## Dónde editar

- `src/features/inventory/model.ts` define las impresiones, existencias, ubicaciones, grupos y totales. Las energías básicas usan los tipos de la fase 2.
- `src/features/inventory/operations.ts` ajusta cantidades, mueve copias y elimina grupos con traslado.
- `src/features/inventory/documents.ts` valida la lectura y calcula las diferencias por revisión. Una carta cuyo grupo ya desapareció se excluye del inventario mientras llega la baja del documento.
- `src/features/backups/` convierte los respaldos y comprueba grupos, cantidades y ubicaciones.
- `src/features/pricing/` administra el precio local y el total compartido en centavos. Una caché con menos cobertura conserva la valoración más completa.
- `src/services/catalog.ts` consulta TCGdex y reutiliza la caché.
- `src/services/inventoryRepository.ts` escucha la colección del usuario, registra altas con incrementos y guarda cambios mediante transacciones. La revisión protege contra cambios simultáneos.
- `src/services/inventorySession.ts` gestiona la cuenta activa, los cambios pendientes y la actualización del total. Al cerrar la sesión se cancelan la escucha y el temporizador.

## Verificación

Ejecuta desde la raíz con las dependencias instaladas mediante `npm ci`.

1. `npm run test:domain` compara cálculos con la versión estable y prueba movimientos, respaldos, conflictos y precios sin Firebase.
2. `npm run check` incluye las pruebas anteriores, formato, lint, tipos y compilación.
3. `npm run test:pilot` inicia emuladores propios de Auth y Firestore. Requiere los puertos del piloto disponibles. Detén primero `npm run dev` si está activo. Playwright abre desarrollo y la compilación local en contextos independientes y prueba también las reglas con otra cuenta.
4. `npm run dev` permite probar manualmente con los emuladores. La galería continúa disponible para editar componentes aislados.

El despliegue estable sigue usando `public/`. La fase 3 conserva las rutas de documentos, las reglas y el formato de respaldo. Abrir el inventario no ejecuta una conversión de datos.
