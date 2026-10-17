import { Router } from "express";
import {
  getAllComments,
  createComment,
  getCommentById,
  updateComment,
  patchComment,
  deleteComment,
} from "../controllers/comment.controller";

const router = Router();

router.route("/").get(getAllComments).post(createComment);

router
  .route("/:id")
  .get(getCommentById)
  .put(updateComment)
  .patch(patchComment)
  .delete(deleteComment);

export default router;
