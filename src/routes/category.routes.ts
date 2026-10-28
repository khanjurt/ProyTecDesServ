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

const router = Router();

router.route("/").get(getAllCategories).post(validate({ body: createCategoryBody }), createCategory);

router
  .route("/:id")
  .get(validate({ params: idParams }), getCategoryById)
  .put(validate({ params: idParams, body: putCategoryBody }), updateCategory)
  .patch(validate({ params: idParams, body: patchCategoryBody }), patchCategory)
  .delete(validate({ params: idParams }), deleteCategory);

export default router;
