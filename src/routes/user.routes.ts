import { Router } from "express";
import {
  getAllUsers,
  createUser,
  getUserById,
  getUserVideos,
  updateUser,
  deleteUser,
} from "../controllers/user.controller";
import { validate } from "../middleware/validate.middleware";
import { idParams } from "../validators/common";
import {
  createUserBody,
  listUsersQuery,
  patchUserBody,
  putUserBody,
} from "../validators/user.validators";
 
const router = Router();

router
  .route("/")
  .get(validate({ query: listUsersQuery }), getAllUsers)
  .post(validate({ body: createUserBody }), createUser);

router.get("/:id/videos", validate({ params: idParams }), getUserVideos);

router
  .route("/:id")
  .get(validate({ params: idParams }), getUserById)
  .put(validate({ params: idParams, body: putUserBody }), updateUser)
  .patch(validate({ params: idParams, body: patchUserBody }), updateUser)
  .delete(validate({ params: idParams }), deleteUser);

export default router;

