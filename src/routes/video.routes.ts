import { Router } from "express";
import {
  getAllVideos,
  createVideo,
  getVideoById,
  updateVideo,
  patchVideo,
  deleteVideo,
} from "../controllers/video.controller";
import { validate } from "../middleware/validate.middleware";
import { idParams } from "../validators/common";
import { createVideoBody, listVideosQuery, patchVideoBody, putVideoBody } from "../validators/video.validators";
import { requireAuth } from "../middleware/auth.middleware";
 
const router = Router();
 
router.route("/").get(validate({ query: listVideosQuery }), getAllVideos).post(requireAuth, validate({ body: createVideoBody }), createVideo);
 
router
  .route("/:id")
  .get(validate({ params: idParams }), getVideoById)
  .put(requireAuth, validate({ params: idParams, body: putVideoBody }), updateVideo)
  .patch(requireAuth, validate({ params: idParams, body: patchVideoBody }), patchVideo)
  .delete(requireAuth, validate({ params: idParams }), deleteVideo);
 
export default router;
