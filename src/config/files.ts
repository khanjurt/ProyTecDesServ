/*
 * Indica tipos y tamaños de archivo permitidos.
 * Los usan el middleware de subida (tamaño máximo), el servicio de archivos (tipo permitido),
 * Swagger y el README. Los tamaños se pueden cambiar desde el .env.
 */

export type TipoArchivo = "video" | "thumbnail";

export interface ReglaArchivo {
  maxMb: number;
  maxBytes: number;
  tipos: string[]; // mimetypes permitidos, detectados por el contenido del archivo
}

function megas(valor: string | undefined, porDefecto: number): number {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 ? n : porDefecto;
}

const maxVideoMb = megas(process.env.MAX_VIDEO_MB, 50);
const maxThumbnailMb = megas(process.env.MAX_THUMBNAIL_MB, 2);

export const REGLAS_ARCHIVO: Record<TipoArchivo, ReglaArchivo> = {
  video: {
    maxMb: maxVideoMb,
    maxBytes: maxVideoMb * 1024 * 1024,
    tipos: ["video/mp4", "video/webm"],
  },
  thumbnail: {
    maxMb: maxThumbnailMb,
    maxBytes: maxThumbnailMb * 1024 * 1024,
    tipos: ["image/jpeg", "image/png", "image/webp"],
  },
};

// Nombre del campo del formulario multipart que trae el archivo
export const CAMPO_ARCHIVO = "file";
