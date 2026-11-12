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
   *     summary: Lista los usuarios
   *     description: Solo **admin**. Ordenados del más reciente al más antiguo.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - in: query
   *         name: role
   *         required: false
   *         description: Filtra por rol
   *         schema: { type: string, enum: [user, admin] }
   *     responses:
   *       200:
   *         description: Lista de usuarios
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items: { $ref: '#/components/schemas/User' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   */
  .get(requireAuth, allowRoles("admin"), validate({ query: listUsersQuery }), getAllUsers)
  /**
   * @openapi
   * /users:
   *   post:
   *     tags: [Users]
   *     summary: Crea un usuario (con rol)
   *     description: Solo **admin**. Es la única forma de crear un usuario eligiendo su rol. No envía correo de verificación.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/UserCreateInput' }
   *     responses:
   *       201:
   *         description: Usuario creado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/User' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       409: { $ref: '#/components/responses/Conflict' }
   */
  .post(requireAuth, allowRoles("admin"), validate({ body: createUserBody }), createUser);

/**
 * @openapi
 * /users/{id}/videos:
 *   get:
 *     tags: [Users]
 *     summary: Videos publicados por un usuario
 *     description: Público. Del más reciente al más antiguo.
 *     parameters:
 *       - $ref: '#/components/parameters/UserId'
 *     responses:
 *       200:
 *         description: Videos del usuario
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/Video' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router.get("/:id/videos", validate({ params: idParams }), getUserVideos);

/**
 * @openapi
 * /users/{id}/role:
 *   patch:
 *     tags: [Users]
 *     summary: Cambia el rol de un usuario
 *     description: Solo **admin**. Un admin no puede cambiar su propio rol (400).
 *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/UserId'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/RoleInput' }
 *     responses:
 *       200:
 *         description: Usuario con el rol nuevo
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/User' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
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
   *     summary: Perfil público de un usuario
   *     description: Público. No incluye el correo.
   *     parameters:
   *       - $ref: '#/components/parameters/UserId'
   *     responses:
   *       200:
   *         description: Perfil del usuario
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/PublicUser' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .get(validate({ params: idParams }), getUserById)
  /**
   * @openapi
   * /users/{id}:
   *   put:
   *     tags: [Users]
   *     summary: Reemplaza el perfil propio
   *     description: >-
   *       Solo **el propio usuario** (ni el admin puede editar perfiles ajenos: 403). `username` y `email` son
   *       obligatorios. Si cambia el correo, `emailVerified` vuelve a `false` y hay que pedir otro enlace con
   *       `POST /auth/resend-verification`. El rol no se cambia aquí.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/UserId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/UserPutInput' }
   *     responses:
   *       200:
   *         description: Perfil actualizado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/User' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       409: { $ref: '#/components/responses/Conflict' }
   */
  .put(requireAuth, requireSelf(), validate({ params: idParams, body: putUserBody }), updateUser)
  /**
   * @openapi
   * /users/{id}:
   *   patch:
   *     tags: [Users]
   *     summary: Actualiza parte del perfil propio
   *     description: >-
   *       Solo **el propio usuario** (403 para cualquier otro, incluido el admin). Al menos un campo. Si cambia el
   *       correo, `emailVerified` vuelve a `false`. El rol no se cambia aquí.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/UserId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/UserPatchInput' }
   *     responses:
   *       200:
   *         description: Perfil actualizado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/User' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       409: { $ref: '#/components/responses/Conflict' }
   */
  .patch(requireAuth, requireSelf(), validate({ params: idParams, body: patchUserBody }), updateUser)
  /**
   * @openapi
   * /users/{id}:
   *   delete:
   *     tags: [Users]
   *     summary: Elimina una cuenta
   *     description: >-
   *       **El propio usuario o un admin**. Borra también sus videos, sus comentarios y sus reacciones. Si el usuario
   *       creó categorías responde 409 (hay que eliminarlas antes). Si se borra la cuenta propia, se cierra la sesión.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/UserId'
   *     responses:
   *       200:
   *         description: Usuario eliminado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Message' }
   *             example: { message: 'Usuario eliminado' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *       409: { $ref: '#/components/responses/Conflict' }
   */
  .delete(requireAuth, requireSelf({ allowAdmin: true }), validate({ params: idParams }), deleteUser);

export default router;

