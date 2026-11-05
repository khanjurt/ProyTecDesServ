import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import { VideoModel } from "../models/Video.model";
import { UserModel } from "../models/User.model";
import { signToken, setAuthCookie } from "./auth.controller";
import { AppError } from "../middleware/error.middleware";
import { canManageResource } from "../middleware/auth.middleware";

export function loginPage(req: Request, res: Response) {
  res.render("auth/login", {
    title: "Iniciar sesión",
    error: req.query.error === "1" ? "Correo o contraseña incorrectos." : "",
    registered: req.query.registered === "1",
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
    res.status(401).render("auth/login", {
      title: "Iniciar sesión",
      error: "Correo o contraseña incorrectos.",
      email,
    });
    return;
  }

  setAuthCookie(res, signToken(user));
  const videos = await VideoModel.find({ "author.userId": user._id }).sort({ publishedAt: -1 }).lean();
  const profileUser = user.toJSON();
  res.locals.user = profileUser;
  res.render("user/profile", { title: "Mi perfil", user: profileUser, videos });
}

export async function registerView(req: Request, res: Response) {
  const { username, email, password } = req.body;
  const passwordHash = await bcrypt.hash(password, 10);
  await UserModel.create({ username, email, passwordHash });
  res.redirect("/login?registered=1");
}

export function logoutView(_req: Request, res: Response) {
  res.clearCookie("token");
  res.redirect("/");
}

export async function profileView(req: Request, res: Response) {
  if (!req.user) throw new AppError(401, "No autenticado");
  const videos = await VideoModel.find({ "author.userId": req.user._id }).sort({ publishedAt: -1 }).lean();
  res.render("user/profile", { title: "Mi perfil", user: req.user.toJSON(), videos });
}

export async function adminView(req: Request, res: Response) {
  if (!req.user || !canManageResource(req.user._id, req.user) || req.user.role !== "admin") {
    throw new AppError(403, "No tienes permiso para realizar esta acción");
  }
  const [users, videos] = await Promise.all([UserModel.countDocuments(), VideoModel.countDocuments()]);
  res.render("admin/dashboard", { title: "Panel de administración", users, videos });
}
