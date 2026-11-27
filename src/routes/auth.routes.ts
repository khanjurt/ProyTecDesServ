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
  changePassword,
} from "../controllers/auth.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { AppError } from "../middleware/error.middleware.js";
import { isGoogleConfigured } from "../config/passport.js";
import { rememberLoginNext } from "../config/session.js";
import {
  loginBody,
  registerBody,
  verifyEmailBody,
  verifyEmailQuery,
  forgotPasswordBody,
  resetPasswordBody,
  changePasswordBody,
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
 *     summary: Crea una cuenta con correo y contraseña
 *     description: >-
 *       Público. Crea un usuario con rol `user` y `emailVerified: false`, y le envía el correo de verificación
 *       (el enlace expira según `VERIFY_TOKEN_TTL`, 24 h por defecto). Si el correo no sale, la cuenta se crea igual
 *       y el usuario puede pedir otro con `POST /auth/resend-verification`.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/RegisterInput' }
 *     responses:
 *       201:
 *         description: Cuenta creada (sin contraseña en la respuesta)
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/User' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       409: { $ref: '#/components/responses/Conflict' }
 */
router.post("/register", validate({ body: registerBody }), register);
/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Inicia sesión y devuelve el JWT
 *     description: >-
 *       Público. Devuelve el token para el botón **Authorize** y además deja la cookie de sesión `token` (httpOnly).
 *       Un usuario sin verificar sí puede iniciar sesión. Usuarios del seed: `admin@videohub.com` / `Admin123!`,
 *       `maria@videohub.com` / `Usuario123!` y `sin_verificar@videohub.com` / `Usuario123!`.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/LoginInput' }
 *     responses:
 *       200:
 *         description: Sesión iniciada
 *         headers:
 *           Set-Cookie:
 *             description: Cookie httpOnly `token` con el mismo JWT
 *             schema: { type: string }
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/LoginResponse' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401:
 *         description: Correo o contraseña incorrectos (también si la cuenta solo entra con Google)
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 *             example: { error: { message: 'Correo o contraseña incorrectos' } }
 */
router.post("/login", validate({ body: loginBody }), login);

// Verificación de correo electrónico (soporta POST con body o GET con query param desde el enlace del correo)
/**
 * @openapi
 * /auth/verify-email:
 *   post:
 *     tags: [Auth]
 *     summary: Verifica el correo con el token del enlace
 *     description: Público. El token es de un solo uso. Después de usarlo, `GET /auth/me` muestra `emailVerified` en `true`.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/TokenInput' }
 *     responses:
 *       200:
 *         description: Correo verificado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/VerifyEmailResponse' }
 *       400: { $ref: '#/components/responses/InvalidToken' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   get:
 *     tags: [Auth]
 *     summary: Verifica el correo desde el enlace del correo
 *     description: >-
 *       Público. Es la ruta del enlace que llega por correo. Si la abre un navegador (`Accept: text/html`), verifica
 *       y redirige a `/login?verified=true`; desde Try it out o Postman responde JSON.
 *     parameters:
 *       - in: query
 *         name: token
 *         required: true
 *         description: El valor de `token=` del enlace del correo
 *         schema: { type: string, minLength: 1, example: '3f9a8c1e5b7d2a4f6e8c0b1d3a5f7e9c2b4d6f8a0c1e3b5d7f9a2c4e6b8d0f1a' }
 *     responses:
 *       200:
 *         description: Correo verificado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/VerifyEmailResponse' }
 *       302:
 *         description: Solo desde un navegador. Redirige a `/login?verified=true`
 *         headers:
 *           Location:
 *             schema: { type: string, example: '/login?verified=true' }
 *       400: { $ref: '#/components/responses/InvalidToken' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router.post("/verify-email", validate({ body: verifyEmailBody }), verifyEmail);
router.get("/verify-email", validate({ query: verifyEmailQuery }), verifyEmail);

// Recuperación de contraseñas
/**
 * @openapi
 * /auth/forgot-password:
 *   post:
 *     tags: [Auth]
 *     summary: Pide el enlace para restablecer la contraseña
 *     description: >-
 *       Público. Responde siempre lo mismo, exista o no el correo, para no revelar qué correos tienen cuenta.
 *       Si existe, invalida los enlaces anteriores y envía uno nuevo a `APP_URL/reset-password?token=...`
 *       (expira según `RESET_TOKEN_TTL`, 1 h por defecto). Las cuentas que solo entran con Google también lo reciben
 *       y así pueden crear una contraseña.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ForgotPasswordInput' }
 *     responses:
 *       200:
 *         description: Mismo mensaje para cualquier correo bien escrito
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Message' }
 *             example: { message: 'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 */
router.post("/forgot-password", validate({ body: forgotPasswordBody }), forgotPassword);
/**
 * @openapi
 * /auth/reset-password:
 *   post:
 *     tags: [Auth]
 *     summary: Cambia la contraseña con el token del enlace
 *     description: >-
 *       Público. Valida la contraseña con las mismas reglas que el registro y la guarda con bcrypt. El token es de un
 *       solo uso; después, la contraseña anterior ya no sirve para iniciar sesión.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ResetPasswordInput' }
 *     responses:
 *       200:
 *         description: Contraseña actualizada
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Message' }
 *             example: { message: 'Contraseña actualizada exitosamente' }
 *       400:
 *         description: Datos inválidos, o el token es inválido, expiró o ya se usó
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 *             example: { error: { message: 'Token de recuperación inválido, expirado o ya utilizado' } }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router.post("/reset-password", validate({ body: resetPasswordBody }), resetPassword);

// Endpoints protegidos por sesión
/**
 * @openapi
 * /auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Usuario de la sesión actual
 *     description: Con sesión. Incluye `emailVerified`.
 *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
 *     responses:
 *       200:
 *         description: El usuario con sesión iniciada
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/User' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */
router.get("/me", requireAuth, me);
/**
 * @openapi
 * /auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Cierra la sesión (borra la cookie)
 *     description: Con sesión. Borra la cookie `token`. Un JWT ya copiado sigue siendo válido hasta que expira.
 *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
 *     responses:
 *       200:
 *         description: Sesión cerrada
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Message' }
 *             example: { message: 'Sesión cerrada correctamente' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */
router.post("/logout", requireAuth, logout);
/**
 * @openapi
 * /auth/resend-verification:
 *   post:
 *     tags: [Auth]
 *     summary: Reenvía el correo de verificación
 *     description: >-
 *       Con sesión. Invalida los enlaces anteriores y envía uno nuevo. Si el correo ya está verificado responde
 *       **200 sin enviar nada** (con `emailVerified: true`).
 *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
 *     responses:
 *       200:
 *         description: Correo reenviado, o aviso de que ya estaba verificado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ResendVerificationResponse' }
 *             examples:
 *               reenviado:
 *                 summary: Correo sin verificar
 *                 value: { message: 'Correo de verificación reenviado exitosamente' }
 *               yaVerificado:
 *                 summary: Correo ya verificado
 *                 value: { message: 'El correo ya se encuentra verificado', emailVerified: true }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */
router.post("/resend-verification", requireAuth, resendVerification);

/**
 * @openapi
 * /auth/change-password:
 *   post:
 *     tags: [Auth]
 *     summary: Cambia la contraseña del usuario con sesión
 *     description: >-
 *       Sesión. Pide la contraseña actual (`currentPassword`), para que una sesión abierta ajena no baste para
 *       quedarse con la cuenta. Las cuentas creadas con Google no tienen contraseña: la crean sin enviar la actual.
 *       Si la actual no coincide responde `400` en el campo `currentPassword` (la sesión sigue siendo válida).
 *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ChangePasswordInput' }
 *     responses:
 *       200:
 *         description: Contraseña actualizada (o creada, en una cuenta de Google)
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Message' }
 *             example: { message: 'Contraseña actualizada correctamente' }
 *       400:
 *         description: La contraseña actual no coincide o la nueva no cumple las reglas
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 *             example: { error: { message: 'Datos inválidos', details: [{ field: 'currentPassword', message: 'La contraseña actual no es correcta' }] } }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */
router.post("/change-password", requireAuth, validate({ body: changePasswordBody }), changePassword);

// Flujo OAuth 2.0 con Google
/**
 * @openapi
 * /auth/google:
 *   get:
 *     tags: [Auth]
 *     summary: Inicia sesión con Google (abrir en el navegador)
 *     description: >-
 *       Público. Redirige a la pantalla de Google, así que no funciona con Try it out: ábrela en otra pestaña
 *       (`/api/auth/google`). Al volver, el navegador queda con la cookie de sesión y Try it out ya la usa.
 *       Con `next`, al terminar regresa a esa página de VideoHub en lugar de `/profile`.
 *     parameters:
 *       - in: query
 *         name: next
 *         required: false
 *         description: >-
 *           Ruta interna a la que regresar después del login (p. ej. `/videos/6af4c0e503a61fa7d4c2076d`).
 *           Se ignora si no empieza con una sola `/`, si es una ruta del API o una página de acceso.
 *         schema: { type: string, example: '/videos/6af4c0e503a61fa7d4c2076d' }
 *     responses:
 *       302:
 *         description: Redirige a la pantalla de inicio de sesión de Google
 *       503: { $ref: '#/components/responses/GoogleNotConfigured' }
 */
// Guarda el ?next= (si es una ruta interna) para regresar ahí cuando Google termine
const rememberNext = (req: Request, res: Response, next: NextFunction): void => {
  rememberLoginNext(res, req.query.next);
  next();
};

router.get(
  "/google",
  requireGoogleConfigured,
  rememberNext,
  passport.authenticate("google", { scope: ["profile", "email"], session: false })
);
/**
 * @openapi
 * /auth/google/callback:
 *   get:
 *     tags: [Auth]
 *     summary: Regreso de Google (lo llama Google, no el cliente)
 *     description: >-
 *       Público. Google redirige aquí después del login. Si sale bien, deja la cookie de sesión y redirige a la
 *       página que se pidió con `next` en `/auth/google`, o a `/profile`; si falla, a `/login?error=oauth`. La
 *       cuenta queda verificada si Google marca el correo como verificado.
 *     responses:
 *       302:
 *         description: Redirige a la página de `next` o a `/profile` (éxito), o a `/login?error=oauth` (error)
 *       503: { $ref: '#/components/responses/GoogleNotConfigured' }
 */
router.get(
  "/google/callback",
  requireGoogleConfigured,
  passport.authenticate("google", { failureRedirect: "/login?error=oauth", session: false }),
  googleCallback
);

export default router;
