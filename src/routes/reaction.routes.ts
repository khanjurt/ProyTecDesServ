import { Router } from "express";
import {
  getAllReactions,
  createReaction,
  getReactionById,
  updateReaction,
  patchReaction,
  deleteReaction,
} from "../controllers/reaction.controller";

const router = Router();

router.route("/").get(getAllReactions).post(createReaction);

router
  .route("/:id")
  .get(getReactionById)
  .put(updateReaction)
  .patch(patchReaction)
  .delete(deleteReaction);

export default router;
