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
 
const router = Router();
 
router.route("/").get(validate({ query: listVideosQuery }), getAllVideos).post(validate({ body: createVideoBody }), createVideo);
 
router
  .route("/:id")
  .get(validate({ params: idParams }), getVideoById)
  .put(validate({ params: idParams, body: putVideoBody }), updateVideo)
  .patch(validate({ params: idParams, body: patchVideoBody }), patchVideo)
  .delete(validate({ params: idParams }), deleteVideo);
 
export default router;
