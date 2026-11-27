import "dotenv/config";
import path from "node:path";
import swaggerJSDoc from "swagger-jsdoc";
import { SESSION_COOKIE } from "./session.js";

/*
 * Documento base de OpenAPI: lo general (info, servidores, tags, seguridad) y lo que se reutiliza con $ref
 * (esquemas y respuestas de error). Cada endpoint se documenta con un comentario @openapi en src/routes/*.routes.ts.
 */

const port = Number(process.env.PORT) || 3000;
const appUrl = (process.env.APP_URL || `http://localhost:${port}`).replace(/\/+$/, "");

// ---------------------------------------------------------------- Ayudantes para escribir menos

type Props = Record<string, object>;

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const id = { type: "string" as const, pattern: "^[0-9a-fA-F]{24}$", example: "6af4c0e503a61fa7d4c2076d" };
const date = { type: "string" as const, format: "date-time" };
const text = (max: number, example: string, min?: number) => ({ type: "string", maxLength: max, example, ...(min ? { minLength: min } : {}) });
const email = (example: string) => ({ type: "string", format: "email", example });
const password = { type: "string", format: "password", minLength: 8, maxLength: 72, example: "Usuario123!" };
const url = (example: string) => ({ type: "string", description: "URL http o https", example });

// Un modelo como lo responde la API (con _id y fechas)
const model = (props: Props) => ({ type: "object", properties: { _id: id, ...props } });

// Un cuerpo de entrada: los esquemas de zod son estrictos, un campo de más responde 400
const input = (props: Props, required: string[] = []) => ({
  type: "object",
  additionalProperties: false,
  ...(required.length ? { required } : {}),
  properties: props,
});

// Para PATCH: los mismos campos, todos opcionales, al menos uno
const partial = (props: Props) => ({ type: "object", additionalProperties: false, minProperties: 1, properties: props });

// Parámetro de ruta {id}
const idParam = (description: string) => ({ in: "path" as const, name: "id", required: true, description, schema: id });

// Respuesta de error: todas tienen la forma { error: { message, code?, details?, requestId? } }
const error = (description: string, message: string, extra: object = {}) => ({
  description,
  content: { "application/json": { schema: ref("Error"), example: { error: { message, ...extra } } } },
});

// ---------------------------------------------------------------- Campos que se repiten

const userFields = {
  username: text(30, "maria_garcia", 3),
  email: email("maria@videohub.com"),
  description: text(300, "Me encanta la tecnología"),
  profileImage: url(""),
};
const videoFields = {
  title: text(150, "Introducción a MongoDB", 1),
  description: text(2000, "Primeros pasos con MongoDB"),
  videoUrl: url("https://example.com/videos/mongodb.mp4"),
  thumbnailUrl: url("https://example.com/thumbs/mongodb.jpg"),
  categoryId: { ...id, description: "Id de una categoría existente" },
};
const categoryFields = { name: text(50, "Tecnología", 1), description: text(300, "Programación y ciencia") };
const snapshot = { type: "object", properties: { userId: id, username: { type: "string", example: "maria_garcia" } } };
const token = { type: "string", minLength: 1, description: "El valor de `token=` del enlace del correo", example: "3f9a8c1e5b7d2a4f" };

// ---------------------------------------------------------------- Documento

const definition: swaggerJSDoc.OAS3Definition = {
  openapi: "3.0.3",
  info: {
    title: "VideoHub API",
    version: "3.0.0",
    description:
      "Para probar rutas protegidas: ejecuta `POST /auth/login` (por ejemplo `admin@videohub.com` / `Admin123!`), " +
      "copia el `token` y pégalo en **Authorize** sin escribir `Bearer`. Los errores tienen la forma " +
      "`{ error: { message, code?, details?, requestId? } }`.",
  },
  // Las rutas de los comentarios no llevan /api: va aquí
  servers: [{ url: `${appUrl}/api` }],
  tags: [
    { name: "Auth", description: "Registro, sesión, verificación de correo, recuperación de contraseña y Google" },
    { name: "Users" },
    { name: "Videos", description: "Consultar es público; publicar exige correo verificado" },
    { name: "Comments" },
    { name: "Reactions", description: "Me gusta; cada usuario ve solo los suyos" },
    { name: "Categories", description: "Solo el admin las administra" },
    { name: "Notifications", description: "Notificaciones del usuario con sesión; cada quien ve solo las suyas" },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      cookieAuth: { type: "apiKey", in: "cookie", name: SESSION_COOKIE },
    },
    schemas: {
      // Respuestas
      Error: {
        type: "object",
        properties: {
          error: {
            type: "object",
            required: ["message"],
            properties: {
              message: { type: "string", example: "Datos inválidos" },
              code: { type: "string", example: "EMAIL_NOT_VERIFIED" },
              details: { type: "array", items: ref("ErrorDetail") },
              requestId: { type: "string", description: "Igual al encabezado X-Request-Id" },
            },
          },
        },
      },
      ErrorDetail: { type: "object", properties: { field: { type: "string" }, message: { type: "string" } } },
      Message: { type: "object", properties: { message: { type: "string" } } },
      User: model({ ...userFields, emailVerified: { type: "boolean" }, role: { type: "string", enum: ["user", "admin"] }, createdAt: date, updatedAt: date }),
      PublicUser: model({ username: userFields.username, description: userFields.description, profileImage: userFields.profileImage, emailVerified: { type: "boolean" }, role: { type: "string", enum: ["user", "admin"] }, createdAt: date, updatedAt: date }),
      LoginResponse: { type: "object", properties: { token: { type: "string", description: "JWT de la sesión" }, user: ref("User") } },
      VerifyEmailResponse: { type: "object", properties: { message: { type: "string" }, emailVerified: { type: "boolean" } } },
      ResendVerificationResponse: { type: "object", properties: { message: { type: "string" }, emailVerified: { type: "boolean", description: "Solo si ya estaba verificado" } } },
      AuthorSnapshot: snapshot,
      CategorySnapshot: { type: "object", properties: { categoryId: id, name: { type: "string", example: "Tecnología" } } },
      Video: model({
        title: videoFields.title,
        description: videoFields.description,
        author: ref("AuthorSnapshot"),
        category: ref("CategorySnapshot"),
        videoUrl: videoFields.videoUrl,
        thumbnailUrl: videoFields.thumbnailUrl,
        views: { type: "integer", example: 120 },
        likesCount: { type: "integer", example: 8 },
        publishedAt: date,
        updatedAt: date,
        __v: { type: "integer" },
      }),
      VideoViews: { type: "object", required: ["views"], properties: { views: { type: "integer", minimum: 1, example: 1521 } } },
      Pagination: { type: "object", properties: { page: { type: "integer" }, limit: { type: "integer" }, total: { type: "integer" }, pages: { type: "integer" } } },
      VideoList: { type: "object", properties: { data: { type: "array", items: ref("Video") }, pagination: ref("Pagination") } },
      Category: model({ ...categoryFields, createdBy: id, createdAt: date, updatedAt: date, __v: { type: "integer" } }),
      Comment: model({
        video: id,
        author: ref("AuthorSnapshot"),
        parent: { ...id, nullable: true, description: "null en un comentario principal; en una respuesta, el comentario respondido" },
        content: text(1000, "¡Excelente video!"),
        likesCount: { type: "integer", minimum: 0, example: 3 },
        likedByMe: { type: "boolean", description: "Solo en los listados y el detalle: si el usuario con sesión le dio me gusta" },
        createdAt: date,
        updatedAt: date,
        __v: { type: "integer" },
      }),
      CommentThread: {
        allOf: [
          ref("Comment"),
          {
            type: "object",
            properties: { replies: { type: "array", description: "Respuestas, de la más antigua a la más reciente", items: ref("Comment") } },
          },
        ],
      },
      CommentLikeResult: { type: "object", properties: { liked: { type: "boolean" }, likesCount: { type: "integer", minimum: 0 } } },
      CommentDeleteResult: { type: "object", properties: { message: { type: "string", example: "Comentario eliminado correctamente" }, deletedReplies: { type: "integer", minimum: 0, example: 2 } } },
      Notification: model({
        recipient: id,
        type: { type: "string", enum: ["video_comment", "comment_reply", "video_like", "comment_like", "welcome"] },
        actor: { allOf: [ref("AuthorSnapshot")], nullable: true, description: "Quién la generó; null en la bienvenida" },
        video: { ...id, nullable: true },
        comment: { ...id, nullable: true },
        excerpt: { type: "string", description: "Inicio del comentario (hasta 120 caracteres)", example: "¡Excelente video!" },
        read: { type: "boolean" },
        createdAt: date,
        __v: { type: "integer" },
      }),
      NotificationList: {
        type: "object",
        properties: {
          data: { type: "array", items: { allOf: [ref("Notification"), { type: "object", properties: { videoTitle: { type: "string", nullable: true } } }] } },
          pagination: ref("Pagination"),
          unreadCount: { type: "integer", minimum: 0, example: 3 },
        },
      },
      ReadAllResult: { type: "object", properties: { updated: { type: "integer", example: 3 }, unreadCount: { type: "integer", example: 0 } } },
      Reaction: model({ video: id, user: id, type: { type: "string", enum: ["like"] }, createdAt: date, __v: { type: "integer" } }),

      // Cuerpos de entrada (mismas reglas que los validadores de zod)
      RegisterInput: input({ username: userFields.username, email: userFields.email, password }, ["username", "email", "password"]),
      LoginInput: input({ email: email("admin@videohub.com"), password: { type: "string", example: "Admin123!" } }, ["email", "password"]),
      UserCreateInput: input({ ...userFields, password, role: { type: "string", enum: ["user", "admin"], default: "user" } }, ["username", "email", "password"]),
      UserPutInput: input({ ...userFields, password }, ["username", "email"]),
      UserPatchInput: partial({ ...userFields, password }),
      RoleInput: input({ role: { type: "string", enum: ["user", "admin"], example: "admin" } }, ["role"]),
      TokenInput: input({ token }, ["token"]),
      ForgotPasswordInput: input({ email: email("carlos@videohub.com") }, ["email"]),
      ResetPasswordInput: input({ token, password }, ["token", "password"]),
      ChangePasswordInput: input(
        { currentPassword: { type: "string", format: "password", description: "Obligatoria si la cuenta ya tiene contraseña", example: "Usuario123!" }, newPassword: { ...password, example: "NuevaClave456!" } },
        ["newPassword"]
      ),
      VideoInput: input(videoFields, ["title", "videoUrl", "categoryId"]),
      VideoPatchInput: partial(videoFields),
      CategoryInput: input(categoryFields, ["name"]),
      CategoryPatchInput: partial(categoryFields),
      CommentCreateInput: input(
        { video: id, content: text(1000, "¡Excelente video!", 1), parent: { ...id, description: "Opcional: id del comentario principal al que se responde" } },
        ["video", "content"]
      ),
      CommentContentInput: input({ content: text(1000, "Comentario editado", 1) }, ["content"]),
      ReactionInput: input({ video: id, type: { type: "string", enum: ["like"], default: "like" } }, ["video"]),
    },
    parameters: {
      UserId: idParam("Id del usuario"),
      VideoId: idParam("Id del video"),
      CategoryId: idParam("Id de la categoría"),
      CommentId: idParam("Id del comentario"),
      ReactionId: idParam("Id de la reacción"),
      NotificationId: idParam("Id de la notificación"),
    },
    responses: {
      ValidationError: error("Datos inválidos", "Datos inválidos", { details: [{ field: "email", message: "Debe ser un correo válido" }] }),
      Unauthorized: error("Sin sesión o token inválido", "No autenticado: token de sesión no proporcionado"),
      Forbidden: error("Sin permiso para esta acción", "No tienes permiso para realizar esta acción"),
      EmailNotVerified: error("Correo sin verificar", "Verifica tu correo para realizar esta acción", { code: "EMAIL_NOT_VERIFIED" }),
      NotFound: error("No existe", "Recurso no encontrado"),
      Conflict: error("Valor duplicado o recurso en uso", "Ya existe un registro con esos datos"),
      InvalidToken: error("Token inválido, expirado o ya usado", "Token de verificación inválido, expirado o ya utilizado"),
      MethodNotAllowed: error("Las reacciones no se editan", "Las reacciones no se pueden editar; elimínela y cree otra"),
      GoogleNotConfigured: error("Google no está configurado", "El inicio de sesión con Google no está configurado en el servidor"),
    },
  },
};

// Busca los comentarios en .ts (npm run dev) y .js (después del build). glob necesita "/" también en Windows
const routesGlob = path.join(__dirname, "..", "routes", "*.routes.{ts,js}").replace(/\\/g, "/");

export const swaggerSpec = swaggerJSDoc({ definition, apis: [routesGlob] }) as Record<string, unknown>;
