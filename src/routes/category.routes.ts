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
import { idParams } from "../validators/common";
import { createCategoryBody, patchCategoryBody, putCategoryBody } from "../validators/category.validators";
import { requireAuth, allowRoles } from "../middleware/auth.middleware";

const router = Router();

router.route("/").get(getAllCategories).post(requireAuth, allowRoles("admin"), validate({ body: createCategoryBody }), createCategory);

router
  .route("/:id")
  .get(validate({ params: idParams }), getCategoryById)
  .put(requireAuth, allowRoles("admin"), validate({ params: idParams, body: putCategoryBody }), updateCategory)
  .patch(requireAuth, allowRoles("admin"), validate({ params: idParams, body: patchCategoryBody }), updateCategory)
  .delete(requireAuth, allowRoles("admin"), validate({ params: idParams }), deleteCategory);

export default router;
