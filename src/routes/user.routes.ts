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
import { requireAuth, allowRoles } from "../middleware/auth.middleware";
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
  .post(requireAuth, allowRoles("admin"), validate({ body: createUserBody }), createUser);

router.get("/:id/videos", validate({ params: idParams }), getUserVideos);

router
  .route("/:id")
  .get(validate({ params: idParams }), getUserById)
  .put(requireAuth, validate({ params: idParams, body: putUserBody }), updateUser)
  .patch(requireAuth, validate({ params: idParams, body: patchUserBody }), updateUser)
  .delete(requireAuth, validate({ params: idParams }), deleteUser);

export default router;
