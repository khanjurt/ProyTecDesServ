import { Router } from "express";
import { login, register } from "../controllers/auth.controller";
import { validate } from "../middleware/validate.middleware";
import { loginBody, registerBody } from "../validators/user.validators";

const router = Router();

router.post("/login", validate({ body: loginBody }), login);
router.post("/register", validate({ body: registerBody }), register);

export default router;
