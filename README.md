# Espejo Virtual — V0.2

Actualización del prototipo para tablet: cámara frontal y seguimiento facial con MediaPipe Face Landmarker.

## Mejoras de esta versión
- Captura de cámara con resolución objetivo de 640 × 480 para reducir carga.
- Dibujo de puntos faciales seleccionados en lugar de los 478 puntos.
- Suavizado moderado de coordenadas para reducir vibración.
- Intento de aceleración GPU con alternativa CPU si GPU no está disponible.
- Indicadores aproximados de FPS y tiempo de análisis.
- Mantiene la interfaz oscura y adaptable de la primera versión.

## Publicar en GitHub Pages
1. Descomprime el ZIP.
2. En el repositorio `EspejoVirtual`, reemplaza los archivos `index.html`, `styles.css`, `app.js` y `README.md` por los de esta versión.
3. Confirma los cambios con **Commit changes**.
4. Espera a que GitHub Pages publique la actualización.
5. En la tablet, vuelve a cargar la página. Si aparece la versión anterior, cierra la pestaña y vuelve a abrirla o limpia los datos en caché del sitio.

La dirección habitual será `https://TU-USUARIO.github.io/EspejoVirtual/`.

## Requisitos y privacidad
- Chrome moderno y permiso de cámara.
- HTTPS (GitHub Pages lo proporciona).
- Conexión a Internet para cargar MediaPipe, WASM y el modelo.
- El video se procesa localmente y este prototipo no guarda ni transmite la imagen.

## Nota de prueba
Los valores FPS y milisegundos son indicadores aproximados del navegador, no una medición de laboratorio. Si la opción GPU falla, el código intenta CPU. La suavización puede reducir vibración, pero cualquier filtro puede introducir un pequeño retraso; por eso se mantiene moderada.
