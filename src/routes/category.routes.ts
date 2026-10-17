import { Router } from "express";
import {
  getAllCategories,
  createCategory,
  getCategoryById,
  updateCategory,
  patchCategory,
  deleteCategory,
} from "../controllers/category.controller";

const router = Router();

router.route("/").get(getAllCategories).post(createCategory);

router
  .route("/:id")
  .get(getCategoryById)
  .put(updateCategory)
  .patch(patchCategory)
  .delete(deleteCategory);

export default router;
