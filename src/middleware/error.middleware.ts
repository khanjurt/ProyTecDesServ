import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { getLogger, getRequestId, sanitizeUrl } from '../config/logger.js';

export interface ErrorDetail {
  field: string;
  message: string;
}

export class AppError extends Error {
  status: number;
  details?: ErrorDetail[];
  code?: string;

  constructor(status: number, message: string, details?: ErrorDetail[], code?: string) {
    super(message);
    this.status = status;
    this.details = details;
    this.code = code;
  }

  // body referencia a un recurso que no existe
  static invalidReference(field: string, message: string) {
    return new AppError(400, "Datos inválidos", [{ field, message }]);
  }
}


 // Campos que causaron un error de índice único de MongoDB (código 11000), o null si el error es otro.
 // Lo usa este middleware para responder 409 y las vistas para poner el mensaje junto al campo repetido.
 
export function duplicateKeyFields(err: any): string[] | null {
  if (err?.code !== 11000) return null;
  return Object.keys(err.keyPattern ?? err.keyValue ?? {});
}

// Rutas que no existen 
export function notFoundHandler(_req: Request, _res: Response, next: NextFunction) {
  next(new AppError(404, "La ruta solicitada no existe"));
}

export function errorHandler(err: any, req: Request, res: Response, _next: NextFunction) {
  let status = 500;
  let message = "Error interno del servidor";
  let details: ErrorDetail[] | undefined;
  let code: string | undefined;

  if (err instanceof AppError) {
    ({ status, message, details, code } = err);
  } else if (duplicateKeyFields(err)) {
    // Duplicado en un índice único de MongoDB
    const fields = duplicateKeyFields(err) ?? [];
    status = 409;
    message = "Ya existe un registro con esos datos";
    details = fields.map((field) => ({ field, message: "Valor duplicado" }));
  } else if (err?.name === "CastError") {
    // Id o valor con formato inválido
    status = 400;
    message = "Datos inválidos";
    details = [{ field: String(err.path ?? "id"), message: "Formato inválido" }];
  } else if (err?.name === "ValidationError" && err.errors) {
    // Falla en las validaciones del esquema de Mongoose
    status = 400;
    message = "Datos inválidos";
    details = Object.keys(err.errors).map((field) => ({ field, message: String(err.errors[field].message) }));
  } else if (err instanceof multer.MulterError) {
    // Errores de multer al recibir el archivo (la de subidas multipart/form-data)
    if (err.code === "LIMIT_FILE_SIZE") {
      status = 413;
      message = "El archivo excede el tamaño máximo permitido";
      code = "FILE_TOO_LARGE";
    } else {
      // LIMIT_UNEXPECTED_FILE (cuando hay otro nombre de campo o más de un archivo), LIMIT_FILE_COUNT, etc.
      status = 400;
      message = 'Envía un solo archivo en el campo "file"';
      code = "FILE_REQUIRED";
    }
  } else if (err?.type === "entity.parse.failed") {
    // JSON mal formado en el body
    status = 400;
    message = "El cuerpo de la petición no es un JSON válido";
  } else if (err?.type === "entity.too.large") {
    status = 413;
    message = "El cuerpo de la petición es demasiado grande";
  }

  // Todo error queda en el log con el id de la petición.
  const log = getLogger();
  const context = { status, method: req.method, url: sanitizeUrl(req.originalUrl) };
  if (status >= 500) {
    log.error({ ...context, err }, `Error no controlado: ${err?.message ?? message}`);
  } else {
    log.warn({ ...context, ...(code ? { code } : {}), ...(details?.length ? { details } : {}) }, message);
  }

  const requestId = getRequestId();

  if (!req.originalUrl.startsWith("/api") && req.accepts(["json", "html"]) === "html") {
    res.status(status).render("error", { title: `Error ${status}`, status, message, requestId });
    return;
  }

  res.status(status).json({
    error: {
      message,
      ...(code ? { code } : {}),
      ...(details?.length ? { details } : {}),
      ...(requestId ? { requestId } : {}),
    },
  });
}
