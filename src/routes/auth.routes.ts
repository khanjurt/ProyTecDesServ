import { Router } from "express";
import passport from "passport";
import { login, register, me, logout, googleCallback } from "../controllers/auth.controller.js";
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

// Flujo OAuth 2.0 con Google
router.get("/google", passport.authenticate("google", { scope: ["profile", "email"], session: false }));
router.get(
  "/google/callback",
  passport.authenticate("google", { failureRedirect: "/login?error=oauth", session: false }),
  googleCallback
);

export default router;
