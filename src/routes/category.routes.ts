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
   *     summary: Listar categorías
   *     responses:
   *       200: { description: Lista de categorías }
   *   post:
   *     tags: [Categories]
   *     summary: Crear una categoría
   *     description: Solo disponible para administradores.
   *     security: [{ bearerAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/CategoryInput'
   *     responses:
   *       201: { description: Categoría creada }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   */
  .get(getAllCategories)
  .post(requireAuth, allowRoles("admin"), ignoreBodyFields("createdBy"), validate({ body: createCategoryBody }), createCategory);

router
  .route("/:id")
  /**
   * @openapi
   * /categories/{id}:
   *   get:
   *     tags: [Categories]
   *     summary: Obtener una categoría
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema: { type: string }
   *     responses:
   *       200: { description: Categoría }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *   put:
   *     tags: [Categories]
   *     summary: Reemplazar una categoría
   *     security: [{ bearerAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/CategoryInput'
   *     responses:
   *       200: { description: Categoría actualizada }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *   patch:
   *     tags: [Categories]
   *     summary: Actualizar una categoría
   *     security: [{ bearerAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/CategoryPatch'
   *     responses:
   *       200: { description: Categoría actualizada }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *   delete:
   *     tags: [Categories]
   *     summary: Eliminar una categoría
   *     security: [{ bearerAuth: [] }]
   *     responses:
   *       200: { description: Categoría eliminada }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *       409: { $ref: '#/components/responses/Conflict' }
   */
  .get(validate({ params: idParams }), getCategoryById)
  .put(requireAuth, allowRoles("admin"), ignoreBodyFields("createdBy"), validate({ params: idParams, body: putCategoryBody }), updateCategory)
  .patch(requireAuth, allowRoles("admin"), ignoreBodyFields("createdBy"), validate({ params: idParams, body: patchCategoryBody }), patchCategory)
  .delete(requireAuth, allowRoles("admin"), validate({ params: idParams }), deleteCategory);

export default router;
