import "dotenv/config";
import path from "path";
import express from "express";
import cors from "cors";
import { corsOptions } from "./config/cors.js";
import cookieParser from "cookie-parser";
import passport from "passport";
import { engine } from "express-handlebars";
import healthRoutes from "./routes/health.routes.js";
import apiRoutes from "./routes/index.js";
import viewRoutes from "./routes/views.routes.js";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";
import { configurePassport } from "./config/passport.js";
import { optionalAuth } from "./middleware/auth.middleware.js";
import { httpLogger, bindRequestContext } from "./config/logger.js";
import { authLinks, notificationBadge } from "./middleware/view-locals.middleware.js";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger.config.js";
import { usaAlmacenamientoLocal, CARPETA_LOCAL } from "./services/storage.service.js";
import { REGLAS_ARCHIVO } from "./config/files.js";

const app = express();

const rootDir = path.resolve(__dirname, "..");

// Inicializar estrategias de Passport (Google OAuth 2.0)
configurePassport();

app.engine(
  "handlebars",
  engine({
    helpers: {
      fecha: (value: unknown) => {
        const date = value instanceof Date ? value : new Date(String(value));

        if (Number.isNaN(date.getTime())) {
          return "Fecha no disponible";
        }

        return new Intl.DateTimeFormat("es-MX", {
          dateStyle: "medium",
        }).format(date);
      },
      igual: (a: unknown, b: unknown) => String(a) === String(b),
      // {{#if (o a b)}}: verdadero si alguno de los dos tiene valor
      o: (a: unknown, b: unknown) => Boolean(a) || Boolean(b),
      // "1 notificación sin leer" / "3 notificaciones sin leer"
      plural: (n: unknown, singular: unknown, plural: unknown) => `${Number(n)} ${Number(n) === 1 ? singular : plural}`,
    },
  }),
);
app.set("view engine", "handlebars");
// Tamaños maximos de archivo para los textos de ayuda de los formularios (vienen de src/config/files.ts)
app.locals.limites = { video: REGLAS_ARCHIVO.video.maxMb, thumbnail: REGLAS_ARCHIVO.thumbnail.maxMb };
app.set("views", path.join(rootDir, "views"));

// Detras del proxy de Render (HTTPS) Express debe confiar en el primer proxy para saber que la petición fue
// HTTPS  y cuál es la IP real. TRUST_PROXY=1 para producción; en local no hace falta.
app.set("trust proxy", Number(process.env.TRUST_PROXY) || 0);

// Health checks antes que todo lo demas, responde rapido y no dependen de la sesion
app.use("/health", healthRoutes);

// Primero va el log de peticiones, se le asigna el id (X-Request-Id) y registra una linea al terminar cada peticion
app.use(httpLogger);
app.use(bindRequestContext);

// Enlaces de login y registro con regreso a la página actual. Va antes que todo lo demás para que también
// las páginas de error tengan el navbar completo.
app.use(authLinks);

// Orígenes permitidos desde CORS_ORIGINS (ver src/config/cors.ts)
app.use(cors(corsOptions()));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(passport.initialize());
app.use(express.static(path.join(rootDir, "public")));

// Solo en modo local (STORAGE_DRIVER=local) los archivos subidos se sirven desde la carpeta uploads/.
// En la nube nunca se usa: los archivos se entregan con URLs firmadas (ver storage.service).
if (usaAlmacenamientoLocal()) {
  app.use("/uploads", express.static(CARPETA_LOCAL));
}

// optionalAuth permite que las vistas y layout reconozcan si el usuario tiene sesión activa
app.use(optionalAuth);
// Conteo de notificaciones sin leer para la insignia del navbar (solo en las páginas)
app.use(notificationBadge);

app.get("/docs/openapi.json", (_req, res) => {
  res.json(swaggerSpec);
});
app.use(
  "/docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customSiteTitle: "VideoHub API",
    swaggerOptions: { persistAuthorization: true },
  }),
);

app.use("/api", apiRoutes);
app.use("/", viewRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
