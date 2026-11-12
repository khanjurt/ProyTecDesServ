import { Router } from "express";
import {
  getAllVideos,
  createVideo,
  getVideoById,
  updateVideo,
  patchVideo,
  deleteVideo,
} from "../controllers/video.controller";
import { validate } from "../middleware/validate.middleware";
import { requireAuth, requireVerifiedEmail } from "../middleware/auth.middleware.js";
import { ignoreBodyFields, videoOwnerOrAdmin } from "../middleware/ownership.middleware.js";
import { idParams } from "../validators/common";
import { createVideoBody, listVideosQuery, patchVideoBody, putVideoBody } from "../validators/video.validators";
 
const router = Router();
 
// Consultar es público; publicar exige estar autenticado y con correo verificado (403 EMAIL_NOT_VERIFIED);
// editar y eliminar exige ser el autor o administrador.
// authorId se ignora si el cliente lo manda ya que el autor es el usuario logueado.
router
  .route("/")
  /**
   * @openapi
   * /videos:
   *   get:
   *     tags: [Videos]
   *     summary: Listar y filtrar videos
   *     parameters:
   *       - in: query
   *         name: search
   *         schema: { type: string, maxLength: 100 }
   *       - in: query
   *         name: category
   *         schema: { type: string }
   *       - in: query
   *         name: author
   *         schema: { type: string }
   *       - in: query
   *         name: sort
   *         schema: { type: string, enum: [date, views], default: date }
   *       - in: query
   *         name: order
   *         schema: { type: string, enum: [asc, desc], default: desc }
   *       - in: query
   *         name: page
   *         schema: { type: integer, minimum: 1, default: 1 }
   *       - in: query
   *         name: limit
   *         schema: { type: integer, minimum: 1, maximum: 100, default: 20 }
   *     responses:
   *       200: { description: Videos y paginación }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *   post:
   *     tags: [Videos]
   *     summary: Publicar un video
   *     description: Requiere sesión y correo verificado. El autor se toma de la sesión.
   *     security: [{ bearerAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/VideoInput'
   *     responses:
   *       201: { description: Video creado }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   */
  .get(validate({ query: listVideosQuery }), getAllVideos)
  .post(
    requireAuth,
    requireVerifiedEmail,
    ignoreBodyFields("authorId"),
    validate({ body: createVideoBody }),
    createVideo
  );

router
  .route("/:id")
  /**
   * @openapi
   * /videos/{id}:
   *   get:
   *     tags: [Videos]
   *     summary: Obtener un video y registrar una reproducción
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Video }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *   put:
   *     tags: [Videos]
   *     summary: Reemplazar un video propio
   *     security: [{ bearerAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/VideoInput'
   *     responses:
   *       200: { description: Video actualizado }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *   patch:
   *     tags: [Videos]
   *     summary: Actualizar parcialmente un video propio
   *     security: [{ bearerAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/VideoPatch'
   *     responses:
   *       200: { description: Video actualizado }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *   delete:
   *     tags: [Videos]
   *     summary: Eliminar un video propio
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       200: { description: Video eliminado }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .get(validate({ params: idParams }), getVideoById)
  .put(requireAuth, videoOwnerOrAdmin, ignoreBodyFields("authorId"), validate({ params: idParams, body: putVideoBody }), updateVideo)
  .patch(requireAuth, videoOwnerOrAdmin, ignoreBodyFields("authorId"), validate({ params: idParams, body: patchVideoBody }), patchVideo)
  .delete(requireAuth, videoOwnerOrAdmin, validate({ params: idParams }), deleteVideo);

export default router;