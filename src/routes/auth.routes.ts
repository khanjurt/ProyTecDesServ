import { Router } from "express";
import { login, register, me, logout } from "../controllers/auth.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { loginBody, registerBody } from "../validators/user.validators.js";

const router = Router();

// Endpoints públicos de autenticación con credenciales
router.post("/register", validate({ body: registerBody }), register);
router.post("/login", validate({ body: loginBody }), login);

// Endpoints protegidos por sesión
router.get("/me", requireAuth, me);
router.post("/logout", requireAuth, logout);

export default router;
