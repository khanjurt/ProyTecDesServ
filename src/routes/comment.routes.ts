import { Router } from "express";
import {
  getAllComments,
  createComment,
  getCommentById,
  updateComment,
  patchComment,
  deleteComment,
  likeComment,
  unlikeComment,
} from "../controllers/comment.controller";
import { validate } from "../middleware/validate.middleware";
import { requireAuth } from "../middleware/auth.middleware.js";
import { ignoreBodyFields, commentOwner, commentOwnerOrAdmin } from "../middleware/ownership.middleware.js";
import { idParams } from "../validators/common";
import {
  createCommentBody,
  listCommentsQuery,
  putCommentBody,
  patchCommentBody,
} from "../validators/comment.validators";

const router = Router();

// Consultar es publico, comentar exige estar logueado; editar, ser el autor; eliminar, ser el autor o admin.
// authorId se ignora si el cliente lo manda por que el autor es el usuario logueado.
router
  .route("/")
  /**
   * @openapi
   * /comments:
   *   get:
   *     tags: [Comments]
   *     summary: Lista comentarios y respuestas, por video o por autor
   *     description: >-
   *       Público. Cada elemento trae `parent` (null en un comentario principal; el id del comentario respondido en
   *       una respuesta), `likesCount` y `likedByMe` (true si el usuario con sesión le dio "me gusta"; sin sesión
   *       siempre false). Por defecto la lista es plana (comentarios y respuestas). Con `threads=true` devuelve
   *       solo los comentarios principales, cada uno con sus respuestas en `replies` (de la más antigua a la más
   *       reciente); así lo usa la página del video.
   *     parameters:
   *       - in: query
   *         name: video
   *         description: Id del video
   *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
   *       - in: query
   *         name: author
   *         description: Id del autor del comentario
   *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
   *       - in: query
   *         name: sort
   *         description: recent (más recientes), oldest (más antiguos) o likes (más gustados)
   *         schema: { type: string, enum: [recent, oldest, likes], default: recent }
   *       - in: query
   *         name: threads
   *         description: true para recibir cada comentario principal con sus respuestas en `replies`
   *         schema: { type: string, enum: ['true', 'false'] }
   *     responses:
   *       200:
   *         description: Lista plana de comentarios o, con threads=true, comentarios principales con sus respuestas
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 oneOf:
   *                   - $ref: '#/components/schemas/Comment'
   *                   - $ref: '#/components/schemas/CommentThread'
   *       400: { $ref: '#/components/responses/ValidationError' }
   */
  .get(validate({ query: listCommentsQuery }), getAllComments)
  /**
   * @openapi
   * /comments:
   *   post:
   *     tags: [Comments]
   *     summary: Comenta un video
   *     description: >-
   *       Con sesión (no exige correo verificado). El autor es el usuario de la sesión. Con `parent` es una
   *       respuesta: debe ser un comentario principal del mismo video (un solo nivel); si no, responde 400.
   *       Avisa con una notificación al autor del video y, en una respuesta, al autor del comentario respondido
   *       (nunca a uno mismo). Al autor del video también se le envía un correo; si falla, la respuesta no cambia.
   *       Si el video no existe responde 400.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/CommentCreateInput' }
   *     responses:
   *       201:
   *         description: Comentario creado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Comment' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   */
  .post(requireAuth, ignoreBodyFields("authorId"), validate({ body: createCommentBody }), createComment);

router
  .route("/:id")
  /**
   * @openapi
   * /comments/{id}:
   *   get:
   *     tags: [Comments]
   *     summary: Detalle de un comentario
   *     description: Público.
   *     parameters:
   *       - $ref: '#/components/parameters/CommentId'
   *     responses:
   *       200:
   *         description: El comentario
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Comment' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .get(validate({ params: idParams }), getCommentById)
  /**
   * @openapi
   * /comments/{id}:
   *   put:
   *     tags: [Comments]
   *     summary: Reemplaza el contenido de un comentario
   *     description: Solo **el autor del comentario** (el admin tampoco puede editarlo, 403). Solo cambia `content`.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/CommentId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/CommentContentInput' }
   *     responses:
   *       200:
   *         description: Comentario actualizado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Comment' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .put(requireAuth, commentOwner, validate({ params: idParams, body: putCommentBody }), updateComment)
  /**
   * @openapi
   * /comments/{id}:
   *   patch:
   *     tags: [Comments]
   *     summary: Edita el contenido de un comentario
   *     description: Solo **el autor del comentario** (el admin tampoco puede editarlo, 403). Solo cambia `content`.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/CommentId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/CommentContentInput' }
   *     responses:
   *       200:
   *         description: Comentario actualizado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Comment' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .patch(requireAuth, commentOwner, validate({ params: idParams, body: patchCommentBody }), patchComment)
  /**
   * @openapi
   * /comments/{id}:
   *   delete:
   *     tags: [Comments]
   *     summary: Elimina un comentario
   *     description: >-
   *       **El autor del comentario o un admin** (403 para los demás). Un comentario principal se elimina con sus
   *       respuestas; con ellos se borran sus "me gusta" y sus notificaciones.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/CommentId'
   *     responses:
   *       200:
   *         description: Comentario eliminado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/CommentDeleteResult' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .delete(requireAuth, commentOwnerOrAdmin, validate({ params: idParams }), deleteComment);

/**
 * @openapi
 * /comments/{id}/like:
 *   post:
 *     tags: [Comments]
 *     summary: Da "me gusta" a un comentario
 *     description: >-
 *       Con sesión. Una vez por usuario (un segundo intento responde 409). Suma 1 a `likesCount` y avisa al autor
 *       del comentario con una notificación (no si es el propio).
 *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/CommentId'
 *     responses:
 *       201:
 *         description: Me gusta registrado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/CommentLikeResult' }
 *             example: { liked: true, likesCount: 3 }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { $ref: '#/components/responses/Conflict' }
 *   delete:
 *     tags: [Comments]
 *     summary: Quita mi "me gusta" de un comentario
 *     description: >-
 *       Con sesión; solo el propio "me gusta". Resta 1 a `likesCount` y borra la notificación que había generado.
 *       Responde 404 si el comentario no existe o si no le habías dado "me gusta".
 *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/CommentId'
 *     responses:
 *       200:
 *         description: Me gusta quitado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/CommentLikeResult' }
 *             example: { liked: false, likesCount: 2 }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router
  .route("/:id/like")
  .post(requireAuth, validate({ params: idParams }), likeComment)
  .delete(requireAuth, validate({ params: idParams }), unlikeComment);

export default router;
