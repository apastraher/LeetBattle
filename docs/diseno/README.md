# Referencias de diseño

[Índice de documentación](../README.md)

Esta carpeta conserva las maquetas originales del proyecto y las imágenes fuente de las insignias. Las maquetas sirven como referencia de composición y como material del TFG: contienen textos y datos ilustrativos y no representan necesariamente el comportamiento actual. La guía de colores y tipografía para implementar pantallas está en [AGENTS.md](../../AGENTS.md).

## Maquetas

| Archivo | Referencia |
|---|---|
| [pagina_inicio.png](pagina_inicio.png) | Composición inicial de Inicio. |
| [pagina_inicio_perfil_desplegado.png](pagina_inicio_perfil_desplegado.png) | Inicio con el menú de cuenta abierto; documenta un estado distinto. |
| [ejercicios.png](ejercicios.png) | Catálogo y categorías de dificultad. |
| [pagina_clasificacion.png](pagina_clasificacion.png) | Clasificación e insignias. |
| [pagina_perfil.png](pagina_perfil.png) | Composición original del perfil. |
| [inicio_sesion.png](inicio_sesion.png) | Formulario de acceso. |
| [registro.png](registro.png) | Formulario de registro. |

Las siete maquetas ocupan unos 355 KiB en conjunto. Se conservan porque aportan referencias distintas; no se han encontrado archivos idénticos entre las doce imágenes de esta carpeta y `rangos/`.

## Originales de rangos

[rangos/](rangos/) contiene `Bronce.png`, `Plata.png`, `Oro.png`, `Diamante.png` y `Maestro.png`. Son los originales que usa [scripts/optimizar-rangos.mjs](../../scripts/optimizar-rangos.mjs). No son copias prescindibles de los WebP: permiten regenerarlos sin partir de una imagen ya reducida y comprimida.

Con las dependencias y el navegador de Playwright instalados:

```powershell
node scripts/optimizar-rangos.mjs
```

El script recorta márgenes vacíos, conserva la proporción y transparencia y genera WebP de 192 × 154 en [frontend/public/rangos/](../../frontend/public/rangos/). Solo esas versiones optimizadas se sirven en la web. El logo y el avatar predeterminado también pertenecen a `frontend/public/` porque son recursos de la aplicación.

## Criterios para conservar imágenes

- Guarda aquí una maqueta si documenta una pantalla, estado o decisión útil. Sustituye exportaciones repetidas en vez de acumular versiones casi iguales.
- Conserva los originales necesarios para generar recursos. Documenta el script y la ubicación del resultado.
- Usa datos ficticios en las nuevas maquetas y capturas que se vayan a publicar.
- Deja capturas de depuración, trazas e informes de pruebas en `test-results/` y `playwright-report/`, que están ignorados por Git.
- Para archivos editables grandes o vídeos, mantén el original en la herramienta de diseño o almacenamiento correspondiente y documenta su ubicación; evita añadir cada exportación al historial.

La revisión actual suma unos **1,04 MiB en doce PNG**. Se mantienen los archivos y sus rutas porque su tamaño es reducido y tienen una función identificada. La limpieza consiste en dejar un inventario claro y evitar nuevas copias innecesarias.
