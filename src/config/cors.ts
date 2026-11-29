import type { CorsOptions } from "cors";

/*
 * Orígenes permitidos para el API (y para cualquier otro canal que se sirva desde el mismo servidor),
 * leídos de CORS_ORIGINS: una lista separada por comas, por ejemplo
 *   CORS_ORIGINS=http://localhost:3000,http://localhost:5173
 * Si no se define, solo se permite APP_URL (o http://localhost:3000).
 *
 * Las peticiones sin encabezado Origin (Postman, curl, el propio servidor, la misma página) siempre pasan:
 * CORS es una regla del navegador para páginas de otro origen, no una forma de autenticación.
 */

/** Lista de orígenes permitidos, sin espacios ni "/" final. */
export function allowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const lista = (env.CORS_ORIGINS ?? "").split(",").map((o) => o.trim().replace(/\/+$/, "")).filter(Boolean);
  if (lista.length > 0) return lista;
  return [(env.APP_URL || "http://localhost:3000").replace(/\/+$/, "")];
}

/** ¿Se permite este origen? Sin origen (no es una página de otro sitio) siempre se permite. */
export function isOriginAllowed(origin: string | undefined, origenes: string[] = allowedOrigins()): boolean {
  if (!origin) return true;
  return origenes.includes(origin.replace(/\/+$/, ""));
}

/**
 * Opciones de CORS para Express. credentials: true deja que una página de un origen permitido mande la
 * cookie de sesión. A un origen no permitido simplemente no se le devuelven los encabezados de CORS,
 * así que el navegador bloquea la respuesta (el servidor no responde un error).
 */
export function corsOptions(origenes: string[] = allowedOrigins()): CorsOptions {
  return {
    origin: (origin: string | undefined, callback: (err: Error | null, permitir?: boolean) => void) =>
      callback(null, isOriginAllowed(origin, origenes)),
    credentials: true,
    exposedHeaders: ["X-Request-Id"],
  };
}

/** Opciones de CORS para Socket.IO (los mismos orígenes del .env que el API REST). */
export function socketCorsOptions(origenes: string[] = allowedOrigins()): CorsOptions {
  return {
    ...corsOptions(origenes),
    methods: ["GET", "POST"],
  };
}
