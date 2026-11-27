import { Router } from "express";
import { home, listVideos, videoDetail, publicProfile } from "../controllers/view.controller";
import {
  loginPage,
  registerPage,
  logoutView,
  loginView,
  registerView,
  profilePage,
  adminPage,
  forgotPasswordPage,
  forgotPasswordView,
  resetPasswordPage,
  resetPasswordView,
} from "../controllers/view-auth.controller";
import { requireAuthView, allowRoles } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware";
import { idParams } from "../validators/common";
import { viewVideosQuery } from "../validators/video.validators";
import { adminPageQuery } from "../validators/user.validators";

const router = Router();

router.get("/", home);
// Login y registro validan dentro del controlador (no con validate) para mostrar los errores en el mismo
// formulario, igual que recuperar contraseña. Aceptan ?next= para regresar a la página de origen.
router.get("/login", loginPage);
router.post("/login", loginView);
router.get("/register", registerPage);
router.post("/register", registerView);
router.post("/logout", logoutView);

router.get("/forgot-password", forgotPasswordPage);
router.post("/forgot-password", forgotPasswordView);
router.get("/reset-password", resetPasswordPage);
router.post("/reset-password", resetPasswordView);
router.get("/profile", requireAuthView, profilePage);

// Vista solo para admin, sin sesion redirige a /login, con sesion de usuario normal responde 403
router.get("/admin", requireAuthView, allowRoles("admin"), validate({ query: adminPageQuery }), adminPage);
router.get("/videos", validate({ query: viewVideosQuery }), listVideos);
router.get("/videos/:id", validate({ params: idParams }), videoDetail);
router.get("/users/:id", validate({ params: idParams }), publicProfile);

export default router;
