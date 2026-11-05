import { Router } from "express";
import {
  getAllReactions,
  createReaction,
  getReactionById,
  updateReaction,
  patchReaction,
  deleteReaction,
} from "../controllers/reaction.controller";
import { validate } from "../middleware/validate.middleware";
import { idParams } from "../validators/common";
import { requireAuth } from "../middleware/auth.middleware";
import { createReactionBody, listReactionsQuery } from "../validators/reaction.validator";

const router = Router();

router
  .route("/")
  .get(validate({ query: listReactionsQuery }), getAllReactions)
  .post(requireAuth, validate({ body: createReactionBody }), createReaction);

router
  .route("/:id")
  .get(validate({ params: idParams }), getReactionById)
  .put(validate({ params: idParams }), updateReaction)
  .patch(validate({ params: idParams }), patchReaction)
  .delete(requireAuth, validate({ params: idParams }), deleteReaction);

export default router;
