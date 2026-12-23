# Cartadex

PWA con acceso mediante Google y datos privados por UID en Firestore. La aplicación escucha users/{uid}/inventory. Cada documento registra una impresión en un grupo. El documento meta guarda los grupos y la revisión del inventario.

Las altas usan incrementos atómicos. Los traslados y ajustes requieren conexión y verifican la revisión en una transacción. La caché de Firestore permanece en el navegador. Usa dispositivos de confianza.

## Publicación

Publica firestore.rules en la base (default) antes de desplegar la web. GitHub Actions solo publica public/ en Firebase Hosting. Incrementa la versión en public/sw.js cuando cambie la aplicación.

El SDK ya se incluye en public/firebase.js. Para regenerarlo con Node instalado, desde la raíz:

    npm install --no-save firebase@13.5.1 esbuild@0.28.2
    npx esbuild sdk.js --bundle --minify --global-name=FB --outfile=public/firebase.js
