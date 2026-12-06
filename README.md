# Espejo Virtual — V0.3

Actualización del prototipo para tablet: cámara frontal y seguimiento facial con MediaPipe Face Landmarker.

## Mejoras de esta versión
- Etiqueta visible **PROTOTIPO · V0.3** dentro de la aplicación.
- La primera detección coloca los puntos directamente, sin arrastrar coordenadas anteriores.
- Durante los primeros 1.2 segundos se prioriza una respuesta rápida.
- Suavizado adaptable: responde más rápido ante movimientos y filtra moderadamente cuando el rostro permanece quieto.
- Conserva los 478 puntos para cálculos internos y dibuja puntos representativos para reducir carga gráfica.
- Conserva los indicadores aproximados de FPS y tiempo de análisis.
- Conserva el intento de aceleración GPU con alternativa CPU.
- Agrega un identificador de versión a las rutas de CSS y JavaScript para ayudar a evitar que Chrome reutilice archivos antiguos desde caché.

## Publicar en GitHub Pages
1. Descomprime el ZIP.
2. Abre la carpeta `EspejoVirtual` que está dentro del ZIP.
3. Reemplaza en la raíz del repositorio los cuatro archivos: `index.html`, `styles.css`, `app.js` y `README.md`.
4. Confirma los cambios con **Commit changes**.
5. Espera a que GitHub Pages publique la actualización.
6. En la tablet, cierra la pestaña anterior y vuelve a abrir la página. Comprueba que el encabezado muestre **PROTOTIPO · V0.3**.

La dirección habitual será `https://TU-USUARIO.github.io/EspejoVirtual/`.

## Requisitos y privacidad
- Chrome moderno y permiso de cámara.
- HTTPS (GitHub Pages lo proporciona).
- Conexión a Internet para cargar MediaPipe, WASM y el modelo.
- El video se procesa localmente; este prototipo no guarda ni transmite la imagen.

## Nota de prueba
Los valores FPS y milisegundos son indicadores aproximados del navegador. El filtro adaptable busca reducir el retraso al moverse sin aumentar demasiado la vibración cuando el rostro está quieto. El rendimiento real depende del dispositivo, navegador e iluminación.
