import { Router } from "express";
import { getMyNotifications, markNotificationRead, markAllNotificationsRead } from "../controllers/notification.controller";
import { validate } from "../middleware/validate.middleware";
import { requireAuth } from "../middleware/auth.middleware.js";
import { idParams } from "../validators/common";
import { listNotificationsQuery } from "../validators/notification.validators";

const router = Router();

// Todas exigen sesión y solo actúan sobre las notificaciones propias
/**
 * @openapi
 * /notifications:
 *   get:
 *     tags: [Notifications]
 *     summary: Mis notificaciones
 *     description: >-
 *       Con sesión. Solo las propias, de la más reciente a la más antigua, con el conteo de no leídas.
 *       Se crean cuando alguien comenta tu video, responde tu comentario, da "me gusta" a tu video o a tu
 *       comentario, y al registrarte (bienvenida). Nunca por acciones sobre tu propio contenido.
 *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, minimum: 1, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 50, default: 20 } }
 *       - { in: query, name: unread, description: 'true solo no leídas; false solo leídas', schema: { type: string, enum: ['true', 'false'] } }
 *     responses:
 *       200:
 *         description: Una página de notificaciones
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/NotificationList' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */
router.get("/", requireAuth, validate({ query: listNotificationsQuery }), getMyNotifications);

// Va antes de /:id/read para que "read-all" no se tome como un id
/**
 * @openapi
 * /notifications/read-all:
 *   patch:
 *     tags: [Notifications]
 *     summary: Marca todas mis notificaciones como leídas
 *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
 *     responses:
 *       200:
 *         description: Cuántas se marcaron
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ReadAllResult' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */
router.patch("/read-all", requireAuth, markAllNotificationsRead);

/**
 * @openapi
 * /notifications/{id}/read:
 *   patch:
 *     tags: [Notifications]
 *     summary: Marca una notificación como leída
 *     description: Solo **su destinatario**. Una notificación ajena responde 404, para no revelar que existe.
 *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/NotificationId'
 *     responses:
 *       200:
 *         description: La notificación marcada
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Notification' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router.patch("/:id/read", requireAuth, validate({ params: idParams }), markNotificationRead);

export default router;
