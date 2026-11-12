import swaggerJSDoc from "swagger-jsdoc";

const port = process.env.PORT || 3000;

export const swaggerSpec = swaggerJSDoc({
  definition: {
    openapi: "3.0.3",
    info: {
      title: "VideoHub API",
      version: "1.0.0",
      description: "API REST de VideoHub para publicar, explorar y gestionar contenido audiovisual.",
    },
    servers: [
      {
        url: `http://localhost:${port}/api`,
        description: "Servidor local",
      },
    ],
    components: {
      responses: {
        BadRequest: {
          description: "Datos inválidos",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
        },
        Unauthorized: {
          description: "No autenticado",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
        },
        Forbidden: {
          description: "Sin permisos",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
        },
        NotFound: {
          description: "Recurso no encontrado",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
        },
        Conflict: {
          description: "Conflicto",
          content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
        },
      },
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Token JWT obtenido desde POST /auth/login.",
        },
      },
      schemas: {
        ErrorResponse: {
          type: "object",
          properties: {
            error: {
              type: "object",
              properties: {
                message: { type: "string" },
                code: { type: "string" },
                requestId: { type: "string" },
              },
              required: ["message"],
            },
          },
          required: ["error"],
        },
        CategoryInput: {
          type: "object",
          required: ["name"],
          additionalProperties: false,
          properties: {
            name: { type: "string", minLength: 1, maxLength: 50, example: "Tecnología" },
            description: { type: "string", maxLength: 300, example: "Programación y gadgets" },
          },
        },
        CategoryPatch: {
          type: "object",
          minProperties: 1,
          additionalProperties: false,
          properties: {
            name: { type: "string", minLength: 1, maxLength: 50, example: "Tecnología" },
            description: { type: "string", maxLength: 300, example: "Programación y gadgets" },
          },
        },
        UserInput: {
          type: "object",
          required: ["username", "email", "password"],
          additionalProperties: false,
          properties: {
            username: { type: "string", minLength: 3, maxLength: 30, example: "nuevo_usuario" },
            email: { type: "string", format: "email", example: "nuevo@example.com" },
            password: { type: "string", minLength: 8, maxLength: 72, example: "Password123!" },
            description: { type: "string", maxLength: 300, example: "Creador de contenido" },
            profileImage: { type: "string", format: "uri", example: "https://example.com/avatar.jpg" },
            role: { type: "string", enum: ["user", "admin"], example: "user" },
          },
        },
        UserPut: {
          type: "object",
          required: ["username", "email"],
          additionalProperties: false,
          properties: {
            username: { type: "string", minLength: 3, maxLength: 30, example: "usuario_actualizado" },
            email: { type: "string", format: "email", example: "usuario@example.com" },
            password: { type: "string", minLength: 8, maxLength: 72, example: "NuevaPassword123!" },
            description: { type: "string", maxLength: 300, example: "Descripción actualizada" },
            profileImage: { type: "string", format: "uri", example: "https://example.com/avatar.jpg" },
          },
        },
        UserPatch: {
          type: "object",
          minProperties: 1,
          additionalProperties: false,
          properties: {
            username: { type: "string", minLength: 3, maxLength: 30, example: "usuario_actualizado" },
            email: { type: "string", format: "email", example: "usuario@example.com" },
            password: { type: "string", minLength: 8, maxLength: 72, example: "NuevaPassword123!" },
            description: { type: "string", maxLength: 300, example: "Descripción actualizada" },
            profileImage: { type: "string", format: "uri", example: "https://example.com/avatar.jpg" },
          },
        },
        RoleInput: {
          type: "object",
          required: ["role"],
          additionalProperties: false,
          properties: {
            role: { type: "string", enum: ["user", "admin"], example: "user" },
          },
        },
        VideoInput: {
          type: "object",
          required: ["title", "videoUrl", "categoryId"],
          additionalProperties: false,
          properties: {
            title: { type: "string", minLength: 1, maxLength: 150, example: "Introducción a Node.js" },
            description: { type: "string", maxLength: 2000, example: "Primeros pasos con Express." },
            videoUrl: { type: "string", format: "uri", example: "https://example.com/video.mp4" },
            thumbnailUrl: { type: "string", format: "uri", example: "https://example.com/thumbnail.jpg" },
            categoryId: { type: "string", example: "64b7f0c2a1b2c3d4e5f60718" },
          },
        },
        VideoPatch: {
          type: "object",
          minProperties: 1,
          additionalProperties: false,
          properties: {
            title: { type: "string", minLength: 1, maxLength: 150, example: "Título actualizado" },
            description: { type: "string", maxLength: 2000, example: "Descripción actualizada." },
            videoUrl: { type: "string", format: "uri", example: "https://example.com/video-updated.mp4" },
            thumbnailUrl: { type: "string", format: "uri", example: "https://example.com/thumbnail-updated.jpg" },
            categoryId: { type: "string", example: "64b7f0c2a1b2c3d4e5f60718" },
          },
        },
        CommentInput: {
          type: "object",
          required: ["video", "content"],
          additionalProperties: false,
          properties: {
            video: { type: "string", example: "64b7f0c2a1b2c3d4e5f60720" },
            content: { type: "string", minLength: 1, maxLength: 1000, example: "Excelente video." },
          },
        },
        CommentUpdate: {
          type: "object",
          required: ["content"],
          additionalProperties: false,
          properties: {
            content: { type: "string", minLength: 1, maxLength: 1000, example: "Comentario actualizado." },
          },
        },
        ReactionInput: {
          type: "object",
          required: ["video"],
          additionalProperties: false,
          properties: {
            video: { type: "string", example: "64b7f0c2a1b2c3d4e5f60720" },
            type: { type: "string", enum: ["like"], default: "like", example: "like" },
          },
        },
        User: {
          type: "object",
          properties: {
            _id: { type: "string", example: "64b7f0c2a1b2c3d4e5f60718" },
            username: { type: "string", example: "maria_garcia" },
            email: { type: "string", format: "email", example: "maria@videohub.com" },
            emailVerified: { type: "boolean", example: true },
            role: { type: "string", enum: ["user", "admin"], example: "user" },
            description: { type: "string", example: "Creadora de contenido" },
            profileImage: { type: "string", format: "uri", example: "https://example.com/avatar.jpg" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        AuthResponse: {
          type: "object",
          properties: {
            token: { type: "string", example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." },
            user: { $ref: "#/components/schemas/User" },
          },
          required: ["token", "user"],
        },
        Category: {
          type: "object",
          properties: {
            _id: { type: "string", example: "64b7f0c2a1b2c3d4e5f60718" },
            name: { type: "string", example: "Tecnología" },
            description: { type: "string", example: "Programación y gadgets" },
            createdBy: { type: "string", example: "64b7f0c2a1b2c3d4e5f60719" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        Video: {
          type: "object",
          properties: {
            _id: { type: "string", example: "64b7f0c2a1b2c3d4e5f60720" },
            title: { type: "string", example: "Introducción a Node.js" },
            description: { type: "string", example: "Primeros pasos con Express." },
            author: { type: "object" },
            category: { type: "object" },
            videoUrl: { type: "string", format: "uri" },
            thumbnailUrl: { type: "string", format: "uri" },
            views: { type: "integer", minimum: 0 },
            likesCount: { type: "integer", minimum: 0 },
            publishedAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        Comment: {
          type: "object",
          properties: {
            _id: { type: "string" },
            video: { type: "string" },
            author: { type: "object" },
            content: { type: "string", maxLength: 1000 },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        Reaction: {
          type: "object",
          properties: {
            _id: { type: "string" },
            video: { type: "string" },
            user: { type: "string" },
            type: { type: "string", enum: ["like"] },
            createdAt: { type: "string", format: "date-time" },
          },
        },
      },
    },
    tags: [
      { name: "Auth", description: "Registro, autenticación y recuperación de cuenta." },
      { name: "Users", description: "Usuarios y perfiles." },
      { name: "Categories", description: "Categorías de videos." },
      { name: "Videos", description: "Publicación y consulta de videos." },
      { name: "Comments", description: "Comentarios de videos." },
      { name: "Reactions", description: "Reacciones y likes." },
    ],
  },
  apis: [
    `${process.cwd()}/src/routes/*.ts`,
    `${process.cwd()}/dist/routes/*.js`,
  ],
});
