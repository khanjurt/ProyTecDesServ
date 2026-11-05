import { Router } from "express";
import { home, listVideos, videoDetail } from "../controllers/view.controller";
import { loginPage, registerPage, logoutView, loginView, registerView, profileView, adminView } from "../controllers/view-auth.controller";
import { validate } from "../middleware/validate.middleware";
import { idParams } from "../validators/common";
import { viewVideosQuery } from "../validators/video.validators";
import { loginBody, registerBody } from "../validators/user.validators";
import { requireAuth, allowRoles } from "../middleware/auth.middleware";

const router = Router();

router.get("/", home);
router.get("/login", loginPage);
router.post("/login", validate({ body: loginBody }), loginView);
router.get("/register", registerPage);
router.post("/register", validate({ body: registerBody }), registerView);
router.post("/logout", logoutView);
router.get("/profile", requireAuth, profileView);
router.get("/admin", requireAuth, allowRoles("admin"), adminView);
router.get("/videos", validate({ query: viewVideosQuery }), listVideos);
router.get("/videos/:id", validate({ params: idParams }), videoDetail);

export default router;
