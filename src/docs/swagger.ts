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
