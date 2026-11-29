import { randomUUID } from "node:crypto";
import { VideoModel, urlDeArchivo, type IVideoFile } from "../models/Video.model.js";
import { AppError } from "../middleware/error.middleware.js";
import { REGLAS_ARCHIVO, CAMPO_ARCHIVO, type TipoArchivo } from "../config/files.js";
import { detectarTipo } from "../utils/file-type.js";
import { guardarArchivo, obtenerUrl, eliminarArchivo } from "./storage.service.js";
import { getLogger } from "../config/logger.js";


// Archivos de un video: el archivo del video y su miniatura. Cada video tiene como máximo uno de cada tipo,
// asi que subir uno nuevo reemplaza al anterior. Los permisos (autor o admin) se revisan antes, en las rutas.

// Campo del modelo donde se guarda cada tipo de archivo
const CAMPOS = { video: "videoFile", thumbnail: "thumbnailFile" } as const;

// Carpeta dentro del bucket
const CARPETAS = { video: "videos", thumbnail: "thumbnails" } as const;

/** Metadatos del archivo con su URL, como se responden al cliente. */
function conUrl(videoId: unknown, tipo: TipoArchivo, archivo: IVideoFile) {
  return { ...archivo, url: urlDeArchivo(videoId, tipo) };
}

/**
 * Sube (o reemplaza) un archivo del video.
 * 1. Revisa que venga el archivo y que su contenido sea de un tipo permitido (no se confia en la extension).
 * 2. Lo guarda con un nombre generado por el servidor: <carpeta>/<uuid>.<ext>.
 * 3. Guarda los metadatos en el video y, si habia uno anterior, lo borra del almacenamiento.
 */
export async function subirArchivo(
  videoId: string,
  tipo: TipoArchivo,
  archivo: Express.Multer.File | undefined,
  usuario: { _id: unknown }
) {
  if (!archivo) {
    throw new AppError(400, `Falta el archivo: envíalo por multipart/form-data en el campo "${CAMPO_ARCHIVO}"`, undefined, "FILE_REQUIRED");
  }

  const regla = REGLAS_ARCHIVO[tipo];
  const detectado = detectarTipo(archivo.buffer);
  if (!detectado || !regla.tipos.includes(detectado.mime)) {
    throw new AppError(
      422,
      `Tipo de archivo no permitido. Para ${tipo} se aceptan: ${regla.tipos.join(", ")}`,
      undefined,
      "INVALID_FILE_TYPE"
    );
  }

  const video = await VideoModel.findById(videoId);
  if (!video) throw new AppError(404, "Video no encontrado");
  const anterior = video[CAMPOS[tipo]];

  const nuevo: IVideoFile = {
    key: `${CARPETAS[tipo]}/${randomUUID()}.${detectado.ext}`,
    originalName: archivo.originalname,
    mimeType: detectado.mime,
    size: archivo.size,
    owner: usuario._id as IVideoFile["owner"],
    uploadedAt: new Date(),
  };

  await guardarArchivo(nuevo.key, archivo.buffer, nuevo.mimeType);
  const cambios: Record<string, unknown> = { [CAMPOS[tipo]]: nuevo };
  // Si se reemplaza el archivo del video, la transcripción anterior deja de corresponder a este video
  if (tipo === "video") {
    cambios.transcription = null;
  }
  await VideoModel.updateOne({ _id: video._id }, { $set: cambios });

  const log = getLogger("files");
  log.info({ videoId, tipo, key: nuevo.key, size: nuevo.size, reemplazo: Boolean(anterior) }, anterior ? "Archivo reemplazado" : "Archivo subido");

  // El anterior se borra al final: si fallara, el video ya quedó con el archivo nuevo
  if (anterior) {
    try {
      await eliminarArchivo(anterior.key);
    } catch {
      log.warn({ videoId, tipo, key: anterior.key }, "No se pudo borrar el archivo anterior del almacenamiento");
    }
  }

  return conUrl(video._id, tipo, nuevo);
}

/** URL para ver o descargar el archivo (firmada en la nube). 404 si el video no tiene ese archivo. */
export async function urlParaDescargar(
  video: { videoFile?: IVideoFile | null; thumbnailFile?: IVideoFile | null },
  tipo: TipoArchivo
): Promise<string> {
  const archivo = video[CAMPOS[tipo]];
  if (!archivo) throw new AppError(404, "El video no tiene este archivo");
  return obtenerUrl(archivo.key);
}

/** Elimina el archivo del almacenamiento y del video. 404 si no tiene ese archivo. */
export async function eliminarArchivoDeVideo(videoId: string, tipo: TipoArchivo): Promise<void> {
  const video = await VideoModel.findById(videoId);
  if (!video) throw new AppError(404, "Video no encontrado");
  const archivo = video[CAMPOS[tipo]];
  if (!archivo) throw new AppError(404, "El video no tiene este archivo");

  // Primero el almacenamiento: si la nube no responde (503), el video conserva su archivo
  await eliminarArchivo(archivo.key);
  const cambios: Record<string, unknown> = { [CAMPOS[tipo]]: null };
  if (tipo === "video") {
    cambios.transcription = null;
  }
  await VideoModel.updateOne({ _id: video._id }, { $set: cambios });
  getLogger("files").info({ videoId, tipo, key: archivo.key }, "Archivo eliminado");
}
