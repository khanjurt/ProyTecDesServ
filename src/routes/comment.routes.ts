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
   *     summary: Listar comentarios
   *     parameters:
   *       - in: query
   *         name: video
   *         schema: { type: string }
   *       - in: query
   *         name: author
   *         schema: { type: string }
   *     responses:
   *       200: { description: Lista de comentarios }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *   post:
   *     tags: [Comments]
   *     summary: Crear un comentario
   *     description: Requiere sesión. El autor se toma de la sesión.
   *     security: [{ bearerAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/CommentInput'
   *     responses:
   *       201: { description: Comentario creado }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   */
  .get(validate({ query: listCommentsQuery }), getAllComments)
  .post(requireAuth, ignoreBodyFields("authorId"), validate({ body: createCommentBody }), createComment);

router
  .route("/:id")
  /**
   * @openapi
   * /comments/{id}:
   *   get:
   *     tags: [Comments]
   *     summary: Obtener un comentario
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Comentario }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *   put:
   *     tags: [Comments]
   *     summary: Reemplazar un comentario propio
   *     security: [{ bearerAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/CommentUpdate'
   *     responses:
   *       200: { description: Comentario actualizado }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *   patch:
   *     tags: [Comments]
   *     summary: Actualizar un comentario propio
   *     security: [{ bearerAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/CommentUpdate'
   *     responses:
   *       200: { description: Comentario actualizado }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *   delete:
   *     tags: [Comments]
   *     summary: Eliminar un comentario propio o ajeno como admin
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       200: { description: Comentario eliminado }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .get(validate({ params: idParams }), getCommentById)
  .put(requireAuth, commentOwner, validate({ params: idParams, body: putCommentBody }), updateComment)
  .patch(requireAuth, commentOwner, validate({ params: idParams, body: patchCommentBody }), patchComment)
  .delete(requireAuth, commentOwnerOrAdmin, validate({ params: idParams }), deleteComment);

export default router;
