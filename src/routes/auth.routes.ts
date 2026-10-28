import { Router } from "express";
import { login } from "../controllers/auth.controller";
import { validate } from "../middleware/validate.middleware";
import { loginBody } from "../validators/user.validators";

const router = Router();

// Endpoint de autenticación (el registro de usuarios se realiza en POST /api/users)
router.post("/login", validate({ body: loginBody }), login);

export default router;
