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
   *     summary: Lista reacciones
   *     description: >-
   *       Con sesión. Un usuario ve solo sus reacciones (pedir `user` de otra persona responde 403); el **admin** ve
   *       todas y puede filtrar por `user`.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - in: query
   *         name: video
   *         description: Id del video
   *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
   *       - in: query
   *         name: user
   *         description: Id del usuario (solo el propio, salvo el admin)
   *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
   *     responses:
   *       200:
   *         description: Lista de reacciones
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items: { $ref: '#/components/schemas/Reaction' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   */
  .get(requireAuth,validate({ query: listReactionsQuery }), getAllReactions)
  /**
   * @openapi
   * /reactions:
   *   post:
   *     tags: [Reactions]
   *     summary: Da me gusta a un video
   *     description: >-
   *       Con sesión. El dueño es el usuario de la sesión. Suma 1 a `likesCount` del video. Un usuario solo puede dar un
   *       me gusta por video (409). Si el video no existe responde 400.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/ReactionInput' }
   *     responses:
   *       201:
   *         description: Reacción creada
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Reaction' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       409: { $ref: '#/components/responses/Conflict' }
   */
  .post(requireAuth, ignoreBodyFields("user"), validate({ body: createReactionBody }), createReaction);

router
  .route("/:id")
  /**
   * @openapi
   * /reactions/{id}:
   *   get:
   *     tags: [Reactions]
   *     summary: Detalle de una reacción
   *     description: '**Su dueño o un admin**. Una reacción ajena responde 404, para no revelar que existe.'
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/ReactionId'
   *     responses:
   *       200:
   *         description: La reacción
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Reaction' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .get(requireAuth, reactionOwnerOrAdmin, validate({ params: idParams }), getReactionById)
  /**
   * @openapi
   * /reactions/{id}:
   *   put:
   *     tags: [Reactions]
   *     summary: No disponible, las reacciones no se editan
   *     description: Con sesión. Siempre responde 405; para cambiar una reacción hay que eliminarla y crear otra.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/ReactionId'
   *     responses:
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       405: { $ref: '#/components/responses/MethodNotAllowed' }
   */
  .put(requireAuth, validate({ params: idParams }), updateReaction)
  /**
   * @openapi
   * /reactions/{id}:
   *   patch:
   *     tags: [Reactions]
   *     summary: No disponible, las reacciones no se editan
   *     description: Con sesión. Siempre responde 405; para cambiar una reacción hay que eliminarla y crear otra.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/ReactionId'
   *     responses:
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       405: { $ref: '#/components/responses/MethodNotAllowed' }
   */
  .patch(requireAuth, validate({ params: idParams }), patchReaction)
  /**
   * @openapi
   * /reactions/{id}:
   *   delete:
   *     tags: [Reactions]
   *     summary: Quita un me gusta
   *     description: >-
   *       Solo **su dueño** (el admin tampoco puede). Una reacción ajena responde 404, para no revelar que existe.
   *       Resta 1 a `likesCount` del video.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/ReactionId'
   *     responses:
   *       200:
   *         description: Reacción eliminada
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Message' }
   *             example: { message: 'Reacción eliminada correctamente' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .delete(requireAuth, reactionOwner, validate({ params: idParams }), deleteReaction);

export default router;
