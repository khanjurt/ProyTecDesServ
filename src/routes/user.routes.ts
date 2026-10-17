import { Router } from "express";
import {
  getAllUsers,
  createUser,
  getUserById,
  updateUser,
  patchUser,
  deleteUser,
} from "../controllers/user.controller";
 
const router = Router();
 
router.route("/").get(getAllUsers).post(createUser);
 
router
  .route("/:id")
  .get(getUserById)
  .put(updateUser)
  .patch(patchUser)
  .delete(deleteUser);
 
export default router;
