import "dotenv/config";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { NextFunction, Request, Response } from "express";
import pino from "pino";
import type { LevelWithSilent, Logger, LoggerOptions } from "pino";
import { pinoHttp } from "pino-http";

/*
 * Logger unico del proyecto.
 * - logger: para eventos fuera de una peticion (arranque, base de datos).
 * - getLogger(): para controladores y servicios; agrega el reqId de la peticion.
 * - Produccion: JSON. Desarrollo: formato legible con pino-pretty.
 */

const isProduction = process.env.NODE_ENV === "production";

export const REDACTED = "[REDACTADO]";

// Nivel - LOG_LEVEL

const VALID_LEVELS: readonly LevelWithSilent[] = ["fatal", "error", "warn", "info", "debug", "trace", "silent"];
const defaultLevel: LevelWithSilent = isProduction ? "info" : "debug";
const requestedLevel = process.env.LOG_LEVEL?.trim().toLowerCase();
const levelIsValid = !requestedLevel || (VALID_LEVELS as readonly string[]).includes(requestedLevel);
const level: LevelWithSilent = requestedLevel && levelIsValid ? (requestedLevel as LevelWithSilent) : defaultLevel;

// Redaccion de datos sensibles

// Campos que nunca deben salir en el log. Los enlaces y el cuerpo de los correos llevan el token.
const SENSITIVE_KEYS = [
  "password",
  "newPassword",
  "currentPassword",
  "confirmPassword",
  "passwordHash",
  "pass",
  "token",
  "rawToken",
  "accessToken",
  "refreshToken",
  "idToken",
  "apiKey",
  "groqApiKey",
  "x-api-key",
  "secret",
  "authorization",
  "cookie",
  "link",
  "verifyUrl",
  "resetUrl",
  "html",
  "text",
];

// Rutas donde se buscan esos campos (pino necesita la ruta completa)
const PATH_PREFIXES = ["", "*.", "req.body.", "req.headers.", "req.query.", "res.headers."];

const redactPaths = Array.from(
  new Set([
    ...PATH_PREFIXES.flatMap((prefix) => SENSITIVE_KEYS.map((key) => `${prefix}${key}`)),
    'res.headers["set-cookie"]',
    'headers["set-cookie"]',
  ])
);

// Parametros de query que se ocultan en las URLs del log (enlaces de verificacion, de restablecimiento y el "code" de OAuth de Google).
const SENSITIVE_QUERY_PARAMS = /([?&](?:token|code|password|access_token|id_token|api_key|apikey)=)[^&#]*/gi;

/** Oculta los tokens de la URL: ?token=abc -> ?token=[REDACTADO] */
export function sanitizeUrl(url: string | undefined): string {
  if (!url) return "";
  return url.replace(SENSITIVE_QUERY_PARAMS, `$1${REDACTED}`);
}

// Oculta parte del correo: maria@videohub.com -> ma***@videohub.com 
export function maskEmail(email: string | null | undefined): string {
  if (!email) return "";
  const [local, domain] = email.split("@");
  if (!local || !domain) return REDACTED;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

// Logger base---------------------------------------------------------------------------

function prettyTransport(): LoggerOptions["transport"] | undefined {
  if (isProduction) return undefined;
  try {
    // Si pino-pretty no esta instalado, se usa JSON
    require.resolve("pino-pretty");
  } catch {
    return undefined;
  }
  return {
    target: "pino-pretty",
    options: {
      colorize: true,
      translateTime: "SYS:HH:MM:ss.l",
      ignore: "pid,hostname,app,req,res,durationMs,reqId,module",
      messageFormat: "{if reqId}[{reqId}] {end}{if module}({module}) {end}{msg}",
    },
  };
}

const baseOptions: LoggerOptions = {
  level,
  base: { app: "videohub" },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: { paths: redactPaths, censor: REDACTED },
  // En JSON el nivel sale como texto ("info", "error") en lugar de numero
  ...(isProduction ? { formatters: { level: (label: string) => ({ level: label }) } } : {}),
};

const transport = prettyTransport();

export const logger: Logger = pino(transport ? { ...baseOptions, transport } : baseOptions);

if (!levelIsValid) {
  logger.warn({ LOG_LEVEL: requestedLevel, used: level }, `LOG_LEVEL no es válido; se usa "${level}"`);
}

// Contexto de la peticion (id de peticion disponible en todo el codigo)

interface RequestContext {
  requestId: string;
  log: Logger;
}
 
const requestContext = new AsyncLocalStorage<RequestContext>();

// Logger de la peticion en curso (con reqId). getLogger("mail") agrega module: "mail". 
export function getLogger(module?: string): Logger {
  const current = requestContext.getStore()?.log ?? logger;
  return module ? current.child({ module }) : current;
}

// Id de la peticion en curso, o undefined fuera de una peticion.
export function getRequestId(): string | undefined {
  return requestContext.getStore()?.requestId;
}

// Middleware de peticiones

// Solo se acepta un X-Request-Id con caracteres seguros
const VALID_REQUEST_ID = /^[A-Za-z0-9._:-]{1,128}$/;
// Los recursos estáticos de Swagger UI se registran en debug para no llenar el log.
const STATIC_ASSET = /^\/(?:css|js|img|images|fonts)\/|^\/favicon\.ico|^\/docs\/.+\.(?:css|js|png|map)$/;

function genReqId(req: IncomingMessage, res: ServerResponse): string {
  const header = req.headers["x-request-id"];
  const incoming = Array.isArray(header) ? header[0] : header;
  const id = incoming && VALID_REQUEST_ID.test(incoming) ? incoming : randomUUID();
  res.setHeader("X-Request-Id", id);
  return id;
}

// Express guarda la ruta completa en originalUrl
function fullUrl(req: IncomingMessage): string {
  return sanitizeUrl((req as Partial<Request>).originalUrl ?? req.url);
}


// Una linea por peticion: metodo, ruta, codigo y duracion en ms, Va antes que cualquier otro middleware para que todas las peticiones tengan id.

export const httpLogger = pinoHttp({
  logger,
  genReqId,
  // req.log solo agrega reqId a cada linea
  quietReqLogger: true,
  customAttributeKeys: { reqId: "reqId", responseTime: "durationMs" },
  serializers: {
    // No se serializan headers ni query, ahi viajan Authorization, cookies y tokens
    req: (req: { method?: string; raw: IncomingMessage }) => ({
      method: req.method,
      url: fullUrl(req.raw),
    }),
    res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
  },
  customLogLevel: (req: IncomingMessage, res: ServerResponse, err?: Error): LevelWithSilent => {
    if (err || res.statusCode >= 500) return "error";
    if (STATIC_ASSET.test(req.url ?? "")) return "debug";
    return "info";
  },
  customSuccessMessage: (req: IncomingMessage, res: ServerResponse, responseTime: number) =>
    `${req.method} ${fullUrl(req)} ${res.statusCode} ${Math.round(responseTime)} ms`,
  customErrorMessage: (req: IncomingMessage, res: ServerResponse, err: Error) =>
    `${req.method} ${fullUrl(req)} ${res.statusCode} - ${err.message}`,
});

// Guarda el id y el logger de la petición para getLogger(). Va después de httpLogger.
export function bindRequestContext(req: Request, _res: Response, next: NextFunction): void {
  const { id, log } = req as Request & { id?: unknown; log?: Logger };
  requestContext.run({ requestId: String(id ?? randomUUID()), log: log ?? logger }, next);
}
