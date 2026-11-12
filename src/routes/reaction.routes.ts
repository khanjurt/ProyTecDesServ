import { Router } from "express";
import {
  getAllReactions,
  createReaction,
  getReactionById,
  updateReaction,
  patchReaction,
  deleteReaction,
} from "../controllers/reaction.controller";
import { validate } from "../middleware/validate.middleware";
import { requireAuth } from "../middleware/auth.middleware.js";
import { ignoreBodyFields, reactionOwner, reactionOwnerOrAdmin } from "../middleware/ownership.middleware.js";
import { idParams } from "../validators/common";
import { createReactionBody, listReactionsQuery } from "../validators/reaction.validator";

const router = Router();

// Todas las rutas exigen sesion, el listado se filtra por usuario, cada usuario ve la suya y el admin ve todas
// 'user' se ignora si el cliente es quien lo manda, el dueño de la reaccion es el usuario con sesion
router
  .route("/")
  /**
   * @openapi
   * /reactions:
   *   get:
   *     tags: [Reactions]
   *     summary: Listar reacciones propias o todas como admin
   *     security: [{ bearerAuth: [] }]
   *     parameters:
   *       - in: query
   *         name: video
   *         schema: { type: string }
   *       - in: query
   *         name: user
   *         schema: { type: string }
   *     responses:
   *       200: { description: Lista de reacciones }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *   post:
   *     tags: [Reactions]
   *     summary: Dar like a un video
   *     security: [{ bearerAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/ReactionInput'
   *     responses:
   *       201: { description: Reacción creada }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       409: { $ref: '#/components/responses/Conflict' }
   */
  .get(requireAuth,validate({ query: listReactionsQuery }), getAllReactions)
  .post(requireAuth, ignoreBodyFields("user"), validate({ body: createReactionBody }), createReaction);

router
  .route("/:id")
  /**
   * @openapi
   * /reactions/{id}:
   *   get:
   *     tags: [Reactions]
   *     summary: Obtener una reacción propia o de un admin
   *     security: [{ bearerAuth: [] }]
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Reacción }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *   put:
   *     tags: [Reactions]
   *     summary: Las reacciones no se pueden editar
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       405: { description: Método no permitido }
   *   patch:
   *     tags: [Reactions]
   *     summary: Las reacciones no se pueden editar
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       405: { description: Método no permitido }
   *   delete:
   *     tags: [Reactions]
   *     summary: Quitar un like
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       200: { description: Reacción eliminada }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .get(requireAuth, reactionOwnerOrAdmin, validate({ params: idParams }), getReactionById)
  .put(requireAuth, validate({ params: idParams }), updateReaction)
  .patch(requireAuth, validate({ params: idParams }), patchReaction)
  .delete(requireAuth, reactionOwner, validate({ params: idParams }), deleteReaction);

export default router;
