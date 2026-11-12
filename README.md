# VideoHub

Plataforma web para publicar, explorar y reproducir contenido audiovisual, inspirada en servicios como YouTube, Vimeo y Dailymotion. Proyecto de **Tecnologías de Desarrollo en el Servidor (ESI3944N)** – ITESO, otoño 2026.

Documento del proyecto (versión 2): [`documentacion.docx`](./documentacion.docx)

## Descripción del proyecto

VideoHub ofrece a comunidades pequeñas (grupos académicos, aficionados, proyectos internos) un espacio propio, simple y sin publicidad para compartir video, sin depender de las grandes plataformas comerciales.

Los usuarios pueden:

- **Crear una cuenta y administrar su perfil**, y consultar los perfiles públicos y los videos de otros usuarios.
- **Publicar videos** con título, descripción, categoría y dirección del contenido, además de editarlos y eliminarlos. Cada video registra sus reproducciones.
- **Explorar el catálogo**: buscar por título, filtrar por categoría y ordenar por fecha o por reproducciones.
- **Interactuar**: comentar videos (y editar o borrar sus propios comentarios) y dar o quitar "me gusta".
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
| **swagger-jsdoc** + **swagger-ui-express** | Generan la especificación OpenAPI 3 desde comentarios `@openapi` en las rutas y la sirven en `/docs`. |

`jsonwebtoken` se usa para la autenticación de la entrega 2. `multer` queda reservado para la subida de archivos.

## Requisitos

- Node.js **22.23.3 o superior**
- Git
- Docker (con Docker Desktop abierto, si usas Windows o Mac)

## Cómo levantar el proyecto

### 1. Obtener el código de la entrega

```bash
git clone https://github.com/khanjurt/ProyTecDesServ.git
cd ProyTecDesServ
git checkout entrega-2
```

`entrega-2` es la etiqueta del commit de `main` que corresponde a esta entrega.

### 2. Instalar dependencias y crear el `.env`

```bash
npm ci
cp .env.example .env        # en Windows: copy .env.example .env
```

La base de datos ya apunta al MongoDB local del siguiente paso. Solo hay que llenar las **tres variables de Google** siguiendo [Configurar el login con Google](#configurar-el-login-con-google-paso-a-paso). `JWT_SECRET` es obligatorio (el servidor no arranca sin él): el valor de ejemplo sirve para desarrollo, pero en un entorno real debe ser una cadena larga y aleatoria.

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
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE` | Servidor SMTP para enviar correos. Vacías: bandeja de prueba de Ethereal | Vacías (puerto `587`, `SMTP_SECURE=false`) |
| `EMAIL_FROM` | Remitente de los correos | `VideoHub <no-reply@videohub.com>` |
| `VERIFY_TOKEN_TTL` | Vigencia del enlace de verificación (`s`, `m`, `h` o `d`) | `24h` |
| `RESET_TOKEN_TTL` | Vigencia del enlace de recuperación de contraseña | `1h` |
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

Borra las colecciones y las llena con 6 usuarios, 6 categorías, 12 videos, 18 comentarios y 27 reacciones, con relaciones coherentes. Se puede ejecutar varias veces sin errores ni duplicados.

Cuentas de prueba:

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

Si no puede conectarse a MongoDB, el servidor muestra un mensaje claro y termina el proceso.

## Autenticación y sesión

**Mecanismo elegido: JWT.** Lo usan la API y las vistas, con un único formato de sesión:

- `POST /api/auth/login` responde `200` con `{ token, user }` y además guarda el token en una cookie `token` (`httpOnly`, `sameSite=lax` y `secure` en producción).
- La API acepta el token en `Authorization: Bearer <token>` (clientes como Postman) o en la cookie (navegador). Si llegan ambos, se usa el encabezado.
- El payload solo lleva `sub` (id del usuario) y `role`. Nada de contraseñas ni datos personales: un JWT se puede leer sin la llave.
- El token expira según `JWT_EXPIRES_IN` (por defecto `2h`) y la cookie dura exactamente lo mismo. Para probar un token expirado basta con bajar ese valor (p. ej. `10s`) y reiniciar.
- En cada petición protegida se vuelve a leer el usuario de la base de datos: si el token es inválido, expiró o el usuario ya no existe, responde `401`. Un cambio de rol aplica de inmediato.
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
| `GET /api/auth/google` | Inicia el login con Google | Redirige a Google; `503` si faltan las credenciales en el `.env` |
| `GET /api/auth/google/callback` | Termina el login con Google | Crea la sesión y redirige a `/profile` |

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
| Comentar un video | No | Sí | Sí |
| Editar un comentario | No | Propio | Propio |
| Eliminar un comentario | No | Propio | Sí |
| Dar y quitar "me gusta" | No | Propio | Propio |
| Consultar reacciones (listado y detalle) | No | Propio | Sí |
| Editar su perfil | No | Propio | Propio |
| Eliminar una cuenta | No | Propia | Sí |
| Listar todos los usuarios | No | No | Sí |
| Cambiar el rol de un usuario | No | No | Sí |
| Crear, editar y eliminar categorías | No | No | Sí |

### Permisos por endpoint

**Público** = sin sesión; **Sesión** = cualquier usuario con sesión; **Dueño** = quien creó el recurso. Sin sesión, toda ruta que no sea pública responde `401`.

| Endpoint | Quién puede | Si no cumple |
|---|---|---|
| `GET /api/videos`, `GET /api/videos/:id` | Público | — |
| `POST /api/videos` | Sesión con correo verificado | `401`; `403` con `code: EMAIL_NOT_VERIFIED` |
| `PUT` / `PATCH` / `DELETE /api/videos/:id` | Dueño o admin | `403` |
| `GET /api/comments`, `GET /api/comments/:id` | Público | — |
| `POST /api/comments` | Sesión | `401` |
| `PUT` / `PATCH /api/comments/:id` | Dueño (también para el admin) | `403` |
| `DELETE /api/comments/:id` | Dueño o admin | `403` |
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

### Recurso ajeno: 403 o 404

- **Videos, comentarios y usuarios responden `403`**: son contenido público (cualquiera puede verlos), así que ocultar que existen no aporta nada. En `/users/:id` la comparación se hace contra el id de la URL, sin consultar la base de datos.
- **Las reacciones responden `404`**: son datos personales (qué le gustó a cada quien), así que una reacción ajena no revela que existe, ni siquiera al admin al intentar quitarla.

## Vistas

| Ruta | Acceso |
|---|---|
| `/`, `/videos`, `/videos/:id`, `/login`, `/register` | Públicas. Login y registro incluyen el botón **Continuar con Google**. El login muestra avisos al volver de verificar el correo o de restablecer la contraseña. |
| `/forgot-password`, `/reset-password?token=...` | Públicas. Pedir el enlace de recuperación y elegir la contraseña nueva (ver [Recuperar la contraseña desde el navegador](#recuperar-la-contraseña-desde-el-navegador)). |
| `/profile` | Con sesión: perfil, mis videos, formulario para subir video y notificaciones. Sin sesión redirige a `/login`. |
| `/admin` | Solo admin: métricas y usuarios recientes. Sin sesión redirige a `/login`; un usuario normal recibe `403`. |

El navbar muestra la sesión (avatar con el nombre, insignia de notificaciones y menú con perfil, panel de admin si aplica y **Cerrar sesión**). El formulario de subir video, las notificaciones, los comentarios y los "me gusta" de las vistas son por ahora una maqueta visual: la funcionalidad real ya existe en el API y se conectará en las siguientes entregas.

## Colección de peticiones

Archivo: [`docs/api.postman_collection.json`](./docs/api.postman_collection.json) (Postman).

1. Importa el archivo en Postman.
2. La URL base está en la variable de colección **`baseUrl`** (`http://localhost:3000/api`); si cambia el puerto, solo se edita ahí.
3. Ejecuta `npm run seed` antes (las peticiones usan los datos de prueba) y corre la colección **completa y en orden** con *Run collection*.

Cómo maneja la sesión:

- **Login correcto (admin)** guarda el JWT en la variable `{{token}}` con un script, y la colección lo envía como `Bearer` en todas las peticiones que heredan la autenticación.
- La carpeta **Users** inicia sesión con el usuario recién creado (`{{newUserToken}}`) para editar su propio perfil, porque ni el admin puede editar perfiles ajenos.
- La carpeta **08 - Seguridad** usa a María (`{{userToken}}`) y cubre: sin token y token inválido o alterado (`401`), rol sin permiso (`403`), editar y borrar un video ajeno (`403`), comentar mandando un `authorId` ajeno (el autor sale del token), el admin editando un comentario ajeno (`403`) y quitando un like ajeno (`404`). Las peticiones de `401` desactivan las cookies, porque Postman reenvía la cookie `token` del último login.

- **Entrega 3** tiene una carpeta por flujo:
  - **09 - Verificación de correo** (usuario `sin_verificar@videohub.com`): `/auth/me` con `emailVerified`, crear video sin verificar (`403 EMAIL_NOT_VERIFIED`), reenvío, reenvío sin sesión (`401`), token inválido y sin token (`400`), y reenvío con el correo ya verificado (`200` informativo).
  - **10 - Recuperación de contraseña** (usuario `carlos@videohub.com`): solicitud (`200`), correo no registrado con el mismo mensaje (`200`), correo mal formado, token inválido y contraseña que no cumple las reglas (`400`).
  - **11 - Correo del proyecto**: comentar un video ajeno (llega el correo al autor), comentar con HTML (el correo lo muestra escapado) y comentar su propio video (no hay correo).
  - Los casos que necesitan el token real están en las subcarpetas **09.1** y **10.1 · Con el token del correo**: verificar o restablecer (`200`), reutilizar el mismo token (`400`), y en la recuperación, que la contraseña anterior ya no entra (`401`) y la nueva sí (`200`). Para correrlas, copia el valor de `token=` del último correo (Ethereal o Mailtrap) en la variable de colección `verifyToken` o `resetToken` y ejecuta la subcarpeta sola. Si la variable está vacía, esas peticiones se omiten, así que la colección completa sigue pasando sin ellas.

Está organizada por módulo (Auth, Users, Categories, Videos, Comments, Reactions, Seguridad, Verificación, Recuperación y Correo del proyecto) e incluye las peticiones **`ERROR ·`** con los casos de cuerpo inválido, id inexistente, id mal formado, duplicado y ruta inexistente.

## Documentación del API (Swagger)

| Ruta | Qué es |
|---|---|
| [`/docs`](http://localhost:3000/docs) | Swagger UI: todos los endpoints del API agrupados por módulo, con *Try it out* para probarlos |
| [`/docs/openapi.json`](http://localhost:3000/docs/openapi.json) | La especificación OpenAPI 3.0.3 en JSON (se puede importar en Postman o Insomnia) |

Las dos rutas son públicas. Están documentados los 43 endpoints del API (Entregas 1, 2 y 3); las vistas HTML no forman parte del API y no aparecen.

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

## Estructura del proyecto

```
├── src/                         # Código fuente en TypeScript
│   ├── server.ts                # Lee el .env, conecta a MongoDB y arranca el servidor
│   ├── app.ts                   # Configura Express: Handlebars, middlewares, rutas y errores
│   ├── models/                  # Esquemas de Mongoose: User, Category, Video, Comment, Reaction, Token
│   ├── validators/              # Esquemas de Zod para validar body, params y query
│   ├── config/
│   │   ├── logger.ts                # Logger único (pino), log de peticiones e id de petición
│   │   ├── swagger.config.ts        # Documento base de OpenAPI: info, servidores, tags, esquemas, errores y seguridad
│   │   ├── passport.ts              # Estrategia de Google OAuth 2.0
│   │   └── session.ts               # Firma del JWT y cookie de sesión
│   ├── middleware/
│   │   ├── auth.middleware.ts       # requireAuth, allowRoles, optionalAuth, requireAuthView y requireVerifiedEmail
│   │   ├── ownership.middleware.ts  # Propiedad de recursos (dueño o admin) e ignoreBodyFields
│   │   ├── validate.middleware.ts   # Middleware reutilizable de validación
│   │   └── error.middleware.ts      # Manejo central de errores y 404 en JSON
│   ├── controllers/             # Lógica de cada módulo de la API
│   │   ├── view.controller.ts       # Vistas: inicio, listado y detalle de videos
│   │   └── view-auth.controller.ts  # Vistas: login, registro, recuperar contraseña, perfil y panel de admin
│   ├── services/
│   │   └── mail.service.ts          # Envío de correos (Nodemailer) y sus plantillas
│   ├── utils/
│   │   └── token.ts                 # Tokens de un solo uso: generación, hash, consumo y vigencia
│   ├── routes/                  # Rutas de la API (/api) y de las vistas (views.routes.ts)
│   └── seed/seed.ts             # Script de datos de prueba (npm run seed)
├── views/                       # Plantillas Handlebars
│   ├── layouts/                 # Layout base con navegación
│   ├── partials/                # Piezas reutilizables (barra de navegación, tarjeta de video)
│   ├── auth/                    # Login, registro, recuperar y restablecer contraseña
│   ├── user/                    # Perfil de usuario
│   ├── admin/                   # Panel de administración
│   ├── videos/                  # Listado y detalle de videos
│   └── home, error              # Página de inicio y página de error
├── public/                      # Archivos estáticos (estilos)
├── docs/                        # Colección de Postman de la API
├── dist/                        # Código compilado (se genera con npm run build; no se versiona)
├── documentacion.docx           # Documento del proyecto (versión 3)
├── docker-compose.yml           # MongoDB local en Docker
├── .env.example                 # Plantilla de variables de entorno
├── package.json                 # Dependencias y scripts
└── tsconfig.json                # Configuración de TypeScript
```

## Política de borrado

El borrado es **físico**, y las dependencias se eliminan desde el código (sin triggers):

| Al eliminar… | Qué pasa |
|---|---|
| **Video** | Se borra junto con sus comentarios y reacciones. |
| **Usuario** | Se borran sus videos (con los comentarios y reacciones de esos videos), sus comentarios y sus reacciones en videos ajenos. **Si creó categorías responde `409`**: hay que eliminarlas primero. |
| **Categoría** | Si tiene videos responde **`409`**. Si no tiene, se borra. |
| **Comentario** | Se borra. |
| **Reacción** | Se borra y se descuenta `likesCount` del video. |
