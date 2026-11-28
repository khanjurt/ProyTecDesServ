import type { CorsOptions } from "cors";

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, "");
}

/**
 * Devuelve la lista de orígenes permitidos desde la variable de entorno CORS_ORIGINS
 * (separados por coma). Si no está definida, permite APP_URL o http://localhost:<PORT>.
 */
export function getAllowedOrigins(): string[] {
  const raw = process.env.CORS_ORIGINS;
  if (raw && raw.trim()) {
    return raw
      .split(",")
      .map(normalizeOrigin)
      .filter(Boolean);
  }

  const fallback = process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`;
  return [normalizeOrigin(fallback)];
}

/**
 * Verifica si el encabezado Origin está permitido.
 * Peticiones sin Origin (mismo origen, curl, Postman, clientes CLI) se permiten.
 */
export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  const allowed = getAllowedOrigins();
  if (allowed.includes("*")) return true;
  return allowed.includes(normalizeOrigin(origin));
}

const originCallback: NonNullable<CorsOptions["origin"]> = (origin, callback) => {
  callback(null, isOriginAllowed(origin));
};

/** Configuración CORS para la API REST (Express). */
export const corsOptions: CorsOptions = {
  origin: originCallback,
  credentials: true,
  exposedHeaders: ["X-Request-Id"],
};

/** Configuración CORS para Socket.IO (los mismos orígenes del .env). */
export const socketCorsOptions: CorsOptions = {
  origin: originCallback,
  credentials: true,
  methods: ["GET", "POST"],
};
