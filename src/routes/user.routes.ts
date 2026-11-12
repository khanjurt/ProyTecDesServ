import { Router } from "express";
import {
  getAllUsers,
  createUser,
  getUserById,
  getUserVideos,
  updateUser,
  changeUserRole,
  deleteUser,
} from "../controllers/user.controller";
import { validate } from "../middleware/validate.middleware";
import { requireAuth, allowRoles } from "../middleware/auth.middleware.js";
import { requireSelf } from "../middleware/ownership.middleware.js";
import { idParams } from "../validators/common";
import {
  createUserBody,
  listUsersQuery,
  patchUserBody,
  putUserBody,
  roleBody,
} from "../validators/user.validators";
 
const router = Router();

router
  .route("/")
  /**
   * @openapi
   * /users:
   *   get:
   *     tags: [Users]
   *     summary: Listar usuarios
   *     security: [{ bearerAuth: [] }]
   *     parameters:
   *       - in: query
   *         name: role
   *         schema: { type: string, enum: [user, admin] }
   *     responses:
   *       200: { description: Lista de usuarios }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *   post:
   *     tags: [Users]
   *     summary: Crear usuario como administrador
   *     security: [{ bearerAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/UserInput'
   *     responses:
   *       201: { description: Usuario creado }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   */
  .get(requireAuth, allowRoles("admin"), validate({ query: listUsersQuery }), getAllUsers)
  .post(requireAuth, allowRoles("admin"), validate({ body: createUserBody }), createUser);

/**
 * @openapi
 * /users/{id}/videos:
 *   get:
 *     tags: [Users]
 *     summary: Obtener videos públicos de un usuario
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Lista de videos }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router.get("/:id/videos", validate({ params: idParams }), getUserVideos);

/**
 * @openapi
 * /users/{id}/role:
 *   patch:
 *     tags: [Users]
 *     summary: Cambiar el rol de un usuario
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RoleInput'
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Rol actualizado }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 */
router.patch(
  "/:id/role",
  requireAuth,
  allowRoles("admin"),
  validate({ params: idParams, body: roleBody }),
  changeUserRole
);

router
  .route("/:id")
  /**
   * @openapi
   * /users/{id}:
   *   get:
   *     tags: [Users]
   *     summary: Obtener perfil público
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Perfil del usuario }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *   put:
   *     tags: [Users]
   *     summary: Reemplazar el perfil propio
   *     security: [{ bearerAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/UserPut'
   *     responses:
   *       200: { description: Perfil actualizado }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *   patch:
   *     tags: [Users]
   *     summary: Actualizar parcialmente el perfil propio
   *     security: [{ bearerAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/UserPatch'
   *     responses:
   *       200: { description: Perfil actualizado }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *   delete:
   *     tags: [Users]
   *     summary: Eliminar una cuenta
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       200: { description: Usuario eliminado }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       409: { $ref: '#/components/responses/Conflict' }
   */
  .get(validate({ params: idParams }), getUserById)
  .put(requireAuth, requireSelf(), validate({ params: idParams, body: putUserBody }), updateUser)
  .patch(requireAuth, requireSelf(), validate({ params: idParams, body: patchUserBody }), updateUser)
  .delete(requireAuth, requireSelf({ allowAdmin: true }), validate({ params: idParams }), deleteUser);

export default router;

