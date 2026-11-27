import type { NextFunction, Request, Response } from "express";
import { loginUrl, registerUrl } from "../utils/redirect.js";
import { NotificationModel } from "../models/Notification.model.js";
import { getLogger } from "../config/logger.js";

/**
 * Enlaces de acceso para las plantillas (navbar y avisos de "inicia sesión").
 * En una página GET llevan ?next= con la página actual, para regresar a ella después de iniciar sesión.
 * En otros métodos, o si la página no es un destino válido (login, registro, /api...), van sin next.
 */
export function authLinks(req: Request, res: Response, next: NextFunction): void {
  const destino = req.method === "GET" ? req.originalUrl : null;
  res.locals.loginUrl = loginUrl(destino);
  res.locals.registerUrl = registerUrl(destino);
  next();
}

/**
 * Conteo de notificaciones sin leer para la insignia del navbar, en cada página (no en /api ni en /docs).
 * Va después de optionalAuth, que es quien pone res.locals.user. Si la consulta falla, la página se muestra
 * igual sin insignia: el conteo no es lo bastante importante como para responder un error.
 */
export async function notificationBadge(req: Request, res: Response, next: NextFunction): Promise<void> {
  res.locals.unreadNotifications = 0;
  const esPagina = req.method === "GET" && !req.path.startsWith("/api") && !req.path.startsWith("/docs");
  if (!esPagina || !req.user) return next();
  try {
    res.locals.unreadNotifications = await NotificationModel.countDocuments({ recipient: req.user._id, read: false });
  } catch (err) {
    getLogger("notifications").warn({ err }, "No se pudo contar las notificaciones sin leer para el navbar");
  }
  next();
}
