import { Router } from "express";
import {
  getAllComments,
  createComment,
  getCommentById,
  updateComment,
  patchComment,
  deleteComment,
} from "../controllers/comment.controller";
import { validate } from "../middleware/validate.middleware";
import { idParams } from "../validators/common";
import {
  createCommentBody,
  listCommentsQuery,
  putCommentBody,
  patchCommentBody,
} from "../validators/comment.validators";

const router = Router();

router
  .route("/")
  .get(validate({ query: listCommentsQuery }), getAllComments)
  .post(validate({ body: createCommentBody }), createComment);

router
  .route("/:id")
  .get(validate({ params: idParams }), getCommentById)
  .put(validate({ params: idParams, body: putCommentBody }), updateComment)
  .patch(validate({ params: idParams, body: patchCommentBody }), patchComment)
  .delete(validate({ params: idParams }), deleteComment);

export default router;
