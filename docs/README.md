# Documentación de LeetBattle

Este archivo es el índice y la guía para mantener la documentación. El [README principal](../README.md) presenta el proyecto y permite arrancarlo; el detalle se organiza aquí por temas.

## Dónde está cada cosa

| Archivo o carpeta | Contenido |
|---|---|
| [instalacion.md](instalacion.md) | Requisitos, `.env`, desarrollo local, Docker, PostgreSQL, despliegue y problemas de arranque. |
| [arquitectura.md](arquitectura.md) | Responsabilidades de cada componente, estructura del código y flujo de un envío. |
| [api.md](api.md) | Rutas HTTP, datos de las peticiones, acceso privado y canal WebSocket. |
| [funcionamiento.md](funcionamiento.md) | Comportamiento de práctica, editor, duelos, clasificación y perfil; limitaciones actuales. |
| [juez-ejercicios.md](juez-ejercicios.md) | Evaluación, aislamiento, casos de prueba y procedimiento para añadir problemas. |
| [seguridad.md](seguridad.md) | Sesiones, contraseñas, fotos, permisos y autenticación en dos pasos. |
| [pruebas.md](pruebas.md) | Comandos, requisitos y cobertura de las pruebas automáticas. |
| [diseno/](diseno/README.md) | Inventario de maquetas, originales de rangos y criterios para guardar imágenes. |
| [GUIA_ENUNCIADOS.md](../GUIA_ENUNCIADOS.md) | Reglas de redacción de ejercicios en español neutro. Se conserva en la raíz como guía específica del proyecto. |
| [AGENTS.md](../AGENTS.md) | Instrucciones para trabajar en el repositorio y guía visual para implementar pantallas. |

## Cómo actualizarla

1. Actualiza el documento del tema cuando cambie el comportamiento correspondiente.
2. Modifica el README principal si cambia la presentación, un requisito o el arranque rápido. Mantén ahí solo lo necesario para empezar.
3. Enlaza las explicaciones compartidas en lugar de copiarlas en varios documentos. La instalación completa pertenece a `instalacion.md`; los contratos de las rutas, a `api.md`.
4. Si aparece un tema que necesita un documento propio, usa un nombre descriptivo en minúsculas y añade su enlace a este índice.
5. Comprueba los enlaces relativos y los comandos afectados. Expresa los requisitos antes de cada procedimiento y usa ejemplos sin secretos ni datos personales reales.

La documentación describe el estado actual. El historial de cambios está en Git y el historial de esquema en [db/migraciones/](../db/migraciones/); no añadas al README una explicación de cada commit o migración. No modifiques una migración aplicada para corregir su historial.

## Imágenes y otros archivos

Las referencias de diseño van en `docs/diseno/`; las imágenes que sirve la web, en `frontend/public/`. Las capturas automáticas, informes y archivos temporales van en las carpetas ignoradas correspondientes, como `test-results/` y `playwright-report/`.

Conserva un original cuando sea necesario para regenerar un recurso o documentar una decisión de diseño. Evita exportaciones repetidas, vídeos y capturas nuevas sin una finalidad concreta. El [inventario de diseño](diseno/README.md) indica cuáles se conservan y por qué.
