# Instalación y configuración

[Índice de documentación](README.md)

## Requisitos y configuración

Necesitas Docker Desktop con contenedores Linux y Node.js 22.12 o superior. Las imágenes de la aplicación usan Node 24. Los ejemplos se ejecutan en PowerShell desde la raíz del repositorio.

Si no existe `.env`, copia [.env.example](../.env.example) y configura `DB_PASSWORD`. No sobrescribas un `.env` existente ni lo subas a Git.

| Variable | Uso |
|---|---|
| `DB_PASSWORD` | Contraseña local de PostgreSQL. Obligatoria para el servicio `db` de Compose. |
| `DB_PORT` | Puerto de PostgreSQL en el anfitrión; por defecto, `5432`. |
| `DB_HOST`, `DB_NAME`, `DB_USER` | Alternativa a los valores locales `127.0.0.1`, `leetbattle` y `leetbattle_dev`. |
| `DATABASE_URL` | Conexión completa a PostgreSQL; sustituye las variables de conexión del backend y el juez. |
| `SESSION_SECRET` | Secreto estable de al menos 32 caracteres para sesiones persistentes y autenticación en dos pasos. Obligatorio en producción. |
| `APP_ORIGIN` | Origen de la web; en desarrollo, `http://127.0.0.1:5173`. |
| `PORT` | Puerto de la API; por defecto, `3000`. |

Puedes generar un secreto y añadirlo al `.env` como `SESSION_SECRET`:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Configúralo antes de activar dos pasos y consérvalo en los respaldos privados: también permite descifrar las claves de los autenticadores. Sin él se usa un secreto temporal en desarrollo y no se permite activar dos pasos. Consulta [Seguridad](seguridad.md).

## Preparar PostgreSQL

```powershell
docker compose up -d --wait db
docker compose exec -T db sh /leetbattle/db/migrar.sh
docker compose ps db
```

El servicio debe aparecer como `healthy`. Las migraciones ya aplicadas se omiten; repetir estos comandos no borra los datos. Para cambiar el esquema, añade una migración nueva en [db/migraciones/](../db/migraciones/).

## Desarrollo con Node

```powershell
npm ci
npm run dev
```

Abre **http://127.0.0.1:5173**. También se admite `http://localhost:5173` en desarrollo, pero mantén una misma dirección: cada host tiene sus propias cookies. Ctrl+C para la web y la API.

Para procesar envíos, prepara y ejecuta el [juez](juez-ejercicios.md) en otra terminal del anfitrión:

```powershell
npm run judge:build
npm run judge
```

Construye la imagen una vez y de nuevo cuando cambie su Dockerfile. Mantén el worker abierto mientras se use la evaluación de práctica o duelos. No ejecutes una segunda copia sobre la misma base de datos.

## Web y API en Docker

Después de preparar la base de datos:

```powershell
docker compose --profile app up --build
```

Abre la misma dirección, **http://127.0.0.1:5173**. No ejecutes esta alternativa y `npm run dev` simultáneamente: comparten puertos. El código se monta como volumen; Vite usa sondeo para detectar cambios desde Windows.

El juez sigue ejecutándose con `npm run judge` **en el anfitrión**, con Node, sus dependencias, Docker CLI y acceso al PostgreSQL local. No lo arranques mediante `docker compose exec backend`: Docker debe poder montar el JAR temporal del anfitrión.

Si cambian las dependencias, reconstruye las imágenes y actualiza su volumen:

```powershell
docker compose run --rm --no-deps backend npm ci
docker compose --profile app up --build
```

Tras cambiar variables del `.env`, recrea la API con `docker compose up -d backend`.

## Problemas de arranque

| Síntoma | Comprobación |
|---|---|
| La terminal no reconoce `npm` | Comprueba `node --version` y `npm --version`. Instala Node si falta y reinicia Visual Studio Code para que sus terminales reciban el PATH actualizado. |
| Un comando de npm no encuentra el proyecto | Abre la terminal en la raíz, donde está [package.json](../package.json). |
| Los envíos siguen pendientes | Comprueba Docker, la imagen Java y la terminal de `npm run judge`. Reinicia el worker al actualizar su código. |
| Se pierde la sesión al cambiar de dirección | Usa siempre el mismo host y protocolo, y configura un `SESSION_SECRET` estable. |
| No está disponible una tabla o una función nueva | Aplica todas las migraciones con `db/migrar.sh`. |
| Un puerto está ocupado | Comprueba que no tengas a la vez la web local y los servicios `app` de Compose. |

## Datos y mantenimiento local

```powershell
docker compose logs --tail 100 db
docker compose stop db
```

Los datos están en un volumen de Docker. `docker compose stop db` y `docker compose down` lo conservan; **`docker compose down -v` elimina los volúmenes y sus datos**.

Para hacer consultas:

```powershell
docker compose exec db psql -U leetbattle_dev -d leetbattle
```

Dentro de `psql`, `\dt` lista las tablas, `\d envios` muestra una estructura y `\q` sale. Las consultas SQL terminan en `;`.

## Compilación y despliegue

```powershell
npm run build
npm start
```

Express sirve `frontend/dist` y la API desde el mismo origen. Para probar esta modalidad en local, configura `APP_ORIGIN=http://127.0.0.1:3000`.

El [Dockerfile](../Dockerfile) tiene una etapa `production`. Antes de desplegar con `NODE_ENV=production`, configura PostgreSQL, un `SESSION_SECRET` estable y `APP_ORIGIN` con la URL HTTPS real. Las cookies de producción requieren HTTPS y se asume un proxy de confianza delante de Express. El proxy debe permitir el upgrade WebSocket de `/api/duelos/:codigo/events`.

El perfil `app` de [compose.yaml](../compose.yaml) es el entorno de desarrollo; no cambia a producción por ejecutar `npm run build`. El juez es un proceso separado y necesita su propia puesta en marcha en el anfitrión de despliegue.
