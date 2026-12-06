# Espejo Virtual — V0.1

Prototipo web para tablet: activa la cámara frontal y utiliza MediaPipe Face Landmarker para detectar y seguir puntos faciales en tiempo real.

## Qué incluye

- Interfaz adaptable a tablet y móvil.
- Cámara frontal con vista tipo espejo.
- Seguimiento facial con puntos y contorno aproximado.
- Botones para activar y detener la cámara.
- El video no se guarda ni se envía desde esta aplicación.

## Requisitos

- Navegador moderno (Chrome recomendado).
- Permiso de cámara.
- Conexión a Internet para descargar MediaPipe y el modelo facial la primera vez.
- Para usar la cámara, la página debe servirse por HTTPS o desde `localhost`.

## Publicar directamente en GitHub Pages (sin Node.js)

1. Crea un repositorio público llamado exactamente `EspejoVirtual`.
2. Descomprime este ZIP en tu computadora.
3. En el repositorio, selecciona **Add file → Upload files**.
4. Sube el contenido de esta carpeta, no la carpeta contenedora. `index.html`, `app.js` y `styles.css` deben quedar en la raíz del repositorio.
5. Confirma los cambios con **Commit changes**.
6. Abre **Settings → Pages**.
7. En **Build and deployment**, selecciona **Deploy from a branch**.
8. Selecciona la rama `main` y la carpeta `/ (root)`, y guarda.
9. Espera a que GitHub Pages publique el sitio. La dirección será:
   `https://TU-USUARIO.github.io/EspejoVirtual/`

## Probar en la Samsung Galaxy Tab

1. Abre la dirección HTTPS en Chrome.
2. Pulsa **Activar espejo**.
3. Acepta el permiso de cámara.
4. Mira hacia la cámara frontal y comprueba el seguimiento.
5. Pulsa **Detener** para apagar la cámara.

Si la cámara no se activa, revisa los permisos del sitio en Chrome y confirma que no estés usando una vista previa HTTP.

## Notas técnicas

- Esta primera entrega es una web estática; no requiere base de datos, servidor propio, npm ni compilación.
- MediaPipe Tasks Vision se importa desde jsDelivr (versión 0.10.14).
- El modelo Face Landmarker se descarga desde Google Cloud Storage.
- Por lo anterior, la detección necesita conexión a Internet.
- Si el dispositivo o navegador no admite el delegado GPU seleccionado, podría ser necesario cambiar `delegate: "GPU"` por `delegate: "CPU"` en `app.js`.
- La detección facial es una prueba técnica, no un análisis profesional de forma de rostro ni una recomendación de cortes.
