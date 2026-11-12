import { Router } from "express";
import {
  getAllComments,
  createComment,
  getCommentById,
  updateComment,
  patchComment,
  deleteComment,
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
   *     summary: Lista comentarios, por video o por autor
   *     description: Público. Del más reciente al más antiguo.
   *     parameters:
   *       - in: query
   *         name: video
   *         description: Id del video
   *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
   *       - in: query
   *         name: author
   *         description: Id del autor del comentario
   *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
   *     responses:
   *       200:
   *         description: Lista de comentarios
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items: { $ref: '#/components/schemas/Comment' }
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
   *       Con sesión (no exige correo verificado). El autor es el usuario de la sesión. Si el video es de otra persona,
   *       se le envía un correo avisando del comentario nuevo; si el correo falla, la respuesta no cambia.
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
   *     description: '**El autor del comentario o un admin** (403 para los demás).'
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/CommentId'
   *     responses:
   *       200:
   *         description: Comentario eliminado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Message' }
   *             example: { message: 'Comentario eliminado correctamente' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .delete(requireAuth, commentOwnerOrAdmin, validate({ params: idParams }), deleteComment);

export default router;
