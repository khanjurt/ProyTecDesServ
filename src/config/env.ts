/*
 * Validacion de la configuracion al iniciar.
 * Si falta una variable obligatoria, el API no arranca y el log dice CUAL falta, es decir nunca da su valor
 *
 * - Siempre: MONGODB_URI y JWT_SECRET.
 * - En produccion (NODE_ENV=production) tambien las de los servicios externos, en desarrollo
 *   el proyecto funciona sin ellas (correo de prueba en Ethereal, archivos en carpeta local, etc)
 */

const SIEMPRE = ["MONGODB_URI", "JWT_SECRET"];

const EN_PRODUCCION = [
  "APP_URL",
  "CORS_ORIGINS",
  // Almacenamiento (Cloudflare R2)
  "S3_ENDPOINT",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  // Correo (SendGrid por SMTP)
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "EMAIL_FROM",
  // Servicio de terceros (Groq Whisper)
  "GROQ_API_KEY",
  // Login con Google
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_CALLBACK_URL",
];

export function esProduccion(): boolean {
  return process.env.NODE_ENV === "production";
}

// Devuelve la lista de errores de configuracion (vacia si todo esta bien). 
export function erroresDeConfiguracion(env: NodeJS.ProcessEnv = process.env): string[] {
  const produccion = env.NODE_ENV === "production";
  const obligatorias = produccion ? [...SIEMPRE, ...EN_PRODUCCION] : SIEMPRE;

  const errores = obligatorias.filter((nombre) => !env[nombre]?.trim()).map((nombre) => `Falta la variable ${nombre}`);

  // En produccion el secreto del JWT debe ser largo y los archivos no pueden quedar en el disco del servidor
  if (produccion && env.JWT_SECRET && env.JWT_SECRET.length < 32) {
    errores.push("JWT_SECRET debe tener al menos 32 caracteres en producción");
  }
  if (produccion && env.STORAGE_DRIVER === "local") {
    errores.push("STORAGE_DRIVER=local no se permite en producción (usa cloud)");
  }
  return errores;
}
