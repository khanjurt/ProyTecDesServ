import { Router } from "express";
import {
  getAllVideos,
  createVideo,
  getVideoById,
  updateVideo,
  patchVideo,
  deleteVideo,
} from "../controllers/video.controller";
 
const router = Router();
 
router.route("/").get(getAllVideos).post(createVideo);
 
router
  .route("/:id")
  .get(getVideoById)
  .put(updateVideo)
  .patch(patchVideo)
  .delete(deleteVideo);
 
export default router;
