# PokéCabinet · Assets de identidad visual

Paquete de diseño preparado a partir del concepto aprobado: tres cartas superpuestas en petróleo, nogal y pergamino, doble marco fino en bronce y estrella ámbar de cuatro puntas, sin círculo.

## Archivos

- `mark.svg`: símbolo independiente, transparente y completamente vectorial. Ideal para el encabezado junto con el nombre escrito en texto HTML.
- `mark-512.png`: alternativa rasterizada transparente, 512 px de ancho.
- `logo-light.svg` y `logo-dark.svg`: composiciones horizontales para fondos claros/oscuros; el texto está convertido a trazados para mantener su apariencia.
- `logo-light-editable.svg` y `logo-dark-editable.svg`: versiones con texto vivo, usando la familia system-ui.
- `logo-light.png` y `logo-dark.png`: exportaciones transparentes de 1728 × 360 px.
- `app-icon.svg`: icono cuadrado con fondo sólido petróleo; otras versiones incluyen esquinas redondeadas (`app-icon-rounded.svg`) y márgenes de seguridad para máscaras del SO (`app-icon-maskable.svg`).
- `icon-192.png` / `icon-512.png`: iconos normales de la PWA.
- `maskable-192.png` / `maskable-512.png`: iconos con margen de seguridad para máscaras del sistema operativo.
- `apple-touch-icon.png`: 180 × 180 px.
- `favicon.svg`, `favicon.ico` y PNG de 16, 32 y 48 px: variante simplificada que omite la línea interior para mayor legibilidad.
- `palette.json`: colores del logotipo, tokens de interfaz para ambos temas y colores complementarios opcionales.
- `manifest-icons.json`: ejemplo de los cuatro elementos para la propiedad `icons` del manifiesto de la PWA.

## Integración sugerida

1. Copiar los iconos PNG normales y maskable a `public/icons/` (o la carpeta estática equivalente). Adaptar las rutas del archivo `manifest-icons.json` si el proyecto utiliza otra configuración.
2. Reemplazar solo la propiedad `icons` del manifiesto. Actualizar los campos `name` y `short_name` a `PokéCabinet`, preservando el resto del manifiesto y las configuraciones de caché y sincronización.
3. Copiar `favicon.svg`, `favicon.ico` y `apple-touch-icon.png` a la ubicación estática que utiliza el proyecto, y actualizar los enlaces del documento HTML. Ejemplo para archivos en la raíz:

```html
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="alternate icon" href="/favicon.ico">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
```

4. Para el encabezado, se recomienda usar `mark.svg` junto a texto HTML «PokéCabinet» y conservar la familia, peso y tamaño de fuente que la interfaz actual ya utiliza. Las composiciones SVG con texto a trazados sirven también para usos estáticos.
5. Revisar las variantes de los iconos en los dispositivos objetivo y actualizar las referencias/cachés del service worker según la configuración real del proyecto.

## Notas de diseño

La geometría se reconstruyó manualmente en formato vectorial a partir del concepto aprobado, por lo que pequeñas diferencias respecto al boceto rasterizado son intencionadas. Todos los archivos de iconos comparten la misma geometría base; el favicon simplifica los marcos y la versión maskable reserva más margen. La dirección y la paleta principal de ambos temas están aprobadas; los tokens auxiliares requieren revisión en la aplicación real. Estos archivos no modifican la aplicación desplegada.

- `reference-concept.png`: boceto aprobado, incluido como referencia visual (no es un asset de producción).

## Banner «Mi colección» (aprobado)

- `banner-cards.png`: ilustración maestra de tres cartas con fondo transparente (1495 × 1052 px).
- `banner-cards-960.webp` y `banner-cards-480.webp`: versiones web optimizadas que conservan la transparencia; utilizar según el tamaño visible y la densidad del dispositivo.
- Este asset se coloca a la derecha del banner, como decoración sin texto ni interacción. Recortar suavemente con el contenedor si se desea replicar el concepto inicial, manteniendo la estrella visible y el texto de estadísticas legible.
- Mantener el fondo cálido nogal separado del asset; no reutilizar el boceto de pantalla completa como imagen. Usar el fondo sólido nogal `#594231` y el texto pergamino `#F1E1C4` en ambos temas. No incorporar textura adicional sin aprobación.
- Consultar `Pokecabinet-design.md` para la especificación general; preservar la tipografía y tamaños actuales.


## Iconos de tipos de grupo (aprobados)

| SVG | Tipo | Diseño |
|---|---|---|
| `group-collection.svg` | Colección | Álbum/binder con cuatro bolsillos de cartas (opción C). |
| `group-deck-official.svg` | Mazo oficial de juego | Tres cartas alineadas con estrella dorada. |
| `group-deck-informal.svg` | Mazo informal de juego | Tres cartas en abanico sin estrella. |

- Vincular al tipo de grupo real, no al nombre elegido por el usuario (Bulk, Binder, etc.).
- Reutilizar el icono oficial tanto para Estándar como para Expandido; mostrar el formato como texto. La estrella no representa validación ni legalidad.
- SVG transparentes con viewBox de 100 × 100; tamaño visible sugerido de 40–48 px en tarjetas de grupo. Verificar contraste y legibilidad en ambos temas, respetando colores personalizados existentes.
- Conservar la etiqueta textual del tipo. Cuando el texto ya transmite el significado, usar los iconos como decoración con `alt=""` o `aria-hidden="true"`.


## Temas y tokens semánticos

- `palette.json` conserva los colores de marca en `brand` y define los tokens de interfaz en `themes.dark` y `themes.light`. Mapearlos a los tokens existentes del proyecto.
- Modo oscuro: fondo grafito verdoso, superficies petróleo/gris y acción principal bronce `#C39B58` con texto grafito `#202827`.
- Modo claro: fondo marfil neutro y acción principal petróleo `#35575D` con texto `#F8F5EE`.
- En ambos temas mantener fondo nogal para el banner de colección y petróleo `#293C42` para inventario, con textos pergamino. No aplicar marrón como fondo general.
- Los tokens de estados auxiliares son valores iniciales; comprobar los contrastes, foco, hover, active y disabled en componentes reales. Consultar la sección 5 de `Pokecabinet-design.md`.
