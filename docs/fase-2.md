# Práctica de edición de PokéCabinet

Abre la raíz del repositorio en VS Code y ejecuta `npm run ui`. Usa la primera tarjeta de [la galería](http://127.0.0.1:5174/) para ver los cambios al guardar. Los componentes reciben sus datos y funciones de guardado desde [Examples.tsx](../src/Examples.tsx). Cada mazo tiene un contador de llamadas a Guardar.

## Ejercicio realizado

Con la página abierta se editaron **dos archivos en tres pasos**.

1. En [QuantityControl.module.css](../src/components/QuantityControl.module.css), cambia `--stepColor` de `var(--info)` a `var(--success)` y `--buttonSize` de 44 a 48 px. Guarda el archivo.
2. En [QuantityControl.tsx](../src/components/QuantityControl.tsx), cambia el atributo `title` del botón central de «Ajustar cantidad» a «Editar copias». Guarda el archivo. El atributo controla el texto emergente al pasar el ratón.
3. Comprueba el texto, el alto y el color de los botones en el navegador. En Chrome se midieron 48 px y el color de éxito del tema claro. Se restauraron los valores originales al finalizar.

Para probar la paleta global se editó solo [palette.json](../public/poke-assets/palette.json). El token claro `primary` pasó temporalmente de `#35575D` a `#375E64`. Chrome recibió la variable nueva al guardar y conservó el documento abierto.

## Comparación con la aplicación estable

| Referencia en public/index.html | Ejemplo React |
| --- | --- |
| Cantidad segmentada y ajuste exacto | Botones de 44 px como mínimo, confirmación al retirar la última copia y diálogo al pulsar la cifra. |
| Ocho energías con entrada numérica | SVG originales, filas en dos columnas por encima de 700 px y una hasta 700 px. Cantidades de 0 a 999999. |
| Indicador de mazo | Se conserva el fondo elevado, éxito para 60/60 y aviso por exceso o déficit. Bosque parte de 48 cartas y 12 energías. |
| Temas | Preferencia del sistema hasta elegir el modo y persistencia individual en cada origen. |
| Modal | Foco inicial en Cancelar o en el tipo elegido. Escape descarta, el foco vuelve al botón de origen. |

Las pruebas de [Playwright](../tests/examples.spec.ts) ejercitan los componentes mediante la página local. Cambia las ocho cantidades y cancela para comprobar que el contador sigue en cero. Guarda varios tipos juntos para ver un solo incremento. La integración con el repositorio de inventario se hará en la fase 3.
