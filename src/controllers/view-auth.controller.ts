import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import { VideoModel } from "../models/Video.model";
import { UserModel } from "../models/User.model";
import { CategoryModel } from "../models/Category.model";
import { CommentModel } from "../models/Comment.model";
import { signSessionToken, setSessionCookie, clearSessionCookie } from "../config/session.js";
import { getLogger, maskEmail } from "../config/logger.js";
import { forgotPasswordBody, resetPasswordBody } from "../validators/user.validators";
import { applyPasswordReset, FORGOT_PASSWORD_MESSAGE, requestPasswordReset } from "./auth.controller";

export function loginPage(req: Request, res: Response) {
  res.render("auth/login", {
    title: "Iniciar sesión",
    error: 
      req.query.error === "1" 
      ? "Correo o contraseña incorrectos." 
      : req.query.error === "oauth"
        ? "No fue posible iniciar sesión con Google. Inténtalo de nuevo."
        : "",
    registered: req.query.registered === "1",
    verified: req.query.verified === "true",
    passwordReset: req.query.reset === "1",
  });
}

export function registerPage(_req: Request, res: Response) {
  res.render("auth/register", { title: "Crear cuenta" });
}

export async function loginView(req: Request, res: Response) {
  const { email, password } = req.body;
  const user = await UserModel.findOne({ email }).select("+passwordHash");
  const validPassword = user && user.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !validPassword) {
    getLogger().warn({ email: maskEmail(email) }, "Inicio de sesión fallido (vistas)");
    res.status(401).render("auth/login", {
      title: "Iniciar sesión",
      error: "Correo o contraseña incorrectos.",
      email,
    });
    return;
  }

  setSessionCookie(res, signSessionToken(user));
  getLogger().info({ userId: String(user._id) }, "Inicio de sesión (vistas)");
  res.redirect("/profile");
}

export async function registerView(req: Request, res: Response) {
  const { username, email, password } = req.body;
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await UserModel.create({ username, email, passwordHash });
  getLogger().info({ userId: String(user._id) }, "Usuario registrado (vistas)");
  res.redirect("/login?registered=1");
}

export async function profilePage(req: Request, res: Response) {
  const user = req.user!;
  const [videos, categorias] = await Promise.all([
    VideoModel.find({ "author.userId": user._id }).sort({ publishedAt: -1 }).lean(),
    CategoryModel.find().sort({ name: 1 }).lean(), 
  ]);
  res.render("user/profile", { title: "Mi perfil", user: user.toJSON(), videos, categorias });
}

export async function adminPage(_req: Request, res: Response) {
  const [users, videos, categories, comments, ultimosUsuarios] = await Promise.all([
    UserModel.countDocuments(),
    VideoModel.countDocuments(),
    CategoryModel.countDocuments(),
    CommentModel.countDocuments(),
    UserModel.find().sort({ createdAt: -1 }).limit(8).lean(),
  ]);
  res.render("admin/dashboard", { title: "Panel de administración", users, videos, categories, comments, ultimosUsuarios });
}

export function logoutView(_req: Request, res: Response) {
  clearSessionCookie(res);
  res.redirect("/");
}

// RECUPERAR CONTRASEÑA - Vistas
// Usan la misma logica que POST /api/auth/forgot-password y /api/auth/reset-password

function erroresPorCampo(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const issue of issues) {
    const campo = String(issue.path[0] ?? "form");
    errores[campo] ??= issue.message;
  }
  return errores;
}

// GET /forgot-password
export function forgotPasswordPage(_req: Request, res: Response) {
  res.render("auth/forgot-password", { title: "Recuperar contraseña" });
}

// POST /forgot-password, siempre muestra el mismo mensaje, exista o no el correo
export async function forgotPasswordView(req: Request, res: Response) {
  const parsed = forgotPasswordBody.safeParse({ email: req.body?.email ?? "" });
  if (!parsed.success) {
    res.status(400).render("auth/forgot-password", {
      title: "Recuperar contraseña",
      email: req.body?.email,
      errores: erroresPorCampo(parsed.error.issues),
    });
    return;
  }

  await requestPasswordReset(parsed.data.email);
  res.render("auth/forgot-password", { title: "Recuperar contraseña", enviado: FORGOT_PASSWORD_MESSAGE });
}

// El enlace lleva el token en la URL, no se manda en el Referer a ningun otro sitio
function sinReferer(res: Response) {
  res.set("Referrer-Policy", "no-referrer");
}

// GET /reset-password?token=...  el enlace del correo de recuperacion
export function resetPasswordPage(req: Request, res: Response) {
  sinReferer(res);
  const token = typeof req.query.token === "string" ? req.query.token.trim() : "";
  res.render("auth/reset-password", {
    title: "Restablecer contraseña",
    token,
    enlaceInvalido: !token,
  });
}

// POST /reset-password, valida con las mismas reglas del registro, cambia la contraseña y manda al login
export async function resetPasswordView(req: Request, res: Response) {
  sinReferer(res);
  const token = typeof req.body?.token === "string" ? req.body.token : "";
  const { password = "", passwordConfirm = "" } = req.body ?? {};

  const parsed = resetPasswordBody.safeParse({ token, password });
  const errores = parsed.success ? {} : erroresPorCampo(parsed.error.issues);
  if (!errores.password && password !== passwordConfirm) {
    errores.passwordConfirm = "Las contraseñas no coinciden";
  }

  if (errores.token) {
    res.status(400).render("auth/reset-password", { title: "Restablecer contraseña", enlaceInvalido: true });
    return;
  }
  if (Object.keys(errores).length > 0) {
    res.status(400).render("auth/reset-password", { title: "Restablecer contraseña", token, errores });
    return;
  }

  const result = await applyPasswordReset(token, password);
  if (result !== "ok") {
    // en token invalido, expirado o ya usado, se pide un enlace nuevo
    res.status(400).render("auth/reset-password", { title: "Restablecer contraseña", enlaceInvalido: true });
    return;
  }

  res.redirect("/login?reset=1");
}
