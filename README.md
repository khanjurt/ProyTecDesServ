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
git checkout entrega-1
```

`entrega-1` es la etiqueta del commit de `main` que corresponde a esta entrega.

### 2. Instalar dependencias y crear el `.env`

```bash
npm ci
cp .env.example .env        # en Windows: copy .env.example .env
```

No hay que modificar nada en el `.env`: ya apunta a la base de datos local del siguiente paso.

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `PORT` | Puerto del servidor | `3000` |
| `MONGODB_URI` | Conexión a MongoDB | `mongodb://127.0.0.1:27017/videohub` |
| `JWT_SECRET` | Secreto para firmar tokens | Define un valor largo y aleatorio |
| `JWT_EXPIRES_IN` | Vigencia del token | `2h` |
| `GOOGLE_CLIENT_ID` | Client ID de Google OAuth | Credencial de tu proyecto |
| `GOOGLE_CLIENT_SECRET` | Client secret de Google OAuth | Credencial de tu proyecto |
| `GOOGLE_CALLBACK_URL` | Callback registrado en Google | `http://localhost:3000/api/auth/google/callback` |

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

| Rol | Correo | Contraseña |
|---|---|---|
| admin | `admin@videohub.com` | `Admin123!` |
| user | `maria@videohub.com` (también `carlos`, `ana`, `luis` y `sofia` @videohub.com) | `Usuario123!` |

### 5. Compilar y arrancar el servidor

```bash
npm run build && npm start
```

- Vistas: <http://localhost:3000>
- API: <http://localhost:3000/api>

Si no puede conectarse a MongoDB, el servidor muestra un mensaje claro y termina el proceso.

## Autenticación, proveedor externo y permisos

### Mecanismo de sesión

VideoHub utiliza **JWT** como mecanismo de sesión. El token:

- Se genera después de iniciar sesión con correo y contraseña o con Google.
- Contiene únicamente el id del usuario (`sub`) y su rol (`role`).
- Expira según `JWT_EXPIRES_IN`, configurado por defecto en `2h`.
- Se almacena en una cookie `httpOnly` llamada `token`.
- También se devuelve en `POST /api/auth/login` para clientes que utilicen `Authorization: Bearer <token>`.
- Usa `secure: true` automáticamente en producción y `sameSite: "lax"`.

Las rutas protegidas validan la cookie o el encabezado `Authorization`. Si falta el token, es inválido, expiró o el usuario ya no existe, responden `401 Unauthorized`. `POST /api/auth/logout` elimina la cookie de sesión.

### Login con Google

El proveedor externo utilizado es **Google OAuth 2.0**, mediante `passport-google-oauth20`. El flujo utiliza:

```text
GET /api/auth/google
GET /api/auth/google/callback
```

Para configurarlo:

1. Accede a [Google Cloud Console](https://console.cloud.google.com/).
2. Crea o selecciona un proyecto.
3. Configura la pantalla de consentimiento OAuth.
4. Crea un cliente OAuth 2.0 de tipo **Aplicación web**.
5. Agrega esta URI en **Authorized redirect URIs**:

   ```text
   http://localhost:3000/api/auth/google/callback
   ```

6. Copia las credenciales en `.env`:

   ```env
   GOOGLE_CLIENT_ID=tu-client-id
   GOOGLE_CLIENT_SECRET=tu-client-secret
   GOOGLE_CALLBACK_URL=http://localhost:3000/api/auth/google/callback
   ```

7. Reinicia el servidor y abre `/login`.
8. Selecciona **Iniciar sesión con Google**.

Si falta alguna de las tres variables, Google OAuth queda deshabilitado y sus endpoints responden `503`. Cuando Google devuelve un correo verificado, el sistema vincula la cuenta existente por correo o crea un usuario nuevo con rol `user` y sin contraseña local. El usuario autenticado con Google recibe la misma cookie JWT y los mismos permisos que uno autenticado con contraseña.

### Usuarios de prueba

El comando `npm run seed` crea las siguientes cuentas:

| Rol | Correo | Contraseña |
|---|---|---|
| `admin` | `admin@videohub.com` | `Admin123!` |
| `user` | `maria@videohub.com` | `Usuario123!` |
| `user` | `carlos@videohub.com` | `Usuario123!` |
| `user` | `ana@videohub.com` | `Usuario123!` |
| `user` | `luis@videohub.com` | `Usuario123!` |
| `user` | `sofia@videohub.com` | `Usuario123!` |

Estas credenciales son únicamente para desarrollo local.

### Matriz de permisos

`Público` no requiere sesión. `Sesión` requiere un JWT válido. `Dueño` significa el propietario del recurso. `Admin` significa un usuario con rol `admin`.

| Endpoint | Público | Sesión | Dueño | Admin |
|---|---:|---:|---:|---:|
| `POST /api/auth/register` | Sí | - | - | - |
| `POST /api/auth/login` | Sí | - | - | - |
| `GET /api/auth/google` y callback | Sí, configurado | - | - | - |
| `GET /api/auth/me` y `POST /api/auth/logout` | No | Sí | - | Sí |
| `GET /api/users` y `POST /api/users` | No | - | - | Sí |
| `GET /api/users/:id` y `/videos` | Sí | - | - | - |
| `PUT/PATCH /api/users/:id` | No | - | Sí | - |
| `DELETE /api/users/:id` | No | - | Sí | Sí |
| `PATCH /api/users/:id/role` | No | - | - | Sí |
| `GET /api/videos` y `GET /api/videos/:id` | Sí | - | - | - |
| `POST /api/videos` | No | Sí | - | Sí |
| `PUT/PATCH/DELETE /api/videos/:id` | No | - | Sí | Sí |
| `GET /api/comments` y `GET /api/comments/:id` | Sí | - | - | - |
| `POST /api/comments` | No | Sí | - | Sí |
| `PUT/PATCH /api/comments/:id` | No | - | Sí | - |
| `DELETE /api/comments/:id` | No | - | Sí | Sí |
| `GET /api/reactions` y `POST /api/reactions` | No | Sí | - | Sí |
| `GET /api/reactions/:id` | No | - | Sí | Sí |
| `DELETE /api/reactions/:id` | No | - | Sí | - |
| `GET /api/categories` y `GET /api/categories/:id` | Sí | - | - | - |
| `POST/PUT/PATCH/DELETE /api/categories` | No | - | - | Sí |

Las reacciones no se editan: sus endpoints `PUT/PATCH` responden `405`. Los campos `authorId`, `user` y `createdBy` enviados por el cliente se ignoran; el servidor determina la propiedad usando la sesión autenticada. Los videos y comentarios ajenos responden `403`; las reacciones ajenas responden `404` para no revelar su existencia.

## Colección de peticiones

Archivo: [`docs/api.postman_collection.json`](./docs/api.postman_collection.json) (Postman).

1. Importa el archivo en Postman.
2. La URL base está en la variable de colección **`baseUrl`** (`http://localhost:3000/api`); si cambia el puerto, solo se edita ahí.
3. Ejecuta `npm run seed` antes (algunas peticiones usan los datos de prueba) y corre las carpetas en orden, o usa *Run collection*.

Está organizada por módulo (Auth, Users, Categories, Videos, Comments, Reactions) e incluye las peticiones **`ERROR ·`** con los casos de cuerpo inválido, id inexistente, id mal formado, duplicado y ruta inexistente.

## Estructura del proyecto

```
├── src/                         # Código fuente en TypeScript
│   ├── server.ts                # Lee el .env, conecta a MongoDB y arranca el servidor
│   ├── app.ts                   # Configura Express: Handlebars, middlewares, rutas y errores
│   ├── models/                  # Esquemas de Mongoose: User, Category, Video, Comment, Reaction
│   ├── validators/              # Esquemas de Zod para validar body, params y query
│   ├── middleware/
│   │   ├── validate.middleware.ts   # Middleware reutilizable de validación
│   │   └── error.middleware.ts      # Manejo central de errores y 404 en JSON
│   ├── controllers/             # Lógica de cada módulo de la API
│   │   ├── view.controller.ts       # Vistas: inicio, listado y detalle de videos
│   │   └── view-auth.controller.ts  # Vistas: login, registro y perfil
│   ├── routes/                  # Rutas de la API (/api) y de las vistas (views.routes.ts)
│   └── seed/seed.ts             # Script de datos de prueba (npm run seed)
├── views/                       # Plantillas Handlebars
│   ├── layouts/                 # Layout base con navegación
│   ├── partials/                # Piezas reutilizables (barra de navegación, tarjeta de video)
│   ├── auth/                    # Formularios de login y registro
│   ├── user/                    # Perfil de usuario
│   ├── videos/                  # Listado y detalle de videos
│   └── home, error              # Página de inicio y página de error
├── public/                      # Archivos estáticos (estilos)
├── docs/                        # Colección de Postman de la API
├── dist/                        # Código compilado (se genera con npm run build; no se versiona)
├── documentacion.docx           # Documento del proyecto (versión 2)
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
