# LeetBattle

Mi TFG de DAW: una web para practicar programación en Java y competir en duelos 1v1.

## Qué incluye

- Catálogo de ejercicios, ejemplos y reto diario.
- Editor Java con borradores y preferencias por cuenta.
- Evaluación de soluciones con un juez aislado en Docker.
- Amigos, chat privado y retos a duelo desde la conversación.
- Duelos casuales por invitación y clasificatorias con emparejamiento, puntos y resultados en tiempo real.
- Clasificación, perfil, estadísticas y verificación en dos pasos.
- Temas claro y oscuro y diseño adaptable a móvil.
- Ayuda con primeros pasos, veredictos y reglas de los duelos.

Frontend con React, Vite y Tailwind CSS; API con Express; base de datos PostgreSQL y juez Java 21.

## Arranque rápido

Necesitas Docker Desktop en modo Linux y Node.js 22.12 o superior (el proyecto usa Node 24 en Docker). Ejecuta los comandos desde la raíz del repositorio.

Si todavía no tienes `.env`, copia [.env.example](.env.example) y configura `DB_PASSWORD`. Conserva cualquier configuración existente. Para activar dos pasos y mantener las sesiones tras reiniciar, configura también un `SESSION_SECRET` estable: [instrucciones de instalación](docs/instalacion.md).

```powershell
docker compose up -d --wait db
docker compose exec -T db sh /leetbattle/db/migrar.sh
npm ci
npm run dev
```

Abre **http://127.0.0.1:5173**. Crea una cuenta desde Registro; no hay credenciales de demostración. Mantén la misma dirección al navegar para conservar las cookies de sesión.

Para evaluar soluciones, construye la imagen Java una vez:

```powershell
npm run judge:build
```

Después, abre otra terminal **en el equipo anfitrión**, desde la raíz, y déjala ejecutando:

```powershell
npm run judge
```

El juez también es necesario para los duelos. Sin él, los envíos permanecen en cola. Ctrl+C detiene la web o el juez en su terminal correspondiente.

La alternativa con la web y la API en Docker, la configuración y las soluciones a problemas de arranque están en [Instalación](docs/instalacion.md).

## Comprobar el proyecto

Con PostgreSQL preparado:

```powershell
npm test
npm run build
```

Para comprobar el juez, el catálogo y los recorridos del navegador, consulta [Pruebas](docs/pruebas.md), donde se indican sus requisitos.

## Documentación

El [índice y las reglas de documentación](docs/README.md) explican la estructura y dónde mantener cada tema.

| Tema | Documento |
|---|---|
| Instalación, configuración y despliegue | [Instalación](docs/instalacion.md) |
| Componentes y organización del código | [Arquitectura](docs/arquitectura.md) |
| Rutas HTTP y WebSocket | [API](docs/api.md) |
| Práctica, duelos, clasificación y perfil | [Funcionamiento](docs/funcionamiento.md) |
| Juez, casos de prueba y nuevos ejercicios | [Juez y ejercicios](docs/juez-ejercicios.md) |
| Sesiones, fotos y verificación en dos pasos | [Seguridad](docs/seguridad.md) |
| Comprobaciones automáticas | [Pruebas](docs/pruebas.md) |
| Maquetas y archivos gráficos originales | [Diseño](docs/diseno/README.md) |
