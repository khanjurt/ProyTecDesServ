import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import { VideoModel } from "../models/Video.model";
import { UserModel } from "../models/User.model";
import { CategoryModel } from "../models/Category.model";
import { CommentModel } from "../models/Comment.model";
import { signSessionToken, setSessionCookie, clearSessionCookie } from "../config/session.js";
import { getLogger, maskEmail } from "../config/logger.js";
import { duplicateKeyFields } from "../middleware/error.middleware";
import {
  forgotPasswordBody,
  loginBody,
  registerBody,
  resetPasswordBody,
} from "../validators/user.validators";
import {
  applyPasswordReset,
  createAccount,
  FORGOT_PASSWORD_MESSAGE,
  requestPasswordReset,
} from "./auth.controller";
import { DEFAULT_AFTER_LOGIN, loginUrl, registerUrl, safeRedirectPath, withNext } from "../utils/redirect";

/* ==========================================================================
   AYUDAS PARA LOS FORMULARIOS
   ========================================================================== */

// Primer mensaje de cada campo con error, para mostrarlo junto a su campo en el formulario
function erroresPorCampo(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const issue of issues) {
    const campo = String(issue.path[0] ?? "form");
    errores[campo] ??= issue.message;
  }
  return errores;
}

// Un campo de un formulario como texto (lo que no sea texto se trata como vacío)
function texto(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

// Enlaces de la página de login y registro que conservan el destino (?next=)
function enlacesDeAcceso(next: string | null) {
  return {
    next,
    googleUrl: withNext("/api/auth/google", next),
    loginHref: loginUrl(next),
    registerHref: registerUrl(next),
  };
}

const MENSAJES_DUPLICADO: Record<string, string> = {
  username: "Ese nombre de usuario ya está en uso. Elige otro.",
  email: "Ya existe una cuenta con ese correo. Inicia sesión o recupera tu contraseña.",
};

/* ==========================================================================
   LOGIN Y REGISTRO
   Los errores se muestran en el mismo formulario y se conservan los datos escritos (menos la contraseña).
   ========================================================================== */

// GET /login?next=
export function loginPage(req: Request, res: Response) {
  res.render("auth/login", {
    title: "Iniciar sesión",
    ...enlacesDeAcceso(safeRedirectPath(req.query.next)),
    error: req.query.error === "oauth" ? "No fue posible iniciar sesión con Google. Inténtalo de nuevo." : "",
    registered: req.query.registered === "1",
    verified: req.query.verified === "true",
    passwordReset: req.query.reset === "1",
  });
}

// GET /register?next=
export function registerPage(req: Request, res: Response) {
  res.render("auth/register", {
    title: "Crear cuenta",
    ...enlacesDeAcceso(safeRedirectPath(req.query.next)),
  });
}

// POST /login: valida, revisa la contraseña y regresa a la página de origen (?next=) o al perfil
export async function loginView(req: Request, res: Response) {
  const next = safeRedirectPath(req.body?.next);
  const email = texto(req.body?.email);

  const mostrarFormulario = (status: number, datos: { errores?: Record<string, string>; error?: string }) =>
    res.status(status).render("auth/login", { title: "Iniciar sesión", email, ...enlacesDeAcceso(next), ...datos });

  const parsed = loginBody.safeParse({ email, password: texto(req.body?.password) });
  if (!parsed.success) {
    mostrarFormulario(400, { errores: erroresPorCampo(parsed.error.issues) });
    return;
  }

  const user = await UserModel.findOne({ email: parsed.data.email }).select("+passwordHash");
  const validPassword = user?.passwordHash ? await bcrypt.compare(parsed.data.password, user.passwordHash) : false;
  if (!user || !validPassword) {
    // Mismo mensaje si el correo no existe o la contraseña está mal, para no revelar qué correos tienen cuenta
    getLogger().warn({ email: maskEmail(parsed.data.email) }, "Inicio de sesión fallido (vistas)");
    mostrarFormulario(401, { error: "Correo o contraseña incorrectos." });
    return;
  }

  setSessionCookie(res, signSessionToken(user));
  getLogger().info({ userId: String(user._id) }, "Inicio de sesión (vistas)");
  res.redirect(next ?? DEFAULT_AFTER_LOGIN);
}

// POST /register: mismas reglas que POST /api/auth/register, más la confirmación de la contraseña
export async function registerView(req: Request, res: Response) {
  const next = safeRedirectPath(req.body?.next);
  const username = texto(req.body?.username);
  const email = texto(req.body?.email);
  const password = texto(req.body?.password);

  const mostrarFormulario = (status: number, errores: Record<string, string>) =>
    res.status(status).render("auth/register", { title: "Crear cuenta", username, email, errores, ...enlacesDeAcceso(next) });

  const parsed = registerBody.safeParse({ username, email, password });
  const errores = parsed.success ? {} : erroresPorCampo(parsed.error.issues);
  if (!errores.password && password !== texto(req.body?.passwordConfirm)) {
    errores.passwordConfirm = "Las contraseñas no coinciden";
  }
  if (!parsed.success || Object.keys(errores).length > 0) {
    mostrarFormulario(400, errores);
    return;
  }

  try {
    // Crea la cuenta y envía el correo de verificación, igual que el API
    await createAccount(parsed.data);
  } catch (err) {
    const campos = duplicateKeyFields(err);
    if (!campos) throw err;
    const duplicados: Record<string, string> = {};
    for (const campo of campos) duplicados[campo] = MENSAJES_DUPLICADO[campo] ?? "Ya está en uso.";
    if (campos.length === 0) duplicados.form = "Ese nombre de usuario o correo ya está registrado.";
    mostrarFormulario(409, duplicados);
    return;
  }

  // Al login con el aviso de cuenta creada, conservando el destino
  const destino = next ? `&next=${encodeURIComponent(next)}` : "";
  res.redirect(`/login?registered=1${destino}`);
}

export async function profilePage(req: Request, res: Response) {
  const user = req.user!;
  const [videos, categorias, conContrasena] = await Promise.all([
    VideoModel.find({ "author.userId": user._id }).sort({ publishedAt: -1 }).lean(),
    CategoryModel.find().sort({ name: 1 }).lean(),
    // Las cuentas creadas con Google no tienen contraseña: el formulario dice "Crear contraseña" y no pide la actual
    UserModel.exists({ _id: user._id, passwordHash: { $exists: true, $ne: null } }),
  ]);
  res.render("user/profile", {
    title: "Mi perfil",
    user: user.toJSON(),
    videos,
    categorias,
    tieneContrasena: Boolean(conContrasena),
    // Llega desde el enlace de verificación del correo (GET /api/auth/verify-email con la sesión de este usuario)
    recienVerificado: req.query.verified === "1",
  });
}

// GET /admin?page=&role=
// Métricas, usuarios de 10 en 10 (con filtro por rol) y categorías. Las acciones (cambiar rol, eliminar,
// categorías) las hace public/js/paginas/admin.js llamando al API.
export const USUARIOS_POR_PAGINA = 10;

export async function adminPage(req: Request, res: Response) {
  const { page, role } = res.locals.query as { page: number; role?: "user" | "admin" };
  const filtro = role ? { role } : {};

  const [users, videos, categories, comments, totalFiltrados, categorias, usuarios] = await Promise.all([
    UserModel.countDocuments(),
    VideoModel.countDocuments(),
    CategoryModel.countDocuments(),
    CommentModel.countDocuments(),
    UserModel.countDocuments(filtro),
    CategoryModel.find().sort({ name: 1 }).lean(),
    UserModel.find(filtro)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * USUARIOS_POR_PAGINA)
      .limit(USUARIOS_POR_PAGINA)
      .lean(),
  ]);

  const paginas = Math.max(1, Math.ceil(totalFiltrados / USUARIOS_POR_PAGINA));
  const url = (n: number) => `/admin?page=${n}${role ? `&role=${role}` : ""}#usuarios`;
  const yo = String(req.user!._id);

  res.render("admin/dashboard", {
    title: "Panel de administración",
    users,
    videos,
    categories,
    comments,
    role: role ?? "",
    totalFiltrados,
    usuarios: usuarios.map((u: { _id: unknown }) => ({ ...u, esYo: String(u._id) === yo })),
    categorias,
    pagina: page,
    paginas,
    anterior: page > 1 ? url(page - 1) : null,
    siguiente: page < paginas ? url(page + 1) : null,
  });
}

export function logoutView(_req: Request, res: Response) {
  clearSessionCookie(res);
  res.redirect("/");
}

// RECUPERAR CONTRASEÑA - Vistas
// Usan la misma logica que POST /api/auth/forgot-password y /api/auth/reset-password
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
