import { z } from "zod";

import { objectId } from "./common";

//GET /videos, en este el formulario envia los campos vacios cuando no se filtra por categoria
// "" se tratan como sin filtro
const vacioComoUndefined = (valor: unknown) => (valor === "" ? undefined : valor);

export const viewVideosQuery = z.object({
    search: z.preprocess(vacioComoUndefined, z.string().trim().max(100, "Máximo 100 caracteres").optional()),
    category: z.preprocess(vacioComoUndefined, objectId.optional()),
  }).strict();