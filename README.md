# VideoHub

Plataforma web para publicar, explorar y reproducir contenido audiovisual, inspirada en servicios como YouTube, Vimeo y Dailymotion. Proyecto de **Tecnologías de Desarrollo en el Servidor (ESI3944N)** – ITESO, otoño 2026.

## En producción

| Qué | URL |
|---|---|
| Aplicación (vistas) | <https://videohub-yot0.onrender.com> |
| API | <https://videohub-yot0.onrender.com/api> |
| Documentación del API (Swagger) | <https://videohub-yot0.onrender.com/docs> |
| Especificación OpenAPI (JSON) | <https://videohub-yot0.onrender.com/docs/openapi.json> |
| Health check | <https://videohub-yot0.onrender.com/health/ready> (y `/health/live`) |
| Tiempo real (Socket.IO) | `wss://videohub-yot0.onrender.com` |
| Cliente web | No hay un cliente aparte: las vistas de Handlebars viven en el mismo servicio |

> El plan gratuito de Render apaga el servicio después de unos minutos sin peticiones. La primera petición tarda cerca de un minuto (*cold start*); abre el health check y espera la respuesta antes de probar.

### Usuarios de prueba en producción

Los crea `npm run seed` contra la base de producción, con contraseñas propias de producción (distintas de las de desarrollo).

| Rol | Correo | Contraseña |
|---|---|---|
| admin | `admin@videohub.com` | `VhAdmin-Prod-7Kq2!` |
| user | `maria@videohub.com` (también `carlos`, `ana`, `luis` y `sofia` @videohub.com) | `VhUser-Prod-4Tm9!` |
| user sin verificar | `sin_verificar@videohub.com` | `VhUser-Prod-4Tm9!` |

Los correos `@videohub.com` no tienen buzón real. Para probar los correos de verificación y de recuperación de contraseña, registra una cuenta con un correo propio.

### Integrantes

- Germán González Partida
- José Ignacio Dávila Sandoval
- Andrés Huerta Vásquez

### Arquitectura de producción

```mermaid
flowchart LR
    C["Navegador / cliente"] -- "HTTPS y wss://" --> R["Render · Web Service<br/>Node 22: API + vistas + Socket.IO"]
    R -- "Mongoose" --> A[("MongoDB Atlas M0<br/>base videohub_prod")]
    R -- "S3 API" --> S["Cloudflare R2<br/>bucket videohub-prod (privado)"]
    C -. "URL firmada (5 min)" .-> S
    R -- "SMTP puerto 2525" --> M["SendGrid<br/>correos"]
    R -- "HTTPS" --> G["Groq Whisper<br/>transcripción"]
    R -- "OAuth 2.0" --> O["Google<br/>inicio de sesión"]
    GH["GitHub Actions"] -- "Deploy Hook" --> R
```

| Pieza | Dónde corre |
|---|---|
| API, vistas y tiempo real | Render, Web Service con Node 22 (plan gratuito), desde la rama `main` |
| Base de datos | MongoDB Atlas, clúster M0, base `videohub_prod`, usuario `videohub_api_prod` con `readWrite` solo sobre esa base |
| Archivos (videos y miniaturas) | Cloudflare R2, bucket privado `videohub-prod`; se ven con URLs firmadas |
| Correo | SendGrid por SMTP (puerto 2525) |
| Servicio de terceros | Groq Whisper (transcripción del audio de los videos) |
| Login externo | Google OAuth 2.0, callback `https://videohub-yot0.onrender.com/api/auth/google/callback` |
| CI/CD | GitHub Actions: verifica cada push y PR, y despliega `main` con el Deploy Hook de Render |

Documento del proyecto (versión final): [`documentacion.pdf`](./documentacion.pdf) · Diapositivas: [`docs/presentacion.pdf`](./docs/presentacion.pdf)

## Descripción del proyecto

VideoHub ofrece a comunidades pequeñas (grupos académicos, aficionados, proyectos internos) un espacio propio, simple y sin publicidad para compartir video, sin depender de las grandes plataformas comerciales.

Los usuarios pueden:

- **Crear una cuenta y administrar su perfil**, y consultar los perfiles públicos y los videos de otros usuarios.
- **Publicar videos** con título, descripción, categoría y dirección del contenido, además de editarlos y eliminarlos. Cada video registra sus reproducciones.
- **Explorar el catálogo**: buscar por título, filtrar por categoría y ordenar por fecha o por reproducciones.
- **Interactuar**: comentar videos y responder comentarios (y editar o borrar los propios), dar o quitar "me gusta" a videos y comentarios, y recibir notificaciones de esa actividad.
- **Organizar el contenido en categorías**, administradas por usuarios autorizados.

El proyecto es un **monorepo**: en un mismo repositorio viven la **API REST** (`/api`, responde JSON), que contiene la lógica de negocio y la persistencia, y las **vistas** (HTML generado en el servidor con Handlebars), que consumen los mismos datos de la base de datos. La información se guarda en **MongoDB**, una base NoSQL que se ajusta bien a entidades semiestructuradas como videos con metadatos, comentarios y reacciones.

## Herramientas utilizadas

| Herramienta | Para qué se usa |
|---|---|
| **Node.js + TypeScript** | Plataforma y lenguaje del servidor, con tipado estático. |
| **Express 5** | Define las rutas, los middlewares y los controladores de la API y de las vistas. |
| **MongoDB** | Base de datos NoSQL principal. |
| **Mongoose** | ODM: esquemas, validaciones, índices únicos y relaciones entre colecciones. |
| **Zod** | Validación de `body`, `params` y `query` antes de llegar al controlador. |
| **Handlebars** (`express-handlebars`) | Motor de plantillas para las vistas HTML. |
| **bcrypt** | Hash de contraseñas (nunca se guardan en texto plano). |
| **dotenv** | Variables de entorno desde el archivo `.env`. |
| **cors** | Control de acceso entre orígenes. |
| **Docker / Docker Compose** | Levanta la base de datos MongoDB local. |
| **tsx** | Ejecución de TypeScript en desarrollo (`npm run dev`) y del seed. |
| **rimraf** | Limpia la carpeta `dist/` antes de compilar. |
| **Postman** | Colección de peticiones autenticadas y casos de seguridad. |
| **Nodemailer** | Servicio de envío de correos electrónicos y plantillas transaccionales (Entrega 3). |
| **pino** + **pino-http** | Logger único del proyecto: niveles, una línea por petición, id de petición y redacción de datos sensibles. |
| **pino-pretty** (desarrollo) | Formato legible de los logs en la terminal. |
| **multer** | Recibe los archivos que se suben por `multipart/form-data`, en memoria (Entrega 4). |
| **Cloudflare R2** + **@aws-sdk/client-s3** + **@aws-sdk/s3-request-presigner** | Almacenamiento de los archivos en la nube (compatible con S3) y URLs firmadas de corta duración (Entrega 4). |
| **swagger-jsdoc** + **swagger-ui-express** | Generan la especificación OpenAPI 3 desde comentarios `@openapi` en las rutas y la sirven en `/docs`. |
| **Socket.IO** (`socket.io` + `socket.io-client`) | Comunicación bidireccional en tiempo real autenticada por JWT/cookie con rooms y notificaciones. |
| **Groq API (Whisper)** | Servicio de terceros para transcripción automática del audio de videos subidos (`whisper-large-v3-turbo`). |

| **Jest + @swc/jest** | Pruebas unitarias de configuración, validadores, permisos, tipos de archivo y errores. |
| **GitHub Actions** + **Render** | Integración y despliegue continuos (CI/CD) y hosting de producción. |

`jsonwebtoken` se usa para la autenticación (Entrega 2).

## Requisitos

- Node.js **22** (la versión está en `.nvmrc` y en `engines` de `package.json`)
- Git
- Docker (con Docker Desktop abierto, si usas Windows o Mac)

## Cómo levantar el proyecto

### 1. Obtener el código de la entrega

```bash
git clone https://github.com/khanjurt/ProyTecDesServ.git
cd ProyTecDesServ
git checkout entrega-final
```

`entrega-final` es la etiqueta del commit de `main` que está desplegado en producción.

### 2. Instalar dependencias y crear el `.env`

```bash
npm ci
cp .env.example .env        # en Windows: copy .env.example .env
```

La base de datos ya apunta al MongoDB local del siguiente paso. Hay que llenar las **variables de Cloudflare R2** siguiendo [Almacenamiento en la nube](#almacenamiento-en-la-nube-cloudflare-r2) (sin ellas no se pueden subir archivos ni correr el seed) y las **tres variables de Google** siguiendo [Configurar el login con Google](#configurar-el-login-con-google-paso-a-paso). `JWT_SECRET` es obligatorio (el servidor no arranca sin él): el valor de ejemplo sirve para desarrollo, pero en un entorno real debe ser una cadena larga y aleatoria.

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `NODE_ENV` | `development` o `production` (en producción los logs salen en JSON) | `development` |
| `PORT` | Puerto del servidor | `3000` |
| `MONGODB_URI` | Conexión a MongoDB | `mongodb://127.0.0.1:27017/videohub` |
| `JWT_SECRET` | Secreto para firmar tokens | Define un valor largo y aleatorio |
| `JWT_EXPIRES_IN` | Vigencia del token | `2h` |
| `GOOGLE_CLIENT_ID` | Client ID de Google OAuth | Credencial de tu proyecto |
| `GOOGLE_CLIENT_SECRET` | Client secret de Google OAuth | Credencial de tu proyecto |
| `GOOGLE_CALLBACK_URL` | Callback registrado en Google | `http://localhost:3000/api/auth/google/callback` |
| `APP_URL` | URL base para armar los enlaces de los correos (también se acepta `FRONTEND_URL`) | `http://localhost:3000` |
| `CORS_ORIGINS` | Orígenes que pueden llamar al API desde el navegador, separados por comas. Vacío: solo `APP_URL` | `http://localhost:3000` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE` | Servidor SMTP para enviar correos. Vacías: bandeja de prueba de Ethereal | Vacías (puerto `587`, `SMTP_SECURE=false`) |
| `EMAIL_FROM` | Remitente de los correos | `VideoHub <no-reply@videohub.com>` |
| `VERIFY_TOKEN_TTL` | Vigencia del enlace de verificación (`s`, `m`, `h` o `d`) | `24h` |
| `RESET_TOKEN_TTL` | Vigencia del enlace de recuperación de contraseña | `1h` |
| `STORAGE_DRIVER` | `cloud` (Cloudflare R2, el que se evalúa) o `local` (carpeta `uploads/`, solo para desarrollar sin internet) | `cloud` |
| `S3_ENDPOINT` | Endpoint S3 de R2: `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` | Vacío (obligatorio con `cloud`) |
| `S3_REGION` | Región; R2 usa `auto` | `auto` |
| `S3_BUCKET` | Nombre del bucket privado | `videohub-archivos` |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Llaves del token de R2 con permiso **Object Read & Write** solo sobre el bucket | Vacías |
| `SIGNED_URL_MINUTES` | Minutos que dura una URL firmada para ver o descargar un archivo | `5` |
| `MAX_VIDEO_MB`, `MAX_THUMBNAIL_MB` | Tamaño máximo del archivo del video y de la miniatura | `50` y `2` |
| `GROQ_API_KEY` | Llave gratuita de Groq (https://console.groq.com) para transcripción con Whisper | Vacía |
| `GROQ_API_URL` | URL base del API de Groq (permite pruebas de fallo o timeout) | `https://api.groq.com/openai/v1` |
| `GROQ_MODEL` | Modelo Whisper de transcripción | `whisper-large-v3-turbo` |
| `GROQ_TIMEOUT_MS` | Tiempo límite (ms) por llamada a Groq (`AbortSignal.timeout`) | `15000` |
| `GROQ_MAX_FILE_MB` | Tamaño máximo (MB) aceptado antes de enviar a Groq | `25` |
| `LOG_LEVEL` | Nivel mínimo del log (`fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`) | `debug` en desarrollo, `info` en producción |

### 3. Levantar la base de datos (MongoDB en Docker)

Desde la raíz del proyecto, donde está `docker-compose.yml`:

```bash
docker compose up -d
```

Con `docker ps` debe aparecer el contenedor `videohub-mongo`. No hay migraciones: MongoDB crea las colecciones y los índices al arrancar el servidor.

### 4. Cargar los datos de prueba (seed)

```bash
npm run seed
```

Borra las colecciones (y los archivos de una carga anterior en el bucket) y las llena con 7 usuarios (6 verificados y uno sin verificar), 6 categorías, 20 videos, 26 comentarios, 6 respuestas, 42 reacciones, 9 "me gusta" en comentarios y las notificaciones que habrían generado esas acciones (las de hace más de 3 días ya aparecen leídas). Se puede ejecutar varias veces sin errores ni duplicados.

**Videos del seed:** todos tienen su archivo de video y su miniatura en [`src/seed/assets/`](./src/seed/assets/), hechos para que coincidan con su título y su categoría (tres por categoría). El seed los sube al almacenamiento configurado (`STORAGE_DRIVER`) con un nombre generado, igual que el API. Además están **"Video de ejemplo con archivo subido"** (público, con voz en español para probar la transcripción con Groq) y **"Mi video privado"** (solo lo ven María y los administradores).

Cuentas de prueba **en desarrollo** (las de producción están al inicio de este README):

| Rol | Correo | Contraseña | Estado de Correo |
|---|---|---|---|
| admin | `admin@videohub.com` | `Admin123!` | Verificado (`emailVerified: true`) |
| user | `maria@videohub.com` (también `carlos`, `ana`, `luis` y `sofia` @videohub.com) | `Usuario123!` | Verificado (`emailVerified: true`) |
| user (sin verificar) | `sin_verificar@videohub.com` | `Usuario123!` | No verificado (`emailVerified: false`, prueba 403) |

### 5. Compilar y arrancar el servidor

```bash
npm run build && npm start
```

- Vistas: <http://localhost:3000>
- API: <http://localhost:3000/api>
- Documentación interactiva del API (Swagger): <http://localhost:3000/docs>

Si no puede conectarse a MongoDB, el servidor muestra un mensaje claro y termina el proceso. `npm start` solo arranca la versión compilada (`node dist/server.js`), por eso antes va `npm run build`.

### 6. Pruebas y verificación

```bash
npm test              # pruebas con Jest (no necesitan base de datos ni internet)
npm run test:coverage # las mismas, con el reporte de cobertura
npm run verify        # lo mismo que corre el pipeline: tipos, pruebas y compilación
```

Las pruebas están en [`tests/`](./tests/) y cubren la validación de archivos por contenido (magic bytes), los validadores de Zod, quién puede ver un video privado, el filtro de los listados, la traducción de errores (multer, 413/400/422/500) y la validación de la configuración al iniciar.

## Producción y despliegue

### Qué cambia con `NODE_ENV=production`

| Aspecto | Desarrollo | Producción |
|---|---|---|
| Logs | Legibles con `pino-pretty`, nivel `debug` | JSON en una línea, nivel `info` (se ven en Render → **Logs**) |
| Errores | Formato `{ error: { message, code?, details? } }`, nunca con el stack | Igual: el stack solo queda en el log |
| Cookie de sesión | `httpOnly`, `sameSite=lax` | Además `secure` (solo por HTTPS) |
| Configuración | Basta `MONGODB_URI` y `JWT_SECRET` | También las de R2, SendGrid, Groq, Google, `APP_URL` y `CORS_ORIGINS`; `JWT_SECRET` de 32 caracteres o más; `STORAGE_DRIVER=local` no se permite |

**La configuración se valida al iniciar** ([`src/config/env.ts`](./src/config/env.ts)): si falta una variable obligatoria, el API no arranca y el log dice cuál falta, sin mostrar su valor. El servidor escucha en `process.env.PORT` (Render lo asigna).

### Health checks

| Ruta | Responde |
|---|---|
| `GET /health/live` | `200 { "status": "ok" }` si el proceso está vivo |
| `GET /health/ready` | `200` si además MongoDB responde; `503 { "database": "down" }` si no |

Render usa `/health/ready` como *Health Check Path*: si no responde `200`, no pone en línea la versión nueva.

### Configuración de Render

Un **Web Service** conectado al repositorio, rama `main`:

| Opción | Valor | Por qué |
|---|---|---|
| Runtime | Node (la versión sale de `engines` en `package.json` y de `.nvmrc`: 22) | |
| Build Command | `npm ci --include=dev && npm run build` | Con `NODE_ENV=production`, `npm ci` no instala las dependencias de desarrollo, y la compilación necesita `typescript` y `rimraf` |
| Start Command | `npm start` | Ejecuta `node dist/server.js`, la versión compilada |
| Health Check Path | `/health/ready` | |
| Auto-Deploy | **Off** | Solo el pipeline despliega, después de que pasa la verificación |
| Deploy Hook | Guardado en GitHub como el secret `RENDER_DEPLOY_HOOK_URL` | Nunca aparece en el repositorio ni en el YAML |
| Environment | Todas las variables de producción (tabla de abajo) | Solo viven aquí |

Render da HTTPS en `*.onrender.com` y redirige HTTP a HTTPS. Como el API está detrás de su proxy, producción usa `TRUST_PROXY=1`.

### Base de datos de producción (MongoDB Atlas)

- Proyecto **VideoHub**, clúster gratuito **M0**, base **`videohub_prod`** (distinta de la base local de desarrollo).
- Usuario exclusivo del API: **`videohub_api_prod`**, rol `readWrite` solo sobre `videohub_prod` (no es administrador del clúster), con contraseña generada.
- **Network Access**: `0.0.0.0/0`, porque el plan gratuito de Render no tiene IPs fijas. El acceso queda protegido por el usuario y su contraseña.

### Variables de entorno: desarrollo y producción

Todas están en [`.env.example`](./.env.example), sin valores reales. En producción viven **solo** en Render → **Environment**, y **todos los secretos son nuevos**, distintos de los de desarrollo.

| Variable | Desarrollo (`.env` local) | Producción (Render) |
|---|---|---|
| `NODE_ENV` | `development` | `production` |
| `PORT` | `3000` | La asigna Render |
| `MONGODB_URI` | MongoDB de Docker (`mongodb://127.0.0.1:27017/videohub`) | Atlas con el usuario `videohub_api_prod` y la base `videohub_prod` |
| `APP_URL` | `http://localhost:3000` | `https://videohub-yot0.onrender.com` |
| `CORS_ORIGINS` | `http://localhost:3000` | `https://videohub-yot0.onrender.com` (y los dominios de los clientes) |
| `TRUST_PROXY` | `0` | `1` |
| `JWT_SECRET` | El de desarrollo | Uno nuevo, de 32 caracteres o más |
| `JWT_EXPIRES_IN` | `2h` | `2h` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Cliente OAuth de desarrollo | Cliente OAuth de producción |
| `GOOGLE_CALLBACK_URL` | `http://localhost:3000/api/auth/google/callback` | `https://videohub-yot0.onrender.com/api/auth/google/callback` (registrada en Google Cloud Console) |
| `SMTP_*`, `EMAIL_FROM` | Vacías (Ethereal) o Mailtrap | SendGrid: `smtp.sendgrid.net`, puerto `2525`, usuario `apikey`, la API key y el remitente verificado |
| `STORAGE_DRIVER` | `cloud` (o `local` sin internet) | `cloud` |
| `S3_*` | Bucket de desarrollo | Bucket `videohub-prod` con su propio token de R2 (*Object Read & Write* solo sobre ese bucket) |
| `GROQ_API_KEY` (y `GROQ_*`) | Llave de desarrollo | Llave nueva de producción |
| `LOG_LEVEL` | `debug` | `info` |
| `SEED_ADMIN_PASSWORD`, `SEED_USER_PASSWORD` | Vacías (`Admin123!`, `Usuario123!`) | Contraseñas de producción, solo en la terminal que corre el seed |

> **Correo en Render:** el plan gratuito bloquea los puertos SMTP 25, 465 y 587. SendGrid acepta el puerto **2525**, por eso producción usa `SMTP_PORT=2525` sin cambios en el código.

### Seed contra la base de producción

Desde una terminal local, con las variables de producción solo en esa terminal (no en el `.env`):

```powershell
$env:NODE_ENV="production"; $env:MONGODB_URI="mongodb+srv://..."; $env:SEED_ADMIN_PASSWORD="..."; $env:SEED_USER_PASSWORD="..."
# más las variables S3_* del bucket de producción, porque el seed sube los archivos de ejemplo
npm run seed
```

En producción el seed exige `SEED_ADMIN_PASSWORD` y `SEED_USER_PASSWORD` y no imprime las contraseñas. Crea los usuarios de prueba de la tabla del inicio.

### Pipeline de CI/CD (GitHub Actions)

El workflow [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) corre en cada **push** y **pull request** hacia `main` y `develop`, con dos jobs:

| Job | Cuándo corre | Qué hace |
|---|---|---|
| **Verificar (tipos, pruebas y build)** | Siempre | `npm ci` (con caché de npm), `npm run typecheck`, `npm test` y `npm run build` |
| **Desplegar en Render** | Solo en un **push a `main`** y solo si *Verificar* pasó (`needs: verificar`) | Llama al Deploy Hook de Render, guardado en el secret `RENDER_DEPLOY_HOOK_URL` |

En un pull request el despliegue aparece como *skipped*: un PR nunca despliega. El YAML no tiene ningún secreto, y GitHub oculta el valor de los secrets en los logs.

**Protección de `main`** (Settings → Branches): los cambios entran solo por pull request, el check **Verificar (tipos, pruebas y build)** es obligatorio y nadie puede saltarse la regla. Si una prueba falla, GitHub no deja hacer el merge.

**Correr los pasos del pipeline en local:**

```bash
npm ci
npm run typecheck   # verificación de tipos
npm test            # pruebas con Jest
npm run build       # compilación a dist/
# o los tres últimos juntos:
npm run verify
```

## Configuración para el cliente

Para un frontend en otro dominio que consuma el API:

| Qué | Valor |
|---|---|
| URL base del API | `https://videohub-yot0.onrender.com/api` |
| Tiempo real | `wss://videohub-yot0.onrender.com` (Socket.IO, ruta por defecto `/socket.io/`) |
| Orígenes permitidos en CORS | Los de `CORS_ORIGINS` en Render. Hoy: `https://videohub-yot0.onrender.com` |
| Documentación | `https://videohub-yot0.onrender.com/docs` |

**Cómo se manda la sesión:**

1. `POST /api/auth/login` con `{ "email", "password" }` responde `{ token, user }`.
2. El cliente manda ese token en cada petición protegida: `Authorization: Bearer <token>`. Dura lo que diga `JWT_EXPIRES_IN` (2 horas); al vencer, el API responde `401 TOKEN_EXPIRED` y hay que volver a iniciar sesión.
3. En el tiempo real, el mismo token va en el handshake:
   ```js
   const socket = io("https://videohub-yot0.onrender.com", { auth: { token } });
   ```
   Sin token o con un token inválido la conexión se rechaza (`connect_error` con `code: "UNAUTHORIZED"`).

**Cookies:** la cookie `token` (`httpOnly`, `secure`, `sameSite=lax`) solo la usan las vistas del propio servicio, que están en el mismo dominio. Un cliente en otro dominio usa el encabezado `Authorization`, así que **`SameSite=None` no aplica**. CORS responde con el origen exacto (nunca `*`) y `credentials: true`.

**Archivos:** `GET /api/videos/:id/files/video` (o `thumbnail`) responde `302` a una URL firmada de R2 que dura 5 minutos. Los de un video público se pueden usar directo en `<video src>` o `<img src>`. Los de un video privado necesitan el token: el cliente pide la ruta con `Authorization` y usa la URL final de la respuesta.

**Agregar un dominio nuevo:**

1. En Render → **Environment**, edita `CORS_ORIGINS` y agrega el dominio separado por coma, con `https://` y sin `/` al final. Ejemplo: `https://videohub-yot0.onrender.com,https://mi-cliente.vercel.app`.
2. Guarda con **Save, rebuild, and deploy** (o **Manual Deploy**). El mismo valor lo usan el API y Socket.IO.
3. Si el cliente usa el login con Google, agrega su dominio en Google Cloud Console → **Orígenes de JavaScript autorizados**.

## Problemas conocidos

- **Cold start:** el plan gratuito de Render apaga el servicio sin tráfico y la primera petición tarda cerca de un minuto.
- **Login con Google en modo de prueba:** la app de Google Cloud está en *Testing*, así que solo pueden entrar con Google las cuentas agregadas como usuarios de prueba. El login con correo y contraseña funciona para todos.
- **SendGrid de prueba:** la cuenta es de prueba (60 días, 100 correos al día). Como el remitente es un correo verificado y no un dominio propio, los correos pueden llegar a **spam**.
- **Tamaño de los archivos:** multer guarda la subida en memoria antes de mandarla a R2, y la instancia gratuita tiene 512 MB de memoria. Por eso el límite es de 50 MB por video (`MAX_VIDEO_MB`).
- **DNS de algunos proveedores de internet:** si al correr el seed sale `querySrv ECONNREFUSED`, el proveedor bloquea las consultas SRV de `mongodb+srv://`. Se resuelve con otro DNS (por ejemplo Cloudflare WARP) o con la cadena de conexión sin SRV de Atlas.
- **Cuotas de los planes gratuitos:** SendGrid, Groq y MongoDB Atlas M0 tienen límites de peticiones por minuto o por día.
- **Tokens no revocables:** al cerrar sesión se borra la cookie, pero un JWT copiado sigue siendo válido hasta que expira.

## Autenticación y sesión

**Mecanismo elegido: JWT.** Lo usan la API y las vistas, con un único formato de sesión:

- `POST /api/auth/login` responde `200` con `{ token, user }` y además guarda el token en una cookie `token` (`httpOnly`, `sameSite=lax` y `secure` en producción).
- La API acepta el token en `Authorization: Bearer <token>` (clientes como Postman) o en la cookie (navegador). Si llegan ambos, se usa el encabezado.
- El payload solo lleva `sub` (id del usuario) y `role`. Nada de contraseñas ni datos personales: un JWT se puede leer sin la llave.
- El token expira según `JWT_EXPIRES_IN` (por defecto `2h`) y la cookie dura exactamente lo mismo. Para probar un token expirado basta con bajar ese valor (p. ej. `10s`) y reiniciar.
- En cada petición protegida se vuelve a leer el usuario de la base de datos: si el token es inválido, expiró o el usuario ya no existe, responde `401` con `code` `UNAUTHORIZED` (o `TOKEN_EXPIRED` si venció). Un cambio de rol aplica de inmediato.
- Toda la validación del token vive en un solo lugar, `src/services/auth-session.service.ts` (`extractSessionToken` y `authenticateSessionToken`). `requireAuth`, `optionalAuth` y cualquier canal nuevo que necesite saber quién es el usuario usan esas funciones, así las reglas no se copian. `extractSessionToken` también lee la cookie de un encabezado `Cookie` sin procesar, para clientes que no pasan por `cookie-parser`.
- `POST /api/auth/logout` y el botón **Cerrar sesión** de las vistas borran la cookie. Como el JWT no se guarda en el servidor, un token copiado manualmente sigue siendo válido hasta que expira (la revocación de tokens queda fuera del alcance de esta entrega).
- Las contraseñas se guardan con **bcrypt** y nunca salen en una respuesta (`select: false` y `toJSON` en el modelo). Tampoco sale el `googleId`.

| Endpoint | Qué hace | Respuestas |
|---|---|---|
| `POST /api/auth/register` | Crea un usuario con rol `user` y envía correo de verificación | `201`; `409` correo o usuario repetido; `400` cuerpo inválido |
| `POST /api/auth/login` | Inicia sesión (no bloquea si no está verificado) | `200` con el token; `401` "Correo o contraseña incorrectos" |
| `GET /api/auth/me` | Usuario de la sesión actual (incluye `emailVerified`) | `200`; `401` sin sesión |
| `POST /api/auth/logout` | Cierra la sesión (borra la cookie) | `200`; `401` sin sesión |
| `POST /api/auth/verify-email` | Verifica la cuenta con token criptográfico | `200` verificado; `400` token inválido, expirado o ya usado |
| `GET /api/auth/verify-email?token=` | Enlace directo para verificar cuenta desde navegador | `200` JSON o redirige a login en navegador; `400` inválido |
| `POST /api/auth/resend-verification` | Reenvía token nuevo de verificación (invalida anteriores) | `200` reenviado (o `200` informativo si ya estaba verificado); `401` sin sesión |
| `POST /api/auth/forgot-password` | Solicita recuperación (anti-enumeración de cuentas) | `200` genérico siempre; si existe envía correo con token de 1h |
| `POST /api/auth/reset-password` | Actualiza la contraseña usando token de un solo uso | `200` actualizada; `400` token inválido/expirado o contraseña inválida |
| `GET /api/auth/google?next=` | Inicia el login con Google; `next` (opcional) es la página a la que regresar | Redirige a Google; `503` si faltan las credenciales en el `.env` |
| `GET /api/auth/google/callback` | Termina el login con Google | Crea la sesión y redirige a la página de `next` o a `/profile` |

## Servicio de correos y tokens de un solo uso (Entrega 3)

El sistema centraliza todos los envíos en `src/services/mail.service.ts` usando **Nodemailer**. Las peticiones HTTP nunca fallan si el servidor de correo no responde (tolerancia a fallos con captura de errores y registro de advertencia).

### Tokens criptográficos seguros

La verificación de correo y el restablecimiento de contraseñas utilizan tokens generados con:
```ts
crypto.randomBytes(32).toString('hex')
```
- **Almacenamiento:** En la base de datos se almacena únicamente el **hash SHA-256** del token, su propósito (`verify-email` o `reset-password`), el id del usuario y su fecha de expiración. El token en texto plano solo viaja en el enlace enviado por correo.
- **Vigencia:** 24 horas para verificación de cuenta (`VERIFY_TOKEN_TTL=24h`) y 1 hora para restablecimiento de contraseña (`RESET_TOKEN_TTL=1h`), ambas configurables en el `.env` con un número y una unidad: `s`, `m`, `h` o `d` (por ejemplo `30m` o `2d`). Un valor vacío o con otro formato usa el valor por defecto; un número sin unidad se toma como milisegundos. El texto de los correos menciona la vigencia por defecto ("24 horas" y "1 hora"): si cambian estas variables, hay que actualizar ese texto en `mail.service.ts`.
- **Un solo uso:** Al utilizarse un token se marca con `usedAt` en una sola operación atómica (`findOneAndUpdate` que exige `usedAt: null` y que no haya expirado). Si llegan dos peticiones al mismo tiempo con el mismo token, solo una lo consume; la otra recibe `400`. Al solicitar un nuevo enlace de verificación o reseteo, se invalidan los tokens previos pendientes del usuario.
- **Limpieza:** Un índice TTL sobre `expiresAt` hace que MongoDB borre solo los tokens expirados.

### Tabla de correos que envía la API

| Correo | Asunto | Disparador | Destinatario |
|---|---|---|---|
| **Verificación de cuenta** | `[VideoHub] Verifica tu cuenta de correo electrónico` | Registro (`POST /api/auth/register`) o reenvío (`POST /api/auth/resend-verification`) | El usuario recién registrado |
| **Recuperación de contraseña** | `[VideoHub] Restablece tu contraseña` | Solicitud de olvido (`POST /api/auth/forgot-password` o el formulario de `/forgot-password`) | El usuario propietario de la cuenta |
| **Notificación de dominio (VideoHub)** | `[VideoHub] Nuevo comentario en tu video: "<título>"` | Publicación de un nuevo comentario (`POST /api/comments`) | El autor/dueño del video comentado (no se envía si el autor comenta su propio video) |

Los enlaces se arman con `APP_URL`: el de verificación apunta a `APP_URL/api/auth/verify-email?token=...` (al abrirlo en el navegador verifica la cuenta y redirige a `/login` con un aviso) y el de recuperación a la vista `APP_URL/reset-password?token=...` (ver [Recuperar la contraseña desde el navegador](#recuperar-la-contraseña-desde-el-navegador)).

Cada correo tiene versión HTML y de texto. En el HTML, todo dato escrito por usuarios (username, título del video, comentario) se escapa con `escapeHtml()`, así que nadie puede meter enlaces o etiquetas en los correos que envía VideoHub.

### Cómo configurar y ver los correos enviados

Se ofrecen dos opciones sencillas sin costo:

1. **Ethereal Email (Automático en Desarrollo):**
   Si dejas vacías las variables `SMTP_HOST` y `SMTP_USER` en tu `.env` (así vienen en `.env.example`), VideoHub crea automáticamente una bandeja temporal en [Ethereal](https://ethereal.email) al arrancar. Cada vez que se envía un correo, el log muestra la URL directa para abrirlo en tu navegador (línea *Vista previa del correo en Ethereal*, nivel `debug`, que es el nivel de `.env.example`). Si subes `LOG_LEVEL` a `info`, esa línea ya no aparece.
2. **Mailtrap / SMTP Personal:**
   Para usar una bandeja persistente de prueba, regístrate gratis en [Mailtrap](https://mailtrap.io/), crea un *Inboxes* de prueba y define en tu `.env`:
   ```env
   SMTP_HOST=sandbox.smtp.mailtrap.io
   SMTP_PORT=2525
   SMTP_USER=tu_usuario_mailtrap
   SMTP_PASS=tu_password_mailtrap
   SMTP_SECURE=false
   EMAIL_FROM=VideoHub <no-reply@videohub.com>
   APP_URL=http://localhost:3000
   ```

### Qué puede hacer un usuario sin verificar y qué requiere verificación

- **Acciones permitidas sin verificar:** Un usuario registrado que aún no ha verificado su correo puede iniciar sesión (`POST /api/auth/login`), consultar su información (`GET /api/auth/me`), navegar por el catálogo público de videos, ver reproducciones y consultar comentarios.
- **Acción restringida (Exige verificación):** Publicar contenido audiovisual (`POST /api/videos`) está protegido mediante el middleware `requireVerifiedEmail`. Si un usuario sin verificar intenta subir un video, el API responde `403 Forbidden` con el siguiente código distinguible:
  ```json
  {
    "error": {
      "message": "Verifica tu correo para realizar esta acción",
      "code": "EMAIL_NOT_VERIFIED"
    }
  }
  ```
  Los usuarios federados mediante Google OAuth quedan automáticamente verificados si Google certifica la dirección (`verified: true`).
- **Cambio de correo:** Si un usuario cambia su correo con `PUT` o `PATCH /api/users/:id`, `emailVerified` vuelve a `false` y los enlaces de verificación pendientes dejan de servir, porque se enviaron al correo anterior. Para verificar el nuevo correo pide otro enlace con `POST /api/auth/resend-verification`. Si envía el mismo correo que ya tenía, no cambia nada.

### Recuperar la contraseña desde el navegador

El flujo completo también funciona desde las vistas, con la misma lógica que el API (`requestPasswordReset` y `applyPasswordReset` en `auth.controller.ts`):

1. En `/login`, el enlace **¿Olvidaste tu contraseña?** lleva a `/forgot-password`. El formulario responde siempre el mismo mensaje, exista o no el correo.
2. El correo trae el enlace `APP_URL/reset-password?token=...`. Esa vista pide la contraseña nueva dos veces y la valida con las mismas reglas que el registro (8 a 72 caracteres); los errores se muestran junto a cada campo.
3. Al guardar, el token queda usado y la vista redirige a `/login` con el aviso *Contraseña actualizada*. Si el enlace es inválido, expiró o ya se usó, la vista lo indica y ofrece pedir uno nuevo.

La página de restablecimiento responde con `Referrer-Policy: no-referrer`, para que el token de la URL no se envíe a otros sitios, y el log de peticiones oculta el token (`/reset-password?token=[REDACTADO]`).

### Usuarios que entran solo con Google (sin contraseña)

**Decisión: pueden usar la recuperación de contraseña para crear una.** `POST /api/auth/forgot-password` trata igual a todas las cuentas: si el correo está registrado, envía el enlace, tenga o no contraseña. Al usarlo con `POST /api/auth/reset-password`, la cuenta queda con contraseña y desde ese momento puede entrar de las dos formas: con Google o con correo y contraseña. La vinculación con Google (`googleId`) no cambia.

Es seguro porque el enlace solo llega a la bandeja del correo de la cuenta, que es el mismo que Google certificó. La respuesta sigue siendo el `200` genérico en todos los casos, así que tampoco revela si una cuenta tiene contraseña o no.

## Configurar el login con Google (paso a paso)

1. Entra a [Google Cloud Console](https://console.cloud.google.com/) y crea un proyecto nuevo (o elige uno existente).
2. Configura la **pantalla de consentimiento de OAuth** (en la consola nueva aparece como *Google Auth Platform*): tipo de usuario **Externo**, nombre de la app (`VideoHub`) y correo de soporte. Los permisos necesarios son `email` y `profile`.
3. Mientras la app esté en modo **Prueba (Testing)**, agrega en **Usuarios de prueba** las cuentas de Google con las que vas a iniciar sesión. Solo esas cuentas podrán entrar.
4. Ve a **Credenciales → Crear credenciales → ID de cliente de OAuth** (en la consola nueva: **Clientes → Crear cliente**) y elige **Aplicación web**.
5. En **Orígenes autorizados de JavaScript** agrega `http://localhost:3000`.
6. En **URI de redireccionamiento autorizados** agrega exactamente el valor de `GOOGLE_CALLBACK_URL` del `.env`: `http://localhost:3000/api/auth/google/callback`. Si no coincide letra por letra, Google responde `redirect_uri_mismatch`.
7. Copia el **ID de cliente** y el **secreto del cliente** a `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` en tu `.env` (nunca en `.env.example` ni en el repositorio).
8. Reinicia el servidor, abre <http://localhost:3000/login> y pulsa **Continuar con Google**.

Al volver de Google: si ya existe un usuario con ese `googleId`, inicia su sesión; si existe uno con el mismo correo **y Google lo marca como verificado**, se vincula la cuenta; si no existe, se crea con el rol `user` y sin contraseña. Un correo sin verificar que ya pertenece a otra cuenta no se vincula: vuelve al login con un mensaje de error. En todos los casos recibe el mismo JWT y los mismos permisos que un login con contraseña.

Si faltan las tres variables de Google, el servidor arranca igual (con un aviso en consola) y `/api/auth/google` responde `503`.

## Almacenamiento en la nube (Cloudflare R2)

Los archivos (el video y su miniatura) se guardan en **Cloudflare R2**. Lo elegimos porque:

- Su plan gratuito incluye 10 GB de almacenamiento al mes y no cobra la descarga de archivos (egress), lo que importa en un proyecto de videos.
- Es **compatible con la API de S3**: se usa el mismo SDK que en clase (`@aws-sdk/client-s3`), solo cambia el endpoint.
- El bucket es privado y los archivos se entregan con **URLs firmadas** que vencen en unos minutos.

Todo el acceso vive en [`src/services/storage.service.ts`](./src/services/storage.service.ts), con tres funciones: `guardarArchivo`, `obtenerUrl` y `eliminarArchivo`. Ningún controlador crea el cliente del SDK ni arma URLs del proveedor. La variable `STORAGE_DRIVER` elige la implementación:

| `STORAGE_DRIVER` | Dónde quedan los archivos | Para qué |
|---|---|---|
| `cloud` (por defecto) | Bucket privado de R2 | Lo que se entrega y se evalúa |
| `local` | Carpeta `uploads/` del proyecto (está en `.gitignore`) | Solo para desarrollar sin internet |

Si R2 no responde (credenciales inválidas, sin red, bucket inexistente), el API responde **`503`** con `code: STORAGE_UNAVAILABLE`, sin detalles del proveedor, y el error queda en el log (`module: "storage"`).

### Configurar R2 paso a paso

1. Crea una cuenta en <https://dash.cloudflare.com> y entra a **R2 Object Storage**. La primera vez Cloudflare pide activar R2 y puede pedir un método de pago, aunque el uso quede dentro del plan gratuito.
2. **Create bucket** → nombre `videohub-archivos` (o el que pongas en `S3_BUCKET`) → crear. Déjalo **privado**: no actives el acceso público (`r2.dev`) ni un dominio personalizado.
3. En la página de R2, **Manage API tokens** → **Create Account API token**:
   - Permisos: **Object Read & Write** (leer, escribir y borrar objetos; no puede crear ni borrar buckets).
   - **Apply to specific buckets only** → elige solo `videohub-archivos`.
   - **Create API Token**.
4. Copia los valores que aparecen (solo se muestran una vez) al `.env`:
   - **Access Key ID** → `S3_ACCESS_KEY_ID`
   - **Secret Access Key** → `S3_SECRET_ACCESS_KEY`
   - El endpoint **S3 API** (`https://<ACCOUNT_ID>.r2.cloudflarestorage.com`) → `S3_ENDPOINT`. Va sin el nombre del bucket al final.
5. Corre `npm run seed`: debe terminar sin errores. En el dashboard, **Objects** del bucket muestra las carpetas `videos/` y `thumbnails/` con nombres `<uuid>.mp4` y `<uuid>.png`.

Para comprobar que el bucket es privado, abre en el navegador `https://<ACCOUNT_ID>.r2.cloudflarestorage.com/videohub-archivos/<clave>` sin firma: R2 responde un error de autorización. Solo las URLs que genera el API (con `X-Amz-Signature`) abren el archivo, y vencen en `SIGNED_URL_MINUTES` minutos.

## Archivos de los videos

Cada video puede tener **un archivo de video** y **una miniatura**. Se suben aparte de los datos del video (que se crean con `POST /api/videos`, ahora sin `videoUrl` obligatorio). Los videos del seed que usan una URL externa (`videoUrl`, `thumbnailUrl`) siguen funcionando; si un video tiene archivo subido, el archivo tiene prioridad.

| Método | Ruta | Quién | Respuesta |
|---|---|---|---|
| `POST` | `/api/videos/:id/files/:tipo` | El autor del video o un admin | `201` con los metadatos y la `url` |
| `GET` | `/api/videos/:id/files/:tipo` | Cualquiera si el video es público; si es privado, su autor o un admin | `302` a una URL firmada |
| `DELETE` | `/api/videos/:id/files/:tipo` | El autor del video o un admin | `200`; después, `404` |

`:tipo` es `video` o `thumbnail`. El archivo va por `multipart/form-data` en el campo **`file`**.

### Límites

Definidos en un solo lugar, [`src/config/files.ts`](./src/config/files.ts); los tamaños se cambian desde el `.env`:

| Tipo | Formatos permitidos | Tamaño máximo |
|---|---|---|
| `video` | mp4, webm | 50 MB (`MAX_VIDEO_MB`) |
| `thumbnail` | jpg, png, webp | 2 MB (`MAX_THUMBNAIL_MB`) |

- **multer recibe el archivo en memoria** (`memoryStorage`), así se valida antes de mandarlo a R2 y nunca se escribe en el disco del servidor.
- **El tipo se valida por el contenido** (magic bytes, [`src/utils/file-type.ts`](./src/utils/file-type.ts)), no por la extensión ni por el `Content-Type` que manda el cliente. Un `.exe` renombrado a `.png` se rechaza.
- **El nombre lo genera el servidor**: `videos/<uuid>.mp4` o `thumbnails/<uuid>.png`, con la extensión del tipo detectado. El nombre original se guarda solo como dato (`originalName`), así nadie puede sobrescribir otro archivo ni elegir dónde se guarda.
- **Un archivo por tipo**: subir otro reemplaza al anterior y lo borra de R2.

| Caso | Código | `code` |
|---|---|---|
| El archivo excede el tamaño máximo | `413` | `FILE_TOO_LARGE` |
| El tipo no está permitido o el contenido no coincide con la extensión | `422` | `INVALID_FILE_TYPE` |
| Falta el archivo, viene en otro campo o son varios | `400` | `FILE_REQUIRED` |
| R2 no responde | `503` | `STORAGE_UNAVAILABLE` |

Los errores de multer (`LIMIT_FILE_SIZE`, `LIMIT_UNEXPECTED_FILE`, etc.) se traducen en el middleware de errores, con el formato de siempre.

### Qué se guarda en la base de datos

En el video (`videoFile` y `thumbnailFile`) solo van los metadatos; el archivo vive en R2:

```json
{
  "key": "thumbnails/2f1c9a52-6a1e-4c1b-9a43-0d8a5b1f7e21.png",
  "originalName": "portada.png",
  "mimeType": "image/png",
  "size": 48213,
  "owner": "665f1b2c9d3e4a5b6c7d8e90",
  "uploadedAt": "2026-11-28T20:15:00.000Z",
  "url": "/api/videos/665f1b2c9d3e4a5b6c7d8e9f/files/thumbnail"
}
```

`url` no se guarda: el API la agrega al responder. El `GET` del video (y los listados) incluyen sus archivos con esa `url`, su tipo y su tamaño.

### Públicos y privados

El video tiene `visibility`: `public` (por defecto) o `private`. Sus archivos siguen la misma regla:

| Visibilidad | Video y sus archivos | Sin sesión | Otro usuario | Autor o admin |
|---|---|---|---|---|
| `public` | Se ven en listados, detalle y archivos | ✅ | ✅ | ✅ |
| `private` | Solo los ven su autor y los admins | `401` | `404` (no revela que existe) | ✅ |

En los dos casos el archivo se entrega con un **`302` a una URL firmada de pocos minutos**: el bucket nunca es público, ni siquiera para los archivos de videos públicos. Un video privado tampoco aparece en los listados de otros usuarios, y sus comentarios salen vacíos para quien no lo puede ver.

Los archivos funcionan desde un frontend en otro origen igual que el resto del API (CORS con `CORS_ORIGINS`). La subida, el reemplazo y la eliminación quedan en el log con nivel `info` (`module: "files"`), con el id de la petición, la clave y el tamaño; nunca con el contenido ni las llaves.

## Roles y permisos

Hay dos roles en el campo `role` del usuario: `user` (por defecto, el de menor privilegio) y `admin`. El primer admin lo crea el seed; no existe ningún endpoint público para crearlo.

- El rol **nunca** se toma del body del usuario: si se envía `role` en el registro o al editar el perfil, responde `400`.
- Solo un admin cambia el rol de otro usuario, con `PATCH /api/users/:id/role`. No puede cambiar el suyo (`400`), para no quedarse el sistema sin administradores.
- El dueño de un recurso siempre se toma del token: si el cliente manda `authorId` (videos y comentarios), `user` (reacciones) o `createdBy` (categorías), se ignora.
- Ocultar un botón en una vista no es seguridad: todas las reglas se aplican en el API con middlewares (`requireAuth`, `allowRoles` y los de propiedad en `src/middleware/ownership.middleware.ts`).

### Matriz de permisos (igual a la del documento)

Leyenda: **Sí** = permitido; **Propio** = solo sobre lo que creó; **No** = denegado.

| Acción | Invitado | Usuario | Admin |
|---|---|---|---|
| Registrarse e iniciar sesión (incluye Google) | Sí | No aplica | No aplica |
| Ver catálogo, buscar y filtrar videos | Sí | Sí | Sí |
| Ver detalle y reproducir un video | Sí | Sí | Sí |
| Ver comentarios de un video | Sí | Sí | Sí |
| Ver perfiles públicos y videos de un usuario | Sí | Sí | Sí |
| Ver categorías | Sí | Sí | Sí |
| Publicar un video | No | Sí | Sí |
| Editar un video | No | Propio | Sí |
| Eliminar un video | No | Propio | Sí |
| Comentar un video y responder comentarios | No | Sí | Sí |
| Editar un comentario | No | Propio | Propio |
| Eliminar un comentario | No | Propio | Sí |
| Dar y quitar "me gusta" (a videos y a comentarios) | No | Propio | Propio |
| Ver y marcar como leídas sus notificaciones | No | Propio | Propio |
| Consultar reacciones (listado y detalle) | No | Propio | Sí |
| Editar su perfil y cambiar su contraseña | No | Propio | Propio |
| Eliminar una cuenta | No | Propia | Sí |
| Listar todos los usuarios | No | No | Sí |
| Cambiar el rol de un usuario | No | No | Sí |
| Crear, editar y eliminar categorías | No | No | Sí |

### Permisos por endpoint

**Público** = sin sesión; **Sesión** = cualquier usuario con sesión; **Dueño** = quien creó el recurso. Sin sesión, toda ruta que no sea pública responde `401`.

| Endpoint | Quién puede | Si no cumple |
|---|---|---|
| `GET /api/videos`, `GET /api/videos/:id` | Público; un video **privado** solo su autor o un admin | Privado: `401` sin sesión, `404` con otro usuario |
| `POST /api/videos/:id/views` | Público (registra una reproducción); privado como el `GET` | `404` si el video no existe |
| `GET /api/videos/:id/files/:tipo` | Igual que el video (público o privado) | `401` / `404`, y `404` si no tiene ese archivo |
| `POST`, `DELETE /api/videos/:id/files/:tipo` | Autor del video o admin | `403` |
| `POST /api/videos` | Sesión con correo verificado | `401`; `403` con `code: EMAIL_NOT_VERIFIED` |
| `PUT` / `PATCH` / `DELETE /api/videos/:id` | Dueño o admin | `403` |
| `GET /api/comments`, `GET /api/comments/:id` | Público | — |
| `POST /api/comments` | Sesión | `401` |
| `PUT` / `PATCH /api/comments/:id` | Dueño (también para el admin) | `403` |
| `DELETE /api/comments/:id` | Dueño o admin | `403` |
| `POST /api/comments/:id/like` | Sesión | `401`; `409` si ya le dio "me gusta" |
| `DELETE /api/comments/:id/like` | Sesión (quita su propio "me gusta") | `401`; `404` si no le había dado "me gusta" |
| `GET /api/reactions` | Sesión: un usuario ve solo las suyas; el admin ve todas | `403` si un usuario filtra por otro `user` |
| `GET /api/reactions/:id` | Dueño o admin | `404` |
| `POST /api/reactions` | Sesión | `401`; `409` si ya dio like |
| `DELETE /api/reactions/:id` | Dueño (también para el admin) | `404` |
| `PUT` / `PATCH /api/reactions/:id` | Nadie: las reacciones no se editan | `405` |
| `GET /api/categories`, `GET /api/categories/:id` | Público | — |
| `POST /api/categories`, `PUT` / `PATCH` / `DELETE /api/categories/:id` | Admin | `403` |
| `GET /api/users/:id`, `GET /api/users/:id/videos` | Público (el perfil público no incluye el correo) | — |
| `GET /api/users`, `POST /api/users` | Admin | `403` |
| `PUT` / `PATCH /api/users/:id` | Dueño (también para el admin; sin `role`) | `403` |
| `PATCH /api/users/:id/role` | Admin, sobre otro usuario | `403`; `400` si es el suyo |
| `DELETE /api/users/:id` | Dueño o admin | `403` |
| `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/auth/resend-verification` | Sesión | `401` |
| `POST /api/auth/register`, `/login`, `/verify-email`, `/forgot-password`, `/reset-password`, `GET /api/auth/verify-email`, `/google` | Público | — |
| `POST /api/auth/change-password` | Sesión (con la contraseña actual, si la cuenta tiene una) | `401`; `400` si la actual no coincide |
| `GET /api/notifications`, `PATCH /api/notifications/read-all` | Sesión (solo las propias) | `401` |
| `PATCH /api/notifications/:id/read` | Destinatario | `404` |

### Recurso ajeno: 403 o 404

- **Videos, comentarios y usuarios responden `403`**: son contenido público (cualquiera puede verlos), así que ocultar que existen no aporta nada. En `/users/:id` la comparación se hace contra el id de la URL, sin consultar la base de datos.
- **Las reacciones responden `404`**: son datos personales (qué le gustó a cada quien), así que una reacción ajena no revela que existe, ni siquiera al admin al intentar quitarla.
- **Las notificaciones responden `404`** por la misma razón: la consulta busca por id **y** destinatario, así que una notificación ajena es indistinguible de una que no existe.

## Respuestas y "me gusta" en comentarios

- **Responder:** `POST /api/comments` acepta `parent` con el id de otro comentario. Las respuestas tienen **un solo nivel**: el `parent` debe existir, ser del mismo video y ser un comentario principal; si no, responde `400` con el error en el campo `parent`.
- **Listar:** `GET /api/comments?video=<id>&sort=recent|oldest|likes`. Cada comentario trae `parent` (`null` si es principal), `likesCount` y `likedByMe` (`true` si al usuario con sesión le gustó; sin sesión siempre `false`).
  - Con `threads=true`, devuelve solo los comentarios principales, en el orden pedido, cada uno con sus respuestas en `replies` (de la más antigua a la más reciente). Es lo que usa la página del video.
  - Sin `threads`, la lista sigue siendo plana (comentarios y respuestas juntos), como antes, para no romper a quien ya usaba el endpoint.
- **"Me gusta":** `POST /api/comments/:id/like` responde `201` con `{ liked: true, likesCount }` y `409` si ya le había dado; `DELETE` responde `200` con `{ liked: false, likesCount }` y `404` si no le había dado. Cada "me gusta" se guarda en la colección `commentlikes` (índice único usuario + comentario) y `likesCount` se actualiza con `$inc` atómico sin modificar `updatedAt` (no cuenta como edición).

## Notificaciones

Se crean como efecto de otras acciones; si guardar una notificación falla, la acción principal no se cancela y el error queda en el log (módulo `notifications`). **Nunca se notifica a un usuario de sus propias acciones.**

| Tipo | Cuándo se crea | Quién la recibe |
|---|---|---|
| `welcome` | Al crear la cuenta (registro o primer login con Google) | El usuario nuevo |
| `video_comment` | Comentario o respuesta en un video | El autor del video |
| `comment_reply` | Respuesta a un comentario | El autor del comentario respondido (si también es el autor del video, recibe solo esta) |
| `video_like` | "Me gusta" a un video | El autor del video |
| `comment_like` | "Me gusta" a un comentario | El autor del comentario |

- Cada una guarda una copia del actor (`userId` y `username`, que se actualiza si cambia el nombre), el video, el comentario y un extracto de hasta 120 caracteres.
- Quitar un "me gusta" borra su notificación; borrar un comentario, un video o un usuario borra las notificaciones relacionadas.
- `GET /api/notifications?page=&limit=&unread=true` devuelve `{ data, pagination, unreadCount }`, de la más reciente a la más antigua y con el título actual del video (`videoTitle`). `limit` va de 1 a 50 (por defecto 20).
- `PATCH /api/notifications/:id/read` marca una como leída y `PATCH /api/notifications/read-all` todas las propias (`{ updated, unreadCount: 0 }`).
- El correo al autor del video por cada comentario nuevo (Entrega 3) se mantiene igual; la notificación es adicional.

## Vistas

| Ruta | Acceso |
|---|---|
| `/`, `/videos`, `/videos/:id` | Públicas. `/videos` acepta `search`, `category`, `sort` (`recent`, `oldest`, `views`, `views_asc`) y `page` (ver abajo). |
| `/login`, `/register` | Públicas. Incluyen el botón **Continuar con Google**. Aceptan `?next=` para regresar a la página de origen (ver abajo). El login muestra avisos al crear la cuenta, al volver de verificar el correo o de restablecer la contraseña. |
| `/forgot-password`, `/reset-password?token=...` | Públicas. Pedir el enlace de recuperación y elegir la contraseña nueva (ver [Recuperar la contraseña desde el navegador](#recuperar-la-contraseña-desde-el-navegador)). |
| `/users/:id` | Pública. Perfil público: nombre, descripción, foto, fecha de registro, totales (videos, vistas y me gusta recibidos) y sus videos. Nunca muestra el correo. Si es el perfil propio, redirige a `/profile`; si el usuario no existe, `404`. |
| `/profile` | Con sesión: perfil (editar, contraseña, eliminar cuenta), mis videos, notificaciones y el formulario de subir video (deshabilitado: próximamente). Sin sesión redirige a `/login?next=/profile`. |
| `/admin` | Solo admin: métricas, usuarios (paginados, con filtro por rol), cambiar rol, eliminar usuarios y gestionar categorías. Acepta `page` y `role`. Sin sesión redirige a `/login?next=/admin`; un usuario normal recibe `403`. |

### Login y registro desde el navegador

- **Errores en el mismo formulario.** Login y registro validan con los mismos esquemas de Zod que el API (`loginBody` y `registerBody`), pero dentro del controlador de la vista: si algo falla, el formulario se vuelve a mostrar con el mensaje junto a cada campo y con lo que se había escrito (nunca la contraseña). Un usuario o correo ya registrado se marca en su campo (`409`), en lugar de mostrar la página genérica de error.
- **Login sin pistas.** Si el correo no existe o la contraseña está mal, el mensaje es el mismo ("Correo o contraseña incorrectos"), para no revelar qué correos tienen cuenta.
- **El registro pide confirmar la contraseña** y usa la misma función que `POST /api/auth/register` (`createAccount`): crea la cuenta con rol `user` y sin verificar, y envía el correo de verificación.

### Regresar a la página de origen (`?next=`)

Al iniciar sesión se vuelve a la página desde la que se pidió. Por ejemplo, desde un video, **Iniciar sesión** lleva a `/login?next=/videos/<id>` y, al entrar, regresa a ese video. Funciona con los enlaces del navbar y del detalle del video, con las páginas protegidas (`/profile`, `/admin`), con el registro (conserva `next` hasta el login), con el login con Google (el destino se guarda en una cookie `login_next` de 10 minutos, solo para `/api/auth/google`) y con el JavaScript de las vistas cuando el API responde `401`.

Antes de redirigir, `safeRedirectPath()` (`src/utils/redirect.ts`) comprueba que el destino sea una ruta de VideoHub: debe empezar con una sola `/`, sin barras invertidas ni caracteres de control, y no puede ser una ruta del API ni una página de acceso (login, registro, recuperar contraseña). Así un enlace como `/login?next=https://sitio-falso.com` no manda a nadie fuera del sitio después de escribir su contraseña (*open redirect*). Si el destino no es válido, se va a `/profile`.

### Contador de reproducciones

La página del video registra una reproducción la primera vez que se da play en cada visita (`POST /api/videos/:id/views`) y actualiza el número en pantalla con el total que regresa el API. Se suma con `$inc` en una sola operación, así que dos reproducciones al mismo tiempo no se pisan, y no cambia `updatedAt`. Es un contador sencillo: no distingue si la misma persona recarga la página. **`GET /api/videos/:id` ya no suma vistas** (en la Entrega 3 sí lo hacía): un `GET` solo consulta, así que se puede repetir (recargar, Postman, Swagger) sin cambiar datos. Las vistas solo se cuentan al reproducir.

### Detalle del video

Todo lo que se hace en `/videos/:id` llama al API desde `public/js/paginas/detalle-video.js`:

| Acción | Quién la ve | Endpoint |
|---|---|---|
| "Me gusta" al video | Con sesión (sin sesión el botón lleva al login) | `POST /api/reactions`, `DELETE /api/reactions/:id` |
| Compartir | Todos | Copia el enlace del video al portapapeles |
| Editar video | Autor o admin | `PATCH /api/videos/:id` |
| Eliminar video (pide confirmación) | Autor o admin | `DELETE /api/videos/:id`; después regresa al listado |
| Ver y ordenar comentarios (recientes, antiguos, más gustados) | Todos | `GET /api/comments?video=&sort=&threads=true` |
| Comentar y responder (un solo nivel de respuestas) | Con sesión | `POST /api/comments` (con `parent` al responder) |
| "Me gusta" a un comentario | Con sesión | `POST` / `DELETE /api/comments/:id/like` |
| Editar comentario | Su autor | `PATCH /api/comments/:id` |
| Eliminar comentario (pide confirmación) | Su autor o el admin | `DELETE /api/comments/:id` |

- **Después de cada cambio se vuelve a pedir la lista de comentarios al API**, así lo que se ve siempre es lo que está guardado.
- **El "me gusta" del video:** la página trae el id de mi reacción en `data-reaction-id` (vacío si no le he dado). Con eso el botón sabe si debe crear la reacción o borrarla.
- **Los botones que se ven no son el permiso:** la vista oculta lo que el usuario no puede hacer, pero quien decide es el API. Un intento ajeno sigue respondiendo `403`.
- Un comentario se marca **(editado)** cuando `updatedAt` es distinto de `createdAt`. Los "me gusta" no cuentan, porque se guardan sin cambiar `updatedAt`.
- **Limitación:** la miniatura no se puede quitar desde el formulario. Dejarla vacía significa "no cambiarla", porque el API no acepta un valor vacío.

### Subir un video (pestaña "Subir" de Mi perfil)

El formulario pide título, descripción, categoría, visibilidad, el archivo del video (obligatorio) y la miniatura (opcional). Al publicar:

1. Crea el video con `POST /api/videos` (JSON).
2. Sube el archivo y la miniatura con `POST /api/videos/:id/files/video` y `.../thumbnail` (`multipart/form-data`).
3. Lleva al detalle del video.

Si un archivo se rechaza (muy grande o de otro tipo), borra el video recién creado y muestra el error del API. En el detalle, el autor puede cambiar la visibilidad y reemplazar el archivo o la miniatura desde **Editar**.

### Mi perfil

Todo lo de `/profile` llama al API desde `public/js/paginas/perfil.js`. Después de cada cambio se recarga la página.

| Acción | Endpoint | Detalles |
|---|---|---|
| Reenviar el correo de verificación | `POST /api/auth/resend-verification` | El aviso amarillo solo aparece si el correo no está verificado. |
| Editar perfil (usuario, correo, descripción, URL de la foto) | `PATCH /api/users/:id` | Un usuario o correo repetido (`409`) se marca en su campo. Si cambia el correo, se manda el enlace de verificación al correo nuevo. |
| Cambiar contraseña | `POST /api/auth/change-password` | Pide la actual y la confirmación de la nueva. Las cuentas creadas con Google ven **Crear contraseña** y no se les pide la actual. |
| Eliminar cuenta (pide confirmación) | `DELETE /api/users/:id` | Si la cuenta creó categorías, se muestra el `409` del API. Al terminar se cierra la sesión y se vuelve al inicio. |
| Eliminar un video de Mis videos | `DELETE /api/videos/:id` | **Editar** lleva a `/videos/:id#editar`, que abre el formulario de edición del detalle. |

- **Por qué un endpoint aparte para la contraseña:** `PATCH /api/users/:id` cambia la contraseña sin pedir la actual (es el contrato de la Entrega 2). `POST /api/auth/change-password` sí la pide: si alguien encuentra una sesión abierta, no puede quedarse con la cuenta.
- **Verificar con la sesión iniciada:** el enlace del correo lleva a `/profile?verified=1` si el navegador tiene la sesión de ese mismo usuario, y al login en cualquier otro caso.

### Listado de videos (`/videos`)

- **12 videos por página**, con **Anterior**, **Siguiente** y "Página X de Y".
- **Orden:** más recientes (por defecto), más antiguos, más vistos o menos vistos.
- **Los filtros se conservan:** los enlaces de página llevan la búsqueda, la categoría y el orden. Al filtrar se vuelve a la página 1.
- Todo es un formulario `GET` y enlaces normales, así que la página no necesita JavaScript.
- **Orden estable:** el orden siempre desempata por `_id`. Si varios videos tienen las mismas vistas, sin ese desempate uno podría salir repetido en dos páginas. Lo mismo se hizo en `GET /api/videos`.

### Panel de administración (`/admin`)

Las acciones llaman al API desde `public/js/paginas/admin.js`. Cada una pide confirmación y, si sale bien, recarga la página. Si el API la rechaza, se muestra su mensaje.

| Acción | Endpoint | Detalles |
|---|---|---|
| Ver usuarios | — (lo arma el servidor) | 10 por página, con filtro por rol y **Anterior / Siguiente**. |
| Hacer admin / Quitar admin | `PATCH /api/users/:id/role` | Tu propia fila no tiene acciones: el API no deja cambiar el rol propio. |
| Eliminar usuario | `DELETE /api/users/:id` | Si el usuario creó categorías, el API responde `409` y se muestra el mensaje. |
| Crear, editar y eliminar categorías | `POST`, `PATCH` y `DELETE /api/categories` | Un nombre repetido (`409`) se marca en su campo. Una categoría con videos no se puede eliminar (`409`). |

- **La lista de usuarios la arma el servidor, no `GET /api/users`**, igual que el resto de las vistas. `GET /api/users` sigue sin paginar, como en la Entrega 2, para no cambiar su respuesta.
- **Moderar contenido:** se hace desde la página de cada video. El admin ve **Editar** y **Eliminar** en cualquier video y **Eliminar** en cualquier comentario.

### Perfil público y enlaces a los autores

El nombre de cada autor lleva a su perfil público (`/users/:id`) desde las tarjetas de video, el detalle, los comentarios, las notificaciones y la tabla de usuarios del panel. El perfil público no muestra el correo. Si abres el tuyo, te manda a `/profile`.

### Notificaciones en las vistas

- **Insignia del navbar:** el número de notificaciones sin leer lo pone el servidor en cada página (middleware `notificationBadge`, en `src/middleware/view-locals.middleware.ts`). Solo se calcula en páginas con sesión.
- **Menú del avatar:** al abrirlo pide las últimas 5 (`GET /api/notifications?limit=5`).
- **Pestaña Notificaciones del perfil:** muestra las últimas 50 y tiene **Marcar todas como leídas**.
- **Cada notificación** dice quién hizo qué y cuándo ("Hace 5 min", "Hace 2 días"). El nombre lleva al perfil de esa persona, y "tu video" o "tu comentario" lleva al contenido. Al hacer clic en una sin leer, primero se marca como leída y después se navega.
- **Marcar:** el punto azul marca una como leída. Después de marcar se vuelve a pedir la lista al API, y con eso se actualizan la insignia y el contador de la pestaña.
- **Tiempo real:** al crearse una notificación en la base de datos, el servidor también la emite por Socket.IO (`notification:created`) a la room personal `user:<id>` (ver [Tiempo real (Socket.IO)](#tiempo-real-socketio)).

## JavaScript de las vistas

Las vistas se generan en el servidor con Handlebars y, donde hace falta interacción (dar "me gusta", comentar, editar, eliminar…), un script de la página llama a los endpoints de `/api` con `fetch`. Así las vistas usan los mismos permisos y validaciones que Postman y Swagger. Los scripts están en `public/js/` y no usan librerías:

| Archivo | Qué hace |
|---|---|
| `api.js` | `api.get`, `api.post`, `api.patch` y `api.delete`. Mandan y reciben JSON con la cookie de sesión. Si el API responde un error, lanzan un `ApiError` con el mensaje y los errores por campo; con un `401` mandan al login. |
| `ui.js` | Funciones comunes: `aviso()` (mensaje temporal), `mostrarError()` (pone cada error debajo de su campo o lo muestra como aviso), `datosDe()` (los valores de un formulario), `escapar()` (para meter texto de usuarios en HTML sin riesgo), `sesion()` y `conectarDialogo()`. |
| `notificaciones.js` | Pedir, pintar y marcar notificaciones. Lo usan el menú del navbar y la pestaña del perfil. |
| `global.js` | Se carga en todas las páginas y conecta el menú de notificaciones. |
| `paginas/*.js` | El script de cada página: `detalle-video.js`, `perfil.js` y `admin.js`. |

- El layout pone en `<body>` el id y el rol del usuario con sesión (`data-user-id`, `data-user-role`); `sesion()` los lee para decidir qué botones mostrar.
- Todo texto que escribió un usuario pasa por `escapar()` antes de insertarse como HTML, para que nadie pueda inyectar etiquetas o scripts (XSS).
- Para confirmar se usa `confirm()` del navegador, y para editar, un `<dialog>` con su formulario.

## Organización del código

Cada petición del API pasa por estas capas:

```
ruta (src/routes) → validación (Zod) → permisos (requireAuth, allowRoles, propiedad) → controlador → servicio → modelo (Mongoose)
```

- **Controlador:** solo la parte HTTP. Lee `req.params`, `req.body` y `req.user`, llama al servicio y elige el código de respuesta.
- **Servicio:** las reglas del negocio y los efectos que dependen de una escritura (notificaciones, correos, borrados en cascada, contadores). Siempre se ejecutan **después** de guardar el cambio.
- Hoy pasan por servicios las escrituras que tienen efectos: comentarios y sus "me gusta", "me gusta" a videos, marcar notificaciones como leídas y el borrado de videos y usuarios.
  - El borrado de un usuario borra sus videos con la misma función que `DELETE /api/videos/:id` (`video.service`). Así, cualquier limpieza que se agregue al borrar un video aplica en los dos casos.
  - Las consultas que solo leen (listados y detalle) se quedaron en los controladores, porque no tienen efectos.
- **Servidor:** `src/server.ts` crea un servidor HTTP explícito (`http.createServer(app)`), sobre el que se pueden montar otros canales en el mismo puerto.
- **CORS:** sale de `CORS_ORIGINS` (`src/config/cors.ts`) y permite enviar la cookie de sesión (`credentials`). Un origen que no está en la lista no recibe los encabezados de CORS, así que el navegador bloquea la respuesta. Las peticiones sin `Origin` (Postman, curl o la misma página) siempre pasan.

## Colección de peticiones

Archivo: [`docs/api.postman_collection.json`](./docs/api.postman_collection.json) (Postman).

1. Importa el archivo en Postman.
2. Importa también los **entornos** de [`docs/postman-entornos/`](./docs/postman-entornos/) y elige uno arriba a la derecha:
   - **VideoHub · local**: `baseUrl=http://localhost:3000/api` y las contraseñas de desarrollo.
   - **VideoHub · producción**: `baseUrl` con la URL pública y las contraseñas de los usuarios de prueba de producción (`adminPassword` y `userPassword`, ver la cabecera de este README).

   Sin entorno, la colección usa sus propias variables, que son las de desarrollo.
3. **Configura la carpeta de los archivos de prueba**: en Postman, **Settings → General → Working directory → Choose** y elige la carpeta `docs/` del repositorio (la que contiene `archivos-prueba/`). Si aparece *Allow reading files outside working directory*, actívala. Sin este paso Postman manda las subidas de la carpeta **15 - Archivos** sin el archivo y todas responden `400 FILE_REQUIRED`.
4. Ejecuta `npm run seed` antes, contra la base del entorno elegido (las peticiones usan los datos de prueba), y corre la colección **completa y en orden** con *Run collection*. Con Newman: `newman run docs/api.postman_collection.json -e docs/postman-entornos/VideoHub-produccion.postman_environment.json --working-dir docs`.

Cómo maneja la sesión:

- **Login correcto (admin)** guarda el JWT en la variable `{{token}}` con un script, y la colección lo envía como `Bearer` en todas las peticiones que heredan la autenticación.
- La carpeta **Users** inicia sesión con el usuario recién creado (`{{newUserToken}}`) para editar su propio perfil, porque ni el admin puede editar perfiles ajenos.
- La carpeta **08 - Seguridad** usa a María (`{{userToken}}`) y cubre: sin token y token inválido o alterado (`401`), rol sin permiso (`403`), editar y borrar un video ajeno (`403`), comentar mandando un `authorId` ajeno (el autor sale del token), el admin editando un comentario ajeno (`403`) y quitando un like ajeno (`404`). Las peticiones de `401` desactivan las cookies, porque Postman reenvía la cookie `token` del último login.

- **Entrega 3** tiene una carpeta por flujo:
  - **09 - Verificación de correo** (usuario `sin_verificar@videohub.com`): `/auth/me` con `emailVerified`, crear video sin verificar (`403 EMAIL_NOT_VERIFIED`), reenvío, reenvío sin sesión (`401`), token inválido y sin token (`400`), y reenvío con el correo ya verificado (`200` informativo).
  - **10 - Recuperación de contraseña** (usuario `carlos@videohub.com`): solicitud (`200`), correo no registrado con el mismo mensaje (`200`), correo mal formado, token inválido y contraseña que no cumple las reglas (`400`).
  - **11 - Correo del proyecto**: comentar un video ajeno (llega el correo al autor), comentar con HTML (el correo lo muestra escapado) y comentar su propio video (no hay correo).
  - Los casos que necesitan el token real están en las subcarpetas **09.1** y **10.1 · Con el token del correo**: verificar o restablecer (`200`), reutilizar el mismo token (`400`), y en la recuperación, que la contraseña anterior ya no entra (`401`) y la nueva sí (`200`). Para correrlas, copia el valor de `token=` del último correo (Ethereal o Mailtrap) en la variable de colección `verifyToken` o `resetToken` y ejecuta la subcarpeta sola. Si la variable está vacía, esas peticiones se omiten, así que la colección completa sigue pasando sin ellas.

- **12 - Respuestas y me gusta en comentarios**: el admin comenta y María responde; responder una respuesta, un comentario de otro video o uno inexistente (`400`); "me gusta" (`201`), repetido (`409`), sin sesión (`401`) e inexistente (`404`); listar por más gustados con `likedByMe`; quitar el "me gusta" (`200`) y quitarlo otra vez (`404`); borrar el comentario principal se lleva su respuesta (`deletedReplies`).
- **14 - Mi perfil (cambiar contraseña)** (María): sin sesión (`401`); contraseña actual incorrecta o faltante, nueva muy corta y campo extra (`400`); cambio correcto (`200`); la anterior ya no entra (`401`) y la nueva sí; al final regresa la original para poder repetir la colección.
- **15 - Archivos** (María es la dueña y Luis el otro usuario): crear un video sin URL; subir la miniatura (`201`, nombre `uuid`, metadatos y `url`); el video la incluye; verla sin sesión (`302`); reemplazarla (clave nueva); subir el mp4; los errores: imagen de más de 2 MB (`413 FILE_TOO_LARGE`), `.exe` renombrado a `.png`, un `.txt` y una imagen como video (`422 INVALID_FILE_TYPE`), sin archivo y con otro nombre de campo (`400 FILE_REQUIRED`), tipo inválido en la URL (`400`), sin sesión (`401`) y en el video de otro usuario (`403`); hacer privado el video: sin sesión `401`, con Luis `404`, con María `302` a la URL firmada, y no aparece en el listado; eliminar la miniatura (`200`, después `404`) y al final el video, que borra su archivo del bucket.
  - **Archivos de prueba**: están en [`docs/archivos-prueba/`](./docs/archivos-prueba/). Postman los busca en su *working directory* (paso 3). Si una subida sigue sin archivo, abre la petición, pestaña *Body*, y vuelve a seleccionar el archivo en el campo `file`. Con Newman: `newman run docs/api.postman_collection.json --working-dir docs`.
  - Las peticiones de `302` desactivan *Automatically follow redirects* para revisar el encabezado `Location`, y las peticiones sin sesión desactivan las cookies (igual que en la carpeta 08).
- **13 - Notificaciones** (inicia sesión con `luis@videohub.com`): Luis comenta un video de María y ella recibe `video_comment`; la marca como leída; Luis no puede marcar la de María (`404`); el "me gusta" de María aparece en las no leídas de Luis y desaparece al quitarlo; marcar todas como leídas; `limit=0` (`400`) y sin sesión (`401`). Al final borra el comentario de prueba.
- **16 - Servicio de terceros (Transcripción con Groq)** (María): genera la transcripción de su video con archivo (`200`), el video la incluye y se consulta sin sesión si es público (`200`); los errores: sin sesión (`401`), video ajeno (`403`), video sin archivo (`400 VIDEO_FILE_REQUIRED`), video privado sin sesión (`401`) y con otro usuario (`404`); al final la elimina (`200`) y ya no existe (`404 TRANSCRIPTION_NOT_FOUND`).

Está organizada por módulo (Auth, Users, Categories, Videos, Comments, Reactions, Seguridad, Verificación, Recuperación, Correo del proyecto, Respuestas y me gusta en comentarios, Notificaciones, Mi perfil, Archivos y Servicio de terceros) e incluye las peticiones **`ERROR ·`** con los casos de cuerpo inválido, id inexistente, id mal formado, duplicado y ruta inexistente.

## Documentación del API (Swagger)

| Ruta | Qué es |
|---|---|
| [`/docs`](http://localhost:3000/docs) | Swagger UI: todos los endpoints del API agrupados por módulo, con *Try it out* para probarlos |
| [`/docs/openapi.json`](http://localhost:3000/docs/openapi.json) | La especificación OpenAPI 3.0.3 en JSON (se puede importar en Postman o Insomnia) |

Las dos rutas son públicas. Están documentados los 53 endpoints del API (la subida de archivos se puede probar con *Try it out*: el campo `file` aparece como selector de archivo); las vistas HTML no forman parte del API y no aparecen.

### Probar rutas protegidas desde `/docs`

1. Abre **Auth → `POST /auth/login`** → *Try it out* y ejecuta el ejemplo (`admin@videohub.com` / `Admin123!`) o cualquier usuario del seed.
2. Copia el `token` de la respuesta, sin comillas.
3. Da clic en **Authorize**, pega el token en `bearerAuth` (sin escribir `Bearer`) → *Authorize* → *Close*. Las rutas con candado ya responden con ese usuario, y el token se conserva al recargar la página.

El login también deja la cookie de sesión `token` en tu navegador, y como `/docs` está en el mismo servidor, *Try it out* la manda sola. Por eso, aunque des *Logout* en Authorize, las rutas protegidas siguen respondiendo con ese usuario: para probar un `401` ejecuta antes `POST /auth/logout`, que borra la cookie. Para probar el `403 EMAIL_NOT_VERIFIED`, inicia sesión con `sin_verificar@videohub.com` / `Usuario123!` y ejecuta `POST /videos`.

`GET /auth/google` y su callback redirigen a Google, así que *Try it out* no puede seguirlos: abre <http://localhost:3000/api/auth/google> en otra pestaña.

### Cómo está organizada

- **`src/config/swagger.config.ts`**: lo general y lo compartido. `info`, `servers` (se arma con `APP_URL` + `/api`), los `tags` en el orden en que aparecen, `securitySchemes` (`bearerAuth` para el JWT y `cookieAuth` para la cookie `token`), los esquemas de `components/schemas` (`User` sin contraseña, `Video`, `Category`, `Comment`, `Reaction`, los cuerpos de entrada y el formato de error `Error`) y las respuestas de error de `components/responses` (`ValidationError`, `Unauthorized`, `Forbidden`, `EmailNotVerified`, `NotFound`, `Conflict`...).
- **Cada endpoint** se documenta con un comentario `/** @openapi ... */` justo arriba de su ruta, en `src/routes/*.routes.ts`, y reutiliza esos esquemas y respuestas con `$ref`. Las rutas que exigen un rol, ser el dueño o el correo verificado lo dicen en su descripción, igual que la tabla de permisos.
- `swagger-jsdoc` busca los comentarios en `routes/*.routes.{ts,js}`, así que funciona igual con `npm run dev` (lee los `.ts`) que con `npm run build && npm start` (lee los `.js` de `dist/`). No activen `removeComments` en `tsconfig.json`: borraría los comentarios al compilar y `/docs` saldría vacío.

**Al agregar o cambiar una ruta**, actualicen su comentario en el mismo commit. En el comentario va la ruta completa sin `/api` (`/videos/{id}`, no `/:id`), con 2 espacios por nivel de sangría y nunca tabuladores. Los textos con comas o `: ` dentro de `{ ... }` van entre comillas. Si un endpoint deja de aparecer en `/docs`, casi siempre es la sangría de su comentario.

## Logging

**Librería elegida: [pino](https://getpino.io)**, con `pino-http` para el log de peticiones y `pino-pretty` para verlo legible en desarrollo. Todo vive en `src/config/logger.ts`: es el único logger del proyecto y no queda ningún `console.log` en `src/` (solo el seed lo usa, porque es un script).

### Cambiar el nivel y el formato

- El nivel se lee de `LOG_LEVEL`. Si no se define, es `debug` en desarrollo e `info` en producción. Un valor inválido no rompe el arranque: se usa el valor por defecto y se registra un aviso.
- Con `NODE_ENV=production` los logs salen en **JSON, una línea por evento**. En desarrollo salen en un formato de una línea con hora, nivel, id de petición y mensaje.

```bash
LOG_LEVEL=warn npm run dev                       # solo advertencias y errores
NODE_ENV=production LOG_LEVEL=info npm start     # JSON, como en producción
```

### Qué se registra y con qué nivel

| Nivel | Cuándo se usa | Ejemplos |
|---|---|---|
| `fatal` | El servidor no puede seguir | Falta `JWT_SECRET`, no conecta a MongoDB, excepción no controlada |
| `error` | Fallas del servidor (respuestas 5xx) | Error no controlado, con su stack |
| `warn` | Algo sospechoso o recuperable | Respuestas 4xx (datos inválidos, token inválido, 401, 403 con `code: EMAIL_NOT_VERIFIED`, 404), login fallido, acceso con Google rechazado, Google sin configurar, **correo que no salió** |
| `info` | Eventos importantes y la línea de cada petición | Arranque, conexión a la base, registro, inicio de sesión, correo enviado, correo verificado, enlace de verificación o de restablecimiento generado, contraseña restablecida, cambio de correo, comentario creado |
| `debug` | Detalle de desarrollo | Peticiones a archivos estáticos (`/css/...`), vista previa de Ethereal, reenvío omitido porque el correo ya está verificado, comentario en video propio (sin notificación) |

**Una línea por petición** con método, ruta, código de respuesta y duración en ms. En producción se ve así:

```json
{"level":"info","time":"2026-11-10T18:04:12.511Z","app":"videohub","reqId":"6f1c2c1e-6c0a-4a43-9a52-5d4b1f0f7a1b","req":{"method":"POST","url":"/api/auth/login"},"res":{"statusCode":200},"durationMs":84,"msg":"POST /api/auth/login 200 84 ms"}
```

**Id de petición.** Se toma del encabezado `X-Request-Id` si el cliente lo envía (letras, números y `._:-`, hasta 128 caracteres) o se genera con `crypto.randomUUID()`. Aparece como `reqId` en **todas** las líneas de esa petición, se regresa en el encabezado `X-Request-Id` de la respuesta y, en las respuestas de error, también en el JSON:

```json
{ "error": { "message": "La ruta solicitada no existe", "requestId": "6f1c2c1e-6c0a-4a43-9a52-5d4b1f0f7a1b" } }
```

Con ese id se encuentran en el log todas las líneas de la petición que falló. El middleware de errores registra los 5xx con el stack completo; la respuesta nunca lo incluye.

### Qué nunca se registra

La redacción está configurada en el logger (`redact` de pino), no depende de que nadie lo imprima:

- Contraseñas (`password`, `newPassword`, `passwordHash`…), tokens de sesión, de verificación y de restablecimiento (`token`, `accessToken`…), llaves de servicios (`apiKey`, `secret`) y enlaces con token (`link`, `verifyUrl`, `resetUrl`). Si aparecen en un objeto que se registra, salen como `[REDACTADO]`.
- El encabezado `Authorization`, las cookies y `Set-Cookie`: el log de peticiones no incluye encabezados.
- Los valores de `token`, `code` y similares en la query de la URL: `/api/auth/verify-email?token=[REDACTADO]`.
- La cadena de conexión de MongoDB (puede llevar usuario y contraseña). Los correos se registran enmascarados (`ma***@videohub.com`).

### Uso en el código

```ts
import { getLogger, maskEmail } from "../config/logger.js";

getLogger().info({ userId: String(user._id) }, "Usuario registrado");   // dentro de una petición: incluye reqId
getLogger("mail").warn({ to: maskEmail(user.email), err }, "No se pudo enviar el correo de verificación");
```

`getLogger()` devuelve el logger de la petición en curso, así que los servicios (por ejemplo, el de correo) no necesitan recibir `req` para que sus líneas lleven el `reqId`. `getLogger("mail")` agrega además el campo `module`.

### Correos en el log

Todas las líneas del servicio de correo llevan `module: "mail"` y el `reqId` de la petición que las disparó, aunque el correo se envíe después de responder. Así se ve en producción un correo que falló:

```json
{"level":"warn","time":"2026-11-10T18:10:03.204Z","app":"videohub","reqId":"6f1c2c1e-6c0a-4a43-9a52-5d4b1f0f7a1b","module":"mail","to":"ma***@videohub.com","subject":"[VideoHub] Verifica tu cuenta de correo electrónico","err":{"type":"Error","message":"Invalid login: 535 Authentication failed","stack":"..."},"msg":"No se pudo enviar el correo"}
```

- **Se registra:** el destinatario enmascarado, el asunto (identifica qué correo es), el `messageId` si salió y el error si no salió. Al crear el transporte, cuál se usa: SMTP (host, puerto y `secure`) o Ethereal (con el usuario de la cuenta temporal, que se crea en cada arranque y no sirve para nada más).
- **No se registra:** el cuerpo del correo, los enlaces (llevan el token en claro), el token ni las credenciales del SMTP configurado. Además de no imprimirlos, los campos `html`, `text`, `link`, `verifyUrl`, `resetUrl`, `rawToken` y `pass` están en la lista de redacción del logger.
- **Un correo que falla no cambia la respuesta:** queda un `warn` y la petición responde lo mismo. Si no hay SMTP ni acceso a Ethereal, cada correo queda como `warn` "Correo no enviado" en lugar de fingir que salió.
- `forgot-password` responde igual exista o no el correo, pero el log sí distingue los casos (*Enlace de restablecimiento generado* o *Recuperación solicitada para un correo no registrado*), para poder revisar intentos sospechosos.

## Servicio de terceros (Transcripción con Groq Whisper)

VideoHub integra la API de transcripción de audio de **Groq (Whisper)** para generar automáticamente la transcripción de cualquier video que tenga un archivo subido en el almacenamiento (Cloudflare R2 o modo local), guardándola dentro del modelo propio `Video` en MongoDB.

- **Un solo módulo cliente:** toda la comunicación HTTP con Groq vive exclusivamente en `src/services/groq.client.ts` (usa `fetch` nativo, `FormData` y `AbortSignal.timeout(GROQ_TIMEOUT_MS)`). Ningún controlador arma URLs ni encabezados del proveedor.
- **Transformación al modelo propio:** no se reenvía la respuesta cruda de Groq; se valida y transforma al subdocumento `video.transcription` (`{ text, language, durationSeconds, model, provider: "groq", generatedAt }`). Si se reemplaza o elimina el archivo del video, la transcripción anterior se limpia automáticamente.
- **Endpoints que lo usan:**
  - `POST /api/videos/:id/transcription` (autor del video o admin; body opcional `{ "language": "es" }`): lee el archivo desde `storage.service.ts`, lo envía a Groq (límite `GROQ_MAX_FILE_MB=25` MB), guarda la transcripción en MongoDB y emite el evento `video:transcribed`.
  - `GET /api/videos/:id/transcription` (misma visibilidad que `GET /api/videos/:id`): devuelve la transcripción guardada (`404` si todavía no existe).
  - `DELETE /api/videos/:id/transcription` (autor o admin): elimina la transcripción guardada.
  - En la vista `/videos/:id`, el autor o un admin ven el botón **Generar transcripción** cuando el video tiene archivo subido.
- **Qué datos se envían a Groq:** únicamente el archivo de video (`file`), el identificador del modelo (`GROQ_MODEL`), `response_format=verbose_json` y el código de idioma opcional (`language`). No se envían datos personales de usuarios ni tokens de sesión.

### Cómo crear la cuenta gratuita y configurar Groq (paso a paso)

1. Entra a <https://console.groq.com> y crea una cuenta gratuita (puedes entrar con Google o GitHub; no pide tarjeta de crédito).
2. En el menú izquierdo abre **API Keys** y haz clic en **Create API Key**.
3. Ponle un nombre (por ejemplo `videohub-local`), copia la llave (empieza con `gsk_...`) y agrégala a tu `.env`:
   ```dotenv
   GROQ_API_KEY=gsk_tu_llave_aqui
   GROQ_API_URL=https://api.groq.com/openai/v1
   GROQ_MODEL=whisper-large-v3-turbo
   GROQ_TIMEOUT_MS=15000
   GROQ_MAX_FILE_MB=25
   ```
4. Reinicia el servidor y prueba `POST /api/videos/:id/transcription` sobre el video de ejemplo del seed desde Swagger (`/docs`), Postman (carpeta **16 - Servicio de terceros**) o la página del video.

### Manejo de fallos, timeouts y logs

Si Groq falla, el API no truena ni filtra mensajes, stacks o credenciales del servicio externo:

| Escenario | HTTP | `error.code` | Cómo probarlo |
|---|---|---|---|
| Llave inválida (`401` de Groq), error `4xx` o respuesta JSON inválida | `502` | `EXTERNAL_SERVICE_ERROR` | Pon `GROQ_API_KEY=gsk_invalida` en `.env` y llama a `POST /api/videos/:id/transcription` |
| Falta `GROQ_API_KEY`, error de red o fallo `5xx` de Groq | `503` | `EXTERNAL_SERVICE_UNAVAILABLE` | Deja `GROQ_API_KEY=` vacía o apunta `GROQ_API_URL=http://127.0.0.1:1` |
| Tiempo límite excedido (`AbortSignal.timeout`) | `504` | `EXTERNAL_SERVICE_TIMEOUT` | Baja `GROQ_TIMEOUT_MS=1` en `.env` y llama al endpoint |

Cada intento queda registrado en Pino (`module: "groq"`) con el `reqId` de la petición, `durationMs`, `model` y `upstreamStatus` (cuando aplica), **sin registrar nunca `GROQ_API_KEY` ni encabezados `Authorization`**.

## Tiempo real (Socket.IO)

VideoHub levanta un servidor de **Socket.IO** (`src/config/socket.ts`) sobre el mismo servidor HTTP y puerto que Express (`src/server.ts`). Comparte la configuración de CORS con el API REST mediante `CORS_ORIGINS` en `.env` (`src/config/cors.ts`).

### Conexión y autenticación

La conexión exige el mismo JWT de sesión que las rutas protegidas: el middleware `io.use(...)` reutiliza directamente `authenticateSessionToken()` y `extractSessionToken()` de `src/services/auth-session.service.ts` (la misma validación que usa `requireAuth`, sin duplicar lógica).

El cliente puede enviar el token de tres formas (en este orden de prioridad):

1. En el handshake:
   ```js
   import { io } from "socket.io-client";
   const socket = io("http://localhost:3000", {
     auth: { token: "<JWT_OBTENIDO_EN_POST_/api/auth/login>" },
   });
   ```
2. En el encabezado `Authorization: Bearer <token>`.
3. En la cookie de sesión `token` (cuando el navegador ya inició sesión en el mismo servidor o en un origen permitido con credenciales).

Si el token es válido, el documento del usuario queda en `socket.data.user` y el socket entra automáticamente a:
- `user:<id>`: room personal del usuario autenticado.
- `role:admin`: solo si `user.role === "admin"`.

#### Errores de conexión (`connect_error`)

Si falla la autenticación, la conexión se rechaza antes de abrirse y el cliente recibe `err.message` junto con `err.data.code`:

| Causa | `err.data.code` | Ejemplo de `err.message` |
|---|---|---|
| Sin token en `auth`, `Authorization` ni cookie | `UNAUTHORIZED` | `No autenticado: token de sesión no proporcionado` |
| Token mal formado, alterado o usuario eliminado | `UNAUTHORIZED` | `Token de sesión inválido` / `El usuario asociado a la sesión ya no existe` |
| Token JWT vencido | `TOKEN_EXPIRED` | `El token de sesión ha expirado` |

Las conexiones, rechazos y desconexiones se registran en Pino (`module: "realtime"`) con `socketId`, `userId` y `reason`, **nunca** con el token ni los encabezados del handshake.

### Tabla de eventos

Los eventos del servidor se emiten desde `src/services/realtime.service.ts` (invocado por los servicios de dominio en `src/services/*.service.ts`) **únicamente después de confirmar el guardado en MongoDB**. La fuente de verdad sigue siendo el API REST: cualquier cliente reconectado puede volver a consultar el estado completo por HTTP.

| Evento | Dirección | Quién lo recibe / quién lo puede enviar | Disparador / Acción | Contenido (ejemplo) |
|---|---|---|---|---|
| `notification:created` | servidor → cliente | Solo el destinatario (`user:<recipientId>`) | Cualquier acción que guarda una notificación (`POST /api/comments`, `POST /api/comments/:id/like`, `POST /api/reactions`) | `{ "type": "notification:created", "notificationId": "...", "notificationType": "video_comment", "actor": { "userId": "...", "username": "carlos_lopez" }, "videoId": "...", "commentId": "...", "excerpt": "¡Buen video!", "createdAt": "2026-11-29T21:00:00.000Z" }` |
| `comment:created` | servidor → cliente | `user:<authorId>` (dueño del video, si no comentó su propio video), `video:<id>` y `video:manage:<id>` | `POST /api/comments` | `{ "type": "comment:created", "commentId": "...", "videoId": "...", "videoTitle": "MongoDB desde cero", "parentId": null, "author": { "userId": "...", "username": "carlos_lopez" }, "content": "¡Buen video!", "createdAt": "2026-11-29T21:00:00.000Z" }` |
| `reaction:received` | servidor → cliente | Solo `user:<authorId>` (dueño del video, si no es auto-like) y `video:manage:<id>` | `POST /api/reactions` | `{ "type": "reaction:received", "videoId": "...", "videoTitle": "MongoDB desde cero", "fromUsername": "carlos_lopez", "likesCount": 5, "createdAt": "2026-11-29T21:01:00.000Z" }` |
| `video:likesUpdated` | servidor → cliente | `video:<id>` y `video:manage:<id>` (solo contador agregado, sin identidad de quien dio like) | `POST /api/reactions` y `DELETE /api/reactions/:id` | `{ "type": "video:likesUpdated", "videoId": "...", "likesCount": 5, "action": "added", "updatedAt": "2026-11-29T21:01:00.000Z" }` |
| `user:roleChanged` | servidor → cliente | Solo `user:<targetUserId>` y `role:admin` (además sincroniza `role:admin` en caliente) | `PATCH /api/users/:id/role` | `{ "type": "user:roleChanged", "userId": "...", "username": "maria_garcia", "previousRole": "user", "newRole": "admin", "changedBy": { "userId": "...", "username": "admin" }, "updatedAt": "2026-11-29T21:02:00.000Z" }` |
| `video:published` | servidor → cliente | Todos los conectados (`io.emit`) si el video es **público**; solo `user:<authorId>` y `role:admin` si es **privado** | `POST /api/videos` | `{ "type": "video:published", "videoId": "...", "title": "Nuevo video", "visibility": "public", "category": { "categoryId": "...", "name": "Tecnología" }, "author": { "userId": "...", "username": "maria_garcia" }, "publishedAt": "2026-11-29T21:03:00.000Z" }` |
| `video:deleted` | servidor → cliente | `user:<authorId>`, `video:<id>`, `video:manage:<id>` y `role:admin` | `DELETE /api/videos/:id` | `{ "type": "video:deleted", "videoId": "...", "title": "Nuevo video", "deletedBy": { "userId": "...", "username": "maria_garcia" }, "deletedAt": "2026-11-29T21:04:00.000Z" }` |
| `video:transcribed` | servidor → cliente | `user:<authorId>`, `video:<id>` y `video:manage:<id>` si el video es público; solo `user:<authorId>`, `video:manage:<id>` y `role:admin` si es privado | `POST /api/videos/:id/transcription` | `{ "type": "video:transcribed", "videoId": "...", "title": "Video de ejemplo", "language": "Spanish", "preview": "Hola, bienvenidos a VideoHub...", "model": "whisper-large-v3-turbo", "generatedAt": "2026-11-29T21:05:00.000Z" }` |
| `video:join` | cliente → servidor | Cualquier usuario autorizado para ver el video (`puedeVerVideo`; un video privado ajeno responde `NOT_FOUND`) | Suscribirse a actividad en vivo del video | `{ "videoId": "..." }` → ack `{ "ok": true, "room": "video:<id>" }` o `{ "ok": false, "code": "INVALID_ID" \| "NOT_FOUND" }` |
| `video:leave` | cliente → servidor | Cualquier usuario autenticado | Salir de `video:<id>` | `{ "videoId": "..." }` → ack `{ "ok": true, "room": "video:<id>" }` |
| `video:manage:join` | cliente → servidor | **Solo el autor del video o un admin** (`puedeGestionarVideo` en `ownership.middleware.ts`) | Suscribirse a la room privada de gestión del video | `{ "videoId": "..." }` → ack `{ "ok": true, "room": "video:manage:<id>" }` o `{ "ok": false, "code": "INVALID_ID" \| "NOT_FOUND" \| "FORBIDDEN" }` |
| `video:manage:leave` | cliente → servidor | Cualquier usuario autenticado | Salir de `video:manage:<id>` | `{ "videoId": "..." }` → ack `{ "ok": true, "room": "video:manage:<id>" }` |

### Cómo probar el tiempo real sin frontend

Con el servidor corriendo (`npm run dev` o `npm start`) y los datos cargados (`npm run seed`), el proyecto incluye un cliente CLI en `src/scripts/socket-demo.ts`:

1. **Verificación automatizada completa** (rechazo sin token, con token inválido y con token expirado, conexión por `auth.token` y por cookie, bloqueo `FORBIDDEN` en la room de gestión ajena, bloqueo `NOT_FOUND` en un video privado ajeno y entrega de los eventos por rooms):
   ```bash
   npm run socket:demo -- --check
   ```
2. **Modo escucha en vivo** (inicia sesión, se une al primer video del usuario y muestra cada evento que llega al disparar peticiones desde Postman, `/docs` o las vistas):
   ```bash
   npm run socket:demo
   # O eligiendo usuario y video:
   EMAIL=carlos@videohub.com PASSWORD=Usuario123! VIDEO_ID=<id> npm run socket:demo
   ```

**Contra producción (`wss://`)**, en PowerShell:

```powershell
$env:SOCKET_URL="https://videohub-yot0.onrender.com"
$env:ADMIN_PASSWORD="VhAdmin-Prod-7Kq2!"; $env:PASSWORD="VhUser-Prod-4Tm9!"
npm run socket:demo -- --check        # verificación completa

$env:EMAIL="maria@videohub.com"; npm run socket:demo   # María escuchando
```

Con María escuchando, inicia sesión como Luis en <https://videohub-yot0.onrender.com> y comenta un video público de María: en la terminal llegan `comment:created` y `notification:created`. La prueba del token expirado solo corre contra el servidor local, porque firma el token con el `JWT_SECRET` del `.env`. La verificación crea y borra un video de prueba y regresa el rol de María a `user`.

## Estructura del proyecto

```
├── src/                         # Código fuente en TypeScript
│   ├── server.ts                # Lee el .env, conecta a MongoDB y arranca el servidor HTTP + Socket.IO
│   ├── app.ts                   # Configura Express: Handlebars, middlewares, rutas y errores
│   ├── models/                  # Esquemas de Mongoose: User, Category, Video, Comment, CommentLike, Reaction, Notification, Token
│   ├── validators/              # Esquemas de Zod para validar body, params y query
│   ├── config/
│   │   ├── files.ts                 # Tipos y tamaños de archivo permitidos (un solo lugar)
│   │   ├── cors.ts                  # Orígenes permitidos (CORS_ORIGINS), compartidos entre Express y Socket.IO
│   │   ├── logger.ts                # Logger único (pino), log de peticiones e id de petición
│   │   ├── socket.ts                # Servidor Socket.IO autenticado, rooms y validación de permisos
│   │   ├── swagger.config.ts        # Documento base de OpenAPI: info, servidores, tags, esquemas, errores y seguridad
│   │   ├── passport.ts              # Estrategia de Google OAuth 2.0
│   │   └── session.ts               # Firma del JWT, cookie de sesión y cookie del destino del login con Google
│   ├── middleware/
│   │   ├── auth.middleware.ts       # requireAuth, allowRoles, optionalAuth, requireAuthView y requireVerifiedEmail
│   │   ├── ownership.middleware.ts  # Propiedad de recursos (dueño o admin, puedeVerVideo, puedeGestionarVideo) e ignoreBodyFields
│   │   ├── validate.middleware.ts   # Middleware reutilizable de validación
│   │   ├── upload.middleware.ts     # multer en memoria con el tamaño máximo de cada tipo
│   │   ├── view-locals.middleware.ts # Enlaces de login/registro con ?next= e insignia de notificaciones sin leer
│   │   └── error.middleware.ts      # Manejo central de errores y 404 en JSON
│   ├── controllers/             # Parte HTTP de cada módulo: leer la petición, llamar al servicio y responder
│   │   ├── notification.controller.ts # API de notificaciones: listar, marcar una y marcar todas
│   │   ├── view.controller.ts       # Vistas: inicio, listado (paginado), detalle de videos y perfil público
│   │   └── view-auth.controller.ts  # Vistas: login, registro, recuperar contraseña, perfil y panel de admin
│   ├── services/                # Reglas y efectos de las escrituras (ver "Organización del código")
│   │   ├── auth-session.service.ts  # Validación del token de sesión (la usan requireAuth, optionalAuth y Socket.IO)
│   │   ├── realtime.service.ts      # Emisión centralizada de eventos en tiempo real por rooms
│   │   ├── comment.service.ts       # Crear, editar y borrar comentarios y sus "me gusta"
│   │   ├── reaction.service.ts      # "Me gusta" a videos y su contador
│   │   ├── video.service.ts         # Publicación, visibilidad y borrado de videos con todo lo que depende de ellos
│   │   ├── video-file.service.ts    # Subir, reemplazar, entregar y eliminar los archivos de un video
│   │   ├── video-transcription.service.ts # Caso de uso de transcripción de videos (usa storage + groq.client)
│   │   ├── groq.client.ts           # Único cliente HTTP hacia el servicio de terceros (Groq Whisper)
│   │   ├── storage.service.ts       # Único acceso al almacenamiento: Cloudflare R2 (S3) o carpeta local
│   │   ├── user.service.ts          # Cambio de rol y borrado de usuarios (reutiliza el de videos)
│   │   ├── mail.service.ts          # Envío de correos (Nodemailer) y sus plantillas
│   │   └── notification.service.ts  # Crear, marcar como leídas y borrar notificaciones (nunca a uno mismo)
│   ├── scripts/
│   │   └── socket-demo.ts           # Cliente CLI para probar Socket.IO sin frontend (npm run socket:demo)
│   ├── utils/
│   │   ├── file-type.ts             # Tipo real de un archivo por sus primeros bytes (magic bytes)
│   │   ├── redirect.ts              # Validación del destino ?next= después del login
│   │   └── token.ts                 # Tokens de un solo uso: generación, hash, consumo y vigencia
│   ├── routes/                  # Rutas de la API (/api) y de las vistas (views.routes.ts)
│   └── seed/                    # Script de datos de prueba (npm run seed) y archivos de ejemplo en seed/assets/
├── views/                       # Plantillas Handlebars
│   ├── layouts/                 # Layout base con navegación
│   ├── partials/                # Piezas reutilizables (barra de navegación, tarjeta de video)
│   ├── auth/                    # Login, registro, recuperar y restablecer contraseña
│   ├── user/                    # Mi perfil (profile) y perfil público (public)
│   ├── admin/                   # Panel de administración
│   ├── videos/                  # Listado y detalle de videos
│   └── home, error              # Página de inicio y página de error
├── public/
│   ├── css/style.css            # Estilos de todas las vistas
│   └── js/                      # JavaScript de las vistas (ver "JavaScript de las vistas")
│       ├── api.js, ui.js            # Cliente del API y piezas comunes (avisos, confirmación, formularios)
│       ├── global.js                # En todas las páginas: aviso pendiente y menú de notificaciones
│       ├── notificaciones.js        # Listas de notificaciones del navbar y del perfil
│       └── paginas/                 # detalle-video.js, perfil.js y admin.js
├── docs/
│   ├── api.postman_collection.json  # Colección de Postman de la API (16 carpetas)
│   ├── postman-entornos/            # Entornos de Postman: local y producción
│   ├── presentacion.pdf             # Diapositivas de la presentación final
│   ├── archivos-prueba/             # Archivos que usa la carpeta "15 - Archivos" de Postman
│   ├── pruebas-manuales.md          # Lista de pruebas manuales por pantalla
│   ├── postman/                     # Copia del workspace que genera la app de Postman al sincronizar (la colección vigente es el JSON)
│   └── diagrama-er.png              # Diagrama entidad-relación
├── dist/                        # Código compilado (se genera con npm run build; no se versiona)
├── documentacion.docx           # Documento del proyecto (versión final)
├── documentacion.pdf            # El mismo documento en PDF
├── tests/                       # Pruebas con Jest (npm test)
├── .github/workflows/ci.yml     # Pipeline de CI/CD (verificar y desplegar)
├── docker-compose.yml           # MongoDB local en Docker
├── .env.example                 # Plantilla de variables de entorno
├── package.json                 # Dependencias y scripts
└── tsconfig.json                # Configuración de TypeScript
```

## Política de borrado

El borrado es **físico**, y las dependencias se eliminan desde el código (sin triggers):

| Al eliminar… | Qué pasa |
|---|---|
| **Video** | Primero se borran su archivo y su miniatura de R2 (si R2 no responde, `503` y no se borra nada); después sus comentarios (y sus "me gusta"), sus reacciones, las notificaciones del video y el video. |
| **Usuario** | Se borran sus videos (con los comentarios y reacciones de esos videos), sus comentarios con sus respuestas, sus reacciones y "me gusta" (se descuentan de los contadores) y las notificaciones que recibió o generó. **Si creó categorías responde `409`**: hay que eliminarlas primero. |
| **Categoría** | Si tiene videos responde **`409`**. Si no tiene, se borra. |
| **Comentario** | Se borra con sus "me gusta" y notificaciones. Si es principal, también sus respuestas (`deletedReplies` dice cuántas). |
| **Reacción** | Se borra y se descuenta `likesCount` del video. |
