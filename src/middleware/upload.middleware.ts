import type { Request, Response, NextFunction } from "express";
import multer from "multer";
import { REGLAS_ARCHIVO, CAMPO_ARCHIVO, type TipoArchivo } from "../config/files.js";

/*
 * Recibe un archivo por multipart/form-data con multer, en memoria (la memoryStorage), asi se valida antes de
 * mandarlo a la nube y nunca se escribe en el disco del servidor.
 * El tamaño maximo depende del tipo (:tipo en la URL, ya validado). Si se excede, multer lanza
 * LIMIT_FILE_SIZE y el middleware de errores lo traduce a 413 FILE_TOO_LARGE.
 */

const subidas: Record<TipoArchivo, multer.Multer> = {
  video: multer({ storage: multer.memoryStorage(), limits: { fileSize: REGLAS_ARCHIVO.video.maxBytes, files: 1 } }),
  thumbnail: multer({ storage: multer.memoryStorage(), limits: { fileSize: REGLAS_ARCHIVO.thumbnail.maxBytes, files: 1 } }),
};

export function recibirArchivo(req: Request, res: Response, next: NextFunction): void {
  const tipo = req.params.tipo as TipoArchivo;
  subidas[tipo].single(CAMPO_ARCHIVO)(req, res, next);
}
