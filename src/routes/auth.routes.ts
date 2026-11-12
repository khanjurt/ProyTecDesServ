import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import passport from "passport";
import {
  login,
  register,
  me,
  logout,
  googleCallback,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
} from "../controllers/auth.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { AppError } from "../middleware/error.middleware.js";
import { isGoogleConfigured } from "../config/passport.js";
import {
  loginBody,
  registerBody,
  verifyEmailBody,
  verifyEmailQuery,
  forgotPasswordBody,
  resetPasswordBody,
} from "../validators/user.validators.js";

const router = Router();

// Si faltan las credenciales de Google en el .env, el flujo OAuth responde 503 en lugar de fallar con un error interno
const requireGoogleConfigured = (_req: Request, _res: Response, next: NextFunction): void => {
  if (isGoogleConfigured()) return next();
  next(new AppError(503, "El inicio de sesión con Google no está configurado en el servidor"));
};

// Endpoints públicos de autenticación con credenciales
/**
 * @openapi
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Registrar un usuario
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [username, email, password]
 *             properties:
 *               username: { type: string, minLength: 3, maxLength: 30, example: nuevo_usuario }
 *               email: { type: string, format: email, example: nuevo@example.com }
 *               password: { type: string, minLength: 8, maxLength: 72, example: Password123! }
 *     responses:
 *       201: { description: Usuario creado, content: { application/json: { schema: { $ref: '#/components/schemas/User' } } } }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       409: { $ref: '#/components/responses/Conflict' }
 */
router.post("/register", validate({ body: registerBody }), register);
/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Iniciar sesión con correo y contraseña
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email, example: admin@videohub.com }
 *               password: { type: string, example: Admin123! }
 *     responses:
 *       200: { description: Sesión iniciada, content: { application/json: { schema: { $ref: '#/components/schemas/AuthResponse' } } } }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */
router.post("/login", validate({ body: loginBody }), login);

// Verificación de correo electrónico (soporta POST con body o GET con query param desde el enlace del correo)
/**
 * @openapi
 * /auth/verify-email:
 *   post:
 *     tags: [Auth]
 *     summary: Verificar correo electrónico
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token: { type: string }
 *     responses:
 *       200: { description: Correo verificado }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *   get:
 *     tags: [Auth]
 *     summary: Verificar correo desde el enlace recibido
 *     parameters:
 *       - in: query
 *         name: token
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Correo verificado }
 *       400: { $ref: '#/components/responses/BadRequest' }
 */
router.post("/verify-email", validate({ body: verifyEmailBody }), verifyEmail);
router.get("/verify-email", validate({ query: verifyEmailQuery }), verifyEmail);

// Recuperación de contraseñas
/**
 * @openapi
 * /auth/forgot-password:
 *   post:
 *     tags: [Auth]
 *     summary: Solicitar recuperación de contraseña
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email: { type: string, format: email }
 *     responses:
 *       200: { description: Respuesta genérica anti-enumeración }
 *       400: { $ref: '#/components/responses/BadRequest' }
 */
router.post("/forgot-password", validate({ body: forgotPasswordBody }), forgotPassword);
/**
 * @openapi
 * /auth/reset-password:
 *   post:
 *     tags: [Auth]
 *     summary: Restablecer contraseña con token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, password]
 *             properties:
 *               token: { type: string }
 *               password: { type: string, minLength: 8, maxLength: 72 }
 *     responses:
 *       200: { description: Contraseña actualizada }
 *       400: { $ref: '#/components/responses/BadRequest' }
 */
router.post("/reset-password", validate({ body: resetPasswordBody }), resetPassword);

// Endpoints protegidos por sesión
/**
 * @openapi
 * /auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Obtener el usuario de la sesión actual
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Usuario autenticado, content: { application/json: { schema: { $ref: '#/components/schemas/User' } } } }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */
router.get("/me", requireAuth, me);
/**
 * @openapi
 * /auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Cerrar sesión
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Sesión cerrada }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */
router.post("/logout", requireAuth, logout);
/**
 * @openapi
 * /auth/resend-verification:
 *   post:
 *     tags: [Auth]
 *     summary: Reenviar correo de verificación
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Correo reenviado o cuenta ya verificada }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */
router.post("/resend-verification", requireAuth, resendVerification);

// Flujo OAuth 2.0 con Google
router.get(
  "/google", 
  requireGoogleConfigured, 
  passport.authenticate("google", { scope: ["profile", "email"], session: false })
);
router.get(
  "/google/callback",
  requireGoogleConfigured,
  passport.authenticate("google", { failureRedirect: "/login?error=oauth", session: false }),
  googleCallback
);

export default router;
