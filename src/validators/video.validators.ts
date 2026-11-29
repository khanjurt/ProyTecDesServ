import { z } from "zod";

import { objectId, urlHttp, urlOpcional } from "./common";

//GET /videos, en este el formulario envia los campos vacios cuando no se filtra por categoria
// "" se tratan como sin filtro
const vacioComoUndefined = (valor: unknown) => (valor === "" ? undefined : valor);

// sort y page vienen de enlaces y del selector de la página; si alguien los escribe mal en la URL
// se usa el valor por defecto en lugar de mostrar una página de error.
export const ORDENES_LISTADO = ["recent", "oldest", "views", "views_asc"] as const;
export const viewVideosQuery = z.object({
    search: z.preprocess(vacioComoUndefined, z.string().trim().max(100, "Máximo 100 caracteres").optional()),
    category: z.preprocess(vacioComoUndefined, objectId.optional()),
    sort: z.preprocess(vacioComoUndefined, z.enum(ORDENES_LISTADO).default("recent")).catch("recent"),
    page: z.coerce.number().int().min(1).default(1).catch(1),
  }).strict();

const videoFields = {
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().max(2000).optional(),
  // La URL externa es opcional: el video también se puede subir como archivo (POST /videos/:id/files/video)
  videoUrl: urlOpcional.optional(),
  thumbnailUrl: urlHttp.optional(),
  visibility: z.enum(["public", "private"]).optional(),
  categoryId: objectId,
};

export const createVideoBody = z.object(videoFields).strict();
export const putVideoBody = z.object(videoFields).strict();
export const patchVideoBody = z.object(videoFields).partial().strict().refine((value) => Object.keys(value).length > 0, "Debe enviar al menos un campo para actualizar");

export const listVideosQuery = z.object({
  search: z.string().trim().max(100).optional(),
  category: objectId.optional(),
  author: objectId.optional(),
  sort: z.enum(["date", "views"]).default("date"),
  order: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

// /videos/:id/files/:tipo
export const videoFileParams = z.object({
  id: objectId,
  tipo: z.enum(["video", "thumbnail"], { message: 'El tipo de archivo debe ser "video" o "thumbnail"' }),
});

// POST /videos/:id/transcription (body opcional; si se envía language debe ser código ISO-639-1 de 2 letras)
export const transcribeVideoBody = z
  .object({
    language: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z]{2}$/, 'El idioma debe ser un código ISO de 2 letras (por ejemplo "es" o "en")')
      .optional(),
  })
  .strict()
  .optional()
  .default({});
