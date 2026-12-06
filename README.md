# Espejo Virtual — V0.4

Actualización del prototipo para tablet: conserva cámara frontal, seguimiento facial y suavizado adaptativo de V0.3; añade guías y una estimación inicial de la forma del rostro.

## Novedades
- Etiqueta visible **PROTOTIPO · V0.4** y rutas de CSS/JavaScript con `?v=0.4.0` para reducir problemas de caché.
- Conserva MediaPipe Face Landmarker, aceleración GPU con alternativa CPU, seguimiento de puntos y métricas de FPS/latencia.
- Añade guías visuales aproximadas para anchura superior/frente, pómulos y mandíbula.
- Calcula relaciones de longitud facial, anchura superior y mandíbula respecto a los pómulos.
- Presenta una clasificación inicial: ovalado, redondo, cuadrado, alargado, corazón o diamante; solicita una vista frontal cuando detecta una posición demasiado girada.
- Promedia mediciones recientes para evitar que la etiqueta cambie por cada fotograma.

## Publicar en GitHub Pages
1. Descomprime el ZIP.
2. Abre la carpeta `EspejoVirtual` que está dentro del ZIP.
3. Reemplaza en la raíz del repositorio los cuatro archivos: `index.html`, `styles.css`, `app.js` y `README.md`.
4. Confirma los cambios con **Commit changes**.
5. Espera a que GitHub Pages publique la actualización.
6. En la tablet, cierra la pestaña anterior y vuelve a abrir la página. Comprueba que el encabezado muestre **PROTOTIPO · V0.4**.

## Cómo probar la medición
- Coloca la tablet a la altura de los ojos y a una distancia cómoda, con iluminación uniforme.
- Mira directamente a la cámara, mantén la cabeza recta y el rostro centrado durante unos segundos.
- Después gira suavemente a ambos lados para comprobar que el seguimiento continúa estable. La clasificación está pensada principalmente para la vista frontal.

## Límites importantes
La forma del rostro se estima mediante puntos faciales y proporciones aproximadas; no es una medición clínica ni una clasificación definitiva. Los índices usados para frente/sienes son referencias faciales, no la línea real del cabello. El modelo no reconstruye por completo la parte superior del cráneo, especialmente si el cabello oculta el contorno. Ángulo, distancia, expresión, iluminación y perspectiva pueden cambiar el resultado. Por eso esta versión es una primera prueba técnica, no una recomendación automática de corte.

## Requisitos y privacidad
- Chrome moderno, permiso de cámara y HTTPS (GitHub Pages lo proporciona).
- Conexión a Internet para cargar MediaPipe, WASM y el modelo.
- El video se procesa en este dispositivo; el prototipo no guarda ni transmite la imagen.
- FPS y milisegundos son indicadores aproximados y dependen del dispositivo, navegador e iluminación.
