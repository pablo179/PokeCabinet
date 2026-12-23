# Cartadex

Aplicación web instalable para organizar cartas físicas. Firebase Hosting publica la carpeta public al actualizar main. No requiere compilación.

El inventario se guarda en IndexedDB en cada dispositivo. Usa Exportar todo en JSON para respaldarlo antes de cambiar de navegador o dispositivo. Nunca subas los respaldos al repositorio.

Al actualizar los archivos de public, cambia la versión de caché en sw.js.
