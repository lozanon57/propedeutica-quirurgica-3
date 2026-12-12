# Propedéutica Quirúrgica · 3.º UCM

App de estudio de la asignatura completa de Fisiopatología y Propedéutica Quirúrgica (37 temas, `data/temas.json`).

**Feed social.** Cada tema es una cuenta (`@quemaduras`, `@politrauma`…) que publica historias, posts en carrusel
y reels (minicasos verticales con pregunta), en `data/feed/<id>.json`. Todo sale de la clase y cita su página.
`python3 tools/validate_feed.py` comprueba el formato. Los reels fallados y los posts guardados entran en el repaso espaciado.

**Feed de 30 días** (`js/schedule.js`, pruebas en `tools/schedule.test.mjs`). Las 694 piezas se reparten en 30 entregas en orden de temario;
cada día se abre una a partir del día en que el alumno entra por primera vez, con piezas de 1, 3 y 7 días antes para recordar.
Se guarda qué historia, post y reel ha visto cada alumno y qué días dejó a medias. `#/explorar` muestra todo sin esperar.

**Temas ligeros (33).** Test, cortas y desarrollo importados del banco QUAERO 3.º con `python3 tools/import_banco.py`
(formato de examen: 4 opciones, cortas de hasta 20 palabras, desarrollo con rúbrica sobre 10).

**Clases completas (4):** Temas 25-26 (arterial), 27 (venosa y linfática), 32 (tecnología avanzada) y 39 (intraoperatorio).

Cada clase sigue el método del caso: paciente y punto de decisión, bloques conceptuales, resolución razonada,
audioguía narrada a partir de las notas del ponente, y autoevaluación (14 preguntas tipo test con explicación
de cada opción, 10 de respuesta corta y 3 de desarrollo con respuesta modelo y rúbrica).

Web estática sin dependencias. Contenidos en `data/*.json`; `python3 tools/validate.py` comprueba el esquema.
La audioguía (voz neural es-ES-AlvaroNeural) y las imágenes de las diapositivas se regeneran desde los .pptx y sus PDF con
`tools/build_audioguide.py`. Para usar una grabación propia basta con reemplazar `audio/<clase>_<nn>.mp3`
(y actualizar su duración `seg` en `data/audioguia.json`). `tools/e2e.js` recorre la app entera en el navegador.
