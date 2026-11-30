import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import { UserModel, IUser } from "../models/User.model.js";
import { TokenModel } from "../models/Token.model.js";
import { AppError } from "../middleware/error.middleware.js";
import { signSessionToken, setSessionCookie, clearSessionCookie, takeLoginNext } from "../config/session.js";
import { DEFAULT_AFTER_LOGIN } from "../utils/redirect.js";
import {
  generateSecureToken,
  consumeToken,
  getVerifyTokenExpiry,
  getResetTokenExpiry,
} from "../utils/token.js";
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
} from "../services/mail.service.js";
import { getLogger, maskEmail } from "../config/logger.js";
import { notify } from "../services/notification.service.js";

const SALT_ROUNDS = 10;

export interface NewAccountData {
  username: string;
  email: string;
  password: string;
}

/**
 * Crea una cuenta con contraseña: rol "user", correo sin verificar y correo de verificación.
 * La usan POST /api/auth/register y el formulario de /register, para que las dos formas de registrarse hagan lo mismo.
 * - Si el usuario o el correo ya existen, el índice único lanza el error 11000; quien llama decide cómo responder.
 * - Si el correo de verificación no sale, la cuenta se crea igual: el usuario puede pedir otro desde su perfil.
 * Los datos deben llegar ya validados con registerBody.
 */
export async function createAccount({ username, email, password }: NewAccountData): Promise<IUser> {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // El rol y la verificación los decide el servidor, nunca el cliente
  const user = await UserModel.create({
    username,
    email,
    passwordHash,
    role: "user",
    emailVerified: false,
  });

  getLogger().info({ userId: String(user._id) }, "Usuario registrado");
  await notify({ recipient: user._id, type: "welcome" });

  // Token de verificación de un solo uso (32 bytes aleatorios); en la base solo queda su hash
  const { rawToken, tokenHash } = generateSecureToken();
  await TokenModel.create({
    tokenHash,
    userId: user._id,
    purpose: "verify-email",
    expiresAt: getVerifyTokenExpiry(),
  });

  // Envío del correo en segundo plano tolerante a fallos
  sendVerificationEmail(
    { email: user.email, username: user.username },
    rawToken
  ).catch((err) => {
    // esto solo atrapa un error inesperado al armar el correo
    getLogger("mail").error({ err, userId: String(user._id) }, "Error inesperado al preparar el correo de verificación");
  });

  return user;
}

/**
 * POST /api/auth/register
 * Crea un usuario nuevo con contraseña cifrada, rol 'user' y correo sin verificar, y le envía el correo de verificación.
 * Si el correo o el username ya existen, el error 11000 llega al error.middleware, que responde 409.
 */
export const register = async (req: Request, res: Response): Promise<void> => {
  const user = await createAccount(req.body);
  res.status(201).json(user);
};

/**
 * POST /api/auth/login
 * Inicia sesión verificando credenciales con bcrypt.
 * No bloquea el acceso si el correo no está verificado (el usuario puede entrar y ver qué le falta).
 */
export const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body;

  const user = await UserModel.findOne({ email }).select("+passwordHash");
  if (!user || !user.passwordHash) {
    throw new AppError(401, "Correo o contraseña incorrectos");
  }

  const esValida = await bcrypt.compare(password, user.passwordHash);
  if (!esValida) {
    throw new AppError(401, "Correo o contraseña incorrectos");
  }

  const token = signSessionToken(user);
  setSessionCookie(res, token);
  getLogger().info({ userId: String(user._id) }, "Inicio de sesión");

  res.status(200).json({ token, user });
};

/**
 * GET /api/auth/me
 * Retorna los datos del usuario autenticado en la sesión actual (incluye emailVerified, sin contraseña).
 */
export const me = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, "No autenticado");
  }
  res.status(200).json(req.user);
};

/**
 * POST /api/auth/logout
 * Invalida la sesión del cliente eliminando la cookie de autenticación.
 */
export const logout = async (_req: Request, res: Response): Promise<void> => {
  clearSessionCookie(res);
  res.status(200).json({ message: "Sesión cerrada correctamente" });
};

/**
 * POST /api/auth/verify-email o GET /api/auth/verify-email?token=...
 * Valida el token criptográfico de verificación, marca el usuario con emailVerified = true
 * e invalida el token consumido.
 */
export const verifyEmail = async (req: Request, res: Response): Promise<void> => {
  const token = (req.body?.token || req.query?.token) as string | undefined;

  if (!token || typeof token !== "string" || !token.trim()) {
    throw new AppError(400, "Token de verificación no proporcionado");
  }

  // Busca y marca el token como usado en una sola operación atomica
  // dos peticiones simultaneas con el mismo token no pueden consumirlo las dos
  const tokenDoc = await consumeToken(token, "verify-email");
  if (!tokenDoc) {
    throw new AppError(400, "Token de verificación inválido, expirado o ya utilizado");
  }

  // Actualizar el estado de verificación del usuario
  const user = await UserModel.findByIdAndUpdate(
    tokenDoc.userId,
    { emailVerified: true },
    { returnDocument: "after" }
  );

if (!user) {
    throw new AppError(404, "El usuario asociado al token no existe");
  }

  getLogger().info({ userId: String(user._id) }, "Correo verificado");

  // Si la petición proviene de un navegador web: con la sesión de ese mismo usuario va a su perfil,
  // y si no, al login; las dos páginas muestran el aviso de correo verificado.
  if (req.method === "GET" && req.accepts(["json", "html"]) === "html") {
    const esSuSesion = Boolean(req.user) && String(req.user!._id) === String(user._id);
    res.redirect(esSuSesion ? "/profile?verified=1" : "/login?verified=true");
    return;
  }

  res.status(200).json({
    message: "Correo electrónico verificado exitosamente",
    emailVerified: true,
  });
};

/**
 * POST /api/auth/change-password
 * Cambia la contraseña del usuario con sesión pidiendo la actual: si alguien usa una sesión abierta ajena,
 * no puede quedarse con la cuenta. Las cuentas creadas con Google (sin contraseña) la crean sin la actual.
 * Si la actual no coincide responde 400 en el campo currentPassword (no 401: la sesión sigue siendo válida).
 */
export const changePassword = async (req: Request, res: Response): Promise<void> => {
  const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword: string };
  const user = await UserModel.findById(req.user!._id).select("+passwordHash"); // el hash no se lee por defecto
  if (!user) throw new AppError(404, "Usuario no encontrado");

  if (user.passwordHash) {
    const correcta = Boolean(currentPassword) && (await bcrypt.compare(currentPassword!, user.passwordHash));
    if (!correcta) {
      throw new AppError(400, "Datos inválidos", [
        { field: "currentPassword", message: currentPassword ? "La contraseña actual no es correcta" : "Escribe tu contraseña actual" },
      ]);
    }
  }

  const creada = !user.passwordHash;
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();
  getLogger().info({ userId: String(user._id) }, creada ? "Contraseña creada (cuenta de Google)" : "Contraseña cambiada");
  res.status(200).json({ message: creada ? "Contraseña creada correctamente" : "Contraseña actualizada correctamente" });
};

/**
 * POST /api/auth/resend-verification
 * Reenvía un nuevo correo de verificación invalidando cualquier token previo pendiente.
 * Si el usuario ya está verificado, responde 200 informativo sin reenviar.
 */
export const resendVerification = async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, "No autenticado");
  }

  const user = await UserModel.findById(req.user._id);
  if (!user) {
    throw new AppError(404, "Usuario no encontrado");
  }

  if (user.emailVerified) {
    getLogger().debug({ userId: String(user._id) }, "Reenvío de verificación omitido: el correo ya está verificado");
    res.status(200).json({
      message: "El correo ya se encuentra verificado",
      emailVerified: true,
    });
    return;
  }

  // Invalidar tokens previos de verificación para este usuario
  await TokenModel.deleteMany({
    userId: user._id,
    purpose: "verify-email",
  });

  // Generar nuevo token con vigencia de 24 horas
  const { rawToken, tokenHash } = generateSecureToken();
  await TokenModel.create({
    tokenHash,
    userId: user._id,
    purpose: "verify-email",
    expiresAt: getVerifyTokenExpiry(),
  });

  getLogger().info({ userId: String(user._id) }, "Enlace de verificación reenviado");

  // Enviar correo de verificación
  sendVerificationEmail(
    { email: user.email, username: user.username },
    rawToken
  ).catch((err) => {
    getLogger("mail").error({ err, userId: String(user._id) }, "Error inesperado al preparar el correo de verificación");
  });

  res.status(200).json({
    message: "Correo de verificación reenviado exitosamente",
  });
};

export const FORGOT_PASSWORD_MESSAGE =
  "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña";

/**
 * Logica de "olvide mi contraseña" esta es compartida por el API y la vista /forgot-password.
 * Si el correo ya existe, invalida los enlaces anteriores, crea uno nuevo y envia el correo
 * No se devuelve nada, quien la llama responde siempre lo mismo para no revelar que correos tienen cuenta.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await UserModel.findOne({ email });

  if (!user) {
    // Solo queda registrada en el log, la respuesta es la misma para no revelar que correos tienen cuenta
    getLogger().info({ email: maskEmail(email) }, "Recuperación solicitada para un correo no registrado");
    return;
  }

  // Invalida cualquier token anterior de restablecimiento para este usuario
  await TokenModel.deleteMany({ userId: user._id, purpose: "reset-password" });

  const { rawToken, tokenHash } = generateSecureToken();
  await TokenModel.create({
    tokenHash,
    userId: user._id,
    purpose: "reset-password",
    expiresAt: getResetTokenExpiry(),
  });

  getLogger().info({ userId: String(user._id) }, "Enlace de restablecimiento de contraseña generado");

  sendPasswordResetEmail({ email: user.email, username: user.username }, rawToken).catch((err) => {
    getLogger("mail").error({ err, userId: String(user._id) }, "Error inesperado al preparar el correo de recuperación");
  });
}

export type PasswordResetResult = "ok" | "invalid-token" | "user-not-found";

/**
 * Logica de restablecimiento de contraseña, es la misma en el API y la vista /reset-password
 * Consume el token una sola vez, de forma atomica (reversible en caso de error) y guarda la nueva contraseña con bcrypt
 * La contraseña debe llegar ya validada con resetPasswordBody
 */
export async function applyPasswordReset(token: string, password: string): Promise<PasswordResetResult> {
  // Si dos peticiones llegan a la vez con el mismo token, solo una cambia la contraseña
  const tokenDoc = await consumeToken(token, "reset-password");
  if (!tokenDoc) return "invalid-token";

  const user = await UserModel.findById(tokenDoc.userId);
  if (!user) return "user-not-found";

  user.passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  await user.save();

  getLogger().info({ userId: String(user._id) }, "Contraseña restablecida");
  return "ok";
}

/**
 * POST /api/auth/forgot-password
 * Responde SIEMPRE 200 con el mismo mensaje generico para evitar la enumeracion de cuentas
 */
export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  await requestPasswordReset(req.body.email);
  res.status(200).json({ message: FORGOT_PASSWORD_MESSAGE });
};

/**
 * POST /api/auth/reset-password
 * Restablece la contraseña utilizando el token de un solo uso recibido en el correo
 */
export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  const result = await applyPasswordReset(req.body.token, req.body.password);

  if (result === "invalid-token") {
    throw new AppError(400, "Token de recuperación inválido, expirado o ya utilizado");
  }
  if (result === "user-not-found") {
    throw new AppError(404, "El usuario asociado al token no existe");
  }

  res.status(200).json({ message: "Contraseña actualizada exitosamente" });
};

/**
 * Callback de Google OAuth 2.0
 * Genera el JWT del usuario autenticado y lo redirige a la página guardada en ?next= (o a /profile).
 */
export const googleCallback = async (req: Request, res: Response): Promise<void> => {
  // Se lee (y se borra) antes de revisar el usuario. Si Google rechaza el acceso, passport redirige a
  // /login?error=oauth sin llegar aquí; en ese caso la cookie expira sola y el siguiente intento la reemplaza.
  const destino = takeLoginNext(req, res);

  const user = req.user as IUser;
  if (!user) {
    res.redirect("/login?error=oauth");
    return;
  }

  setSessionCookie(res, signSessionToken(user));
  getLogger().info({ userId: String(user._id) }, "Inicio de sesión con Google");

  // Regresa a la página desde la que se pidió iniciar sesión, o al perfil
  res.redirect(destino ?? DEFAULT_AFTER_LOGIN);
};
