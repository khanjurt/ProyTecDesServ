import { Router } from "express";
import {
  getAllVideos,
  createVideo,
  getVideoById,
  addVideoView,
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
   *     summary: Lista paginada de videos con búsqueda y filtros
   *     description: Público.
   *     parameters:
   *       - in: query
   *         name: search
   *         description: Busca en el título (sin distinguir mayúsculas)
   *         schema: { type: string, maxLength: 100 }
   *       - in: query
   *         name: category
   *         description: Id de la categoría
   *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
   *       - in: query
   *         name: author
   *         description: Id del autor
   *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
   *       - in: query
   *         name: sort
   *         description: Ordena por fecha de publicación o por vistas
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
   *       200:
   *         description: Una página de videos
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/VideoList' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   */
  .get(validate({ query: listVideosQuery }), getAllVideos)
  /**
   * @openapi
   * /videos:
   *   post:
   *     tags: [Videos]
   *     summary: Publica un video
   *     description: >-
   *       Con sesión y **correo verificado**. Un usuario sin verificar recibe 403 con `code: EMAIL_NOT_VERIFIED`.
   *       El autor es el usuario de la sesión. Si `categoryId` no existe responde 400.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/VideoInput' }
   *     responses:
   *       201:
   *         description: Video publicado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Video' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/EmailNotVerified' }
   */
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
   *     summary: Detalle de un video
   *     description: Público. Solo consulta, no suma vistas; las reproducciones se registran con `POST /videos/{id}/views`.
   *     parameters:
   *       - $ref: '#/components/parameters/VideoId'
   *     responses:
   *       200:
   *         description: El video
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Video' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .get(validate({ params: idParams }), getVideoById)
  /**
   * @openapi
   * /videos/{id}:
   *   put:
   *     tags: [Videos]
   *     summary: Reemplaza un video
   *     description: >-
   *       **El autor del video o un admin** (403 para los demás). `title`, `videoUrl` y `categoryId` son obligatorios. El autor no se puede cambiar.
   *       Si `categoryId` no existe responde 400.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/VideoId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/VideoInput' }
   *     responses:
   *       200:
   *         description: Video actualizado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Video' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .put(requireAuth, videoOwnerOrAdmin, ignoreBodyFields("authorId"), validate({ params: idParams, body: putVideoBody }), updateVideo)
  /**
   * @openapi
   * /videos/{id}:
   *   patch:
   *     tags: [Videos]
   *     summary: Actualiza parte de un video
   *     description: >-
   *       **El autor del video o un admin** (403 para los demás). Al menos un campo. El autor no se puede cambiar.
   *       Si `categoryId` no existe responde 400.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/VideoId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/VideoPatchInput' }
   *     responses:
   *       200:
   *         description: Video actualizado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Video' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .patch(requireAuth, videoOwnerOrAdmin, ignoreBodyFields("authorId"), validate({ params: idParams, body: patchVideoBody }), patchVideo)
  /**
   * @openapi
   * /videos/{id}:
   *   delete:
   *     tags: [Videos]
   *     summary: Elimina un video
   *     description: '**El autor del video o un admin** (403 para los demás). Borra también sus comentarios y reacciones.'
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/VideoId'
   *     responses:
   *       200:
   *         description: Video eliminado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Message' }
   *             example: { message: 'Video eliminado correctamente' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .delete(requireAuth, videoOwnerOrAdmin, validate({ params: idParams }), deleteVideo);

/**
 * @openapi
 * /videos/{id}/views:
 *   post:
 *     tags: [Videos]
 *     summary: Registra una reproducción del video
 *     description: >-
 *       Público. Suma 1 a `views` y devuelve el total nuevo. La página del video lo llama la primera vez que
 *       se da play en cada visita. No cambia `updatedAt`.
 *     parameters:
 *       - $ref: '#/components/parameters/VideoId'
 *     responses:
 *       200:
 *         description: Total de reproducciones después de sumar esta
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/VideoViews' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router.post("/:id/views", validate({ params: idParams }), addVideoView);

export default router;