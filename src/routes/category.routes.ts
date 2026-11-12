import { Router } from "express";
import {
  getAllCategories,
  createCategory,
  getCategoryById,
  updateCategory,
  patchCategory,
  deleteCategory,
} from "../controllers/category.controller";
import { validate } from "../middleware/validate.middleware";
import { requireAuth, allowRoles } from "../middleware/auth.middleware.js";
import { ignoreBodyFields } from "../middleware/ownership.middleware.js";
import { idParams } from "../validators/common";
import { createCategoryBody, patchCategoryBody, putCategoryBody } from "../validators/category.validators";

const router = Router();

// Crear, editar y eliminar categorias solo es posible por el admin. Consultarlas es publico
// CreatedBy se ignora si el cliente lo manda, el creador es el admin con sesion.
router
  .route("/")
  /**
   * @openapi
   * /categories:
   *   get:
   *     tags: [Categories]
   *     summary: Lista las categorías
   *     description: Público. Ordenadas por nombre.
   *     responses:
   *       200:
   *         description: Lista de categorías
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items: { $ref: '#/components/schemas/Category' }
   */
  .get(getAllCategories)
  /**
   * @openapi
   * /categories:
   *   post:
   *     tags: [Categories]
   *     summary: Crea una categoría
   *     description: Solo **admin**. El creador es el admin de la sesión. El nombre no se puede repetir (409).
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/CategoryInput' }
   *     responses:
   *       201:
   *         description: Categoría creada
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Category' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       409: { $ref: '#/components/responses/Conflict' }
   */
  .post(requireAuth, allowRoles("admin"), ignoreBodyFields("createdBy"), validate({ body: createCategoryBody }), createCategory);

router
  .route("/:id")
  /**
   * @openapi
   * /categories/{id}:
   *   get:
   *     tags: [Categories]
   *     summary: Detalle de una categoría
   *     description: Público.
   *     parameters:
   *       - $ref: '#/components/parameters/CategoryId'
   *     responses:
   *       200:
   *         description: La categoría
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Category' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .get(validate({ params: idParams }), getCategoryById)
  /**
   * @openapi
   * /categories/{id}:
   *   put:
   *     tags: [Categories]
   *     summary: Reemplaza una categoría
   *     description: >-
   *       Solo **admin**. `name` es obligatorio. Si cambia el nombre, también se actualiza en los videos de la categoría.
   *       El nombre no se puede repetir (409).
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/CategoryId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/CategoryInput' }
   *     responses:
   *       200:
   *         description: Categoría actualizada
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Category' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *       409: { $ref: '#/components/responses/Conflict' }
   */
  .put(requireAuth, allowRoles("admin"), ignoreBodyFields("createdBy"), validate({ params: idParams, body: putCategoryBody }), updateCategory)
  /**
   * @openapi
   * /categories/{id}:
   *   patch:
   *     tags: [Categories]
   *     summary: Actualiza parte de una categoría
   *     description: >-
   *       Solo **admin**. Al menos un campo. Si cambia el nombre, también se actualiza en los videos de la categoría.
   *       El nombre no se puede repetir (409).
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/CategoryId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/CategoryPatchInput' }
   *     responses:
   *       200:
   *         description: Categoría actualizada
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Category' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *       409: { $ref: '#/components/responses/Conflict' }
   */
  .patch(requireAuth, allowRoles("admin"), ignoreBodyFields("createdBy"), validate({ params: idParams, body: patchCategoryBody }), patchCategory)
  /**
   * @openapi
   * /categories/{id}:
   *   delete:
   *     tags: [Categories]
   *     summary: Elimina una categoría
   *     description: Solo **admin**. Una categoría con videos no se puede eliminar (409).
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/CategoryId'
   *     responses:
   *       200:
   *         description: Categoría eliminada
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Message' }
   *             example: { message: 'Categoría eliminada correctamente' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *       409: { $ref: '#/components/responses/Conflict' }
   */
  .delete(requireAuth, allowRoles("admin"), validate({ params: idParams }), deleteCategory);

export default router;
