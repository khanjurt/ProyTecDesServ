import type { Request, Response, NextFunction } from "express";
import type { IUser, UserRole } from "../models/User.model.js";
import { AppError } from "./error.middleware.js";
import { loginUrl } from "../utils/redirect.js";
import { authenticateSessionToken, extractSessionToken, SessionError } from "../services/auth-session.service.js";

// Se reexporta para no romper a quien ya lo importaba desde aquí
export type { JwtPayload } from "../services/auth-session.service.js";

declare global {
  namespace Express {
    interface User extends IUser {}
    interface Request {
      user?: IUser;
    }
  }
}

/** Token de sesión de una petición HTTP: encabezado Authorization: Bearer o cookie httpOnly "token". */
function tokenDe(req: Request): string | undefined {
  return extractSessionToken({ authorization: req.headers.authorization, cookies: req.cookies });
}

/**
 * Middleware que exige una sesión válida (token por encabezado 'Authorization: Bearer <token>' o en la
 * cookie httpOnly 'token'). Responde 401 si falta, si es inválido, si expiró o si el usuario ya no existe,
 * con code UNAUTHORIZED o TOKEN_EXPIRED. La validación vive en authenticateSessionToken para que cualquier
 * otro punto de entrada (por ejemplo, el tiempo real) use exactamente las mismas reglas.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await authenticateSessionToken(tokenDe(req));
    req.user = user;
    res.locals.user = user.toJSON();
    return next();
  } catch (error) {
    if (error instanceof SessionError) {
      return next(new AppError(401, error.message, undefined, error.code));
    }
    return next(error);
  }
}

/**
 * Middleware que autoriza el acceso únicamente a los roles especificados.
 * Responde 403 Forbidden si el rol del usuario autenticado no está en la lista.
 */
export function allowRoles(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError(401, "No autenticado"));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, "No tienes permiso para realizar esta acción"));
    }
    return next();
  };
}

/**
 * Middleware opcional para vistas públicas o rutas híbridas:
 * Si existe una sesión válida (cookie o header), inyecta req.user y res.locals.user
 * para que las plantillas Handlebars muestren el estado de sesión sin bloquear la petición si no existe.
 */
export async function optionalAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = tokenDe(req);
  if (!token) return next();
  try {
    const user = await authenticateSessionToken(token);
    req.user = user;
    res.locals.user = user.toJSON();
  } catch (error) {
    // Cookie inválida, vencida o de un usuario borrado: se limpia y se continúa como visitante.
    // Cualquier otro error (p. ej. la base de datos) también deja seguir como visitante, como antes.
    if (error instanceof SessionError) res.clearCookie("token");
  }
  return next();
}

/**
 * Middleware que protege las Vistas, si no hay sesion redirige al login de responder 401 en JSON
 * Usa req.user, que ya dejo optionalAuth (fue registrado globalmente en app.ts)
*/

export function requireAuthView(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    // Después de iniciar sesión regresa a la página que pidió (p. ej. /profile o /admin)
    res.redirect(loginUrl(req.originalUrl));
    return;
  }
  next();
}

/**
 * Middleware que verifica que el usuario autenticado tenga su correo verificado.
 * Si no está verificado, responde 403 Forbidden con code EMAIL_NOT_VERIFIED.
 * El login sigue funcionando normalmente; la restricción solo aplica a acciones como publicar videos.
 */
export function requireVerifiedEmail(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    return next(new AppError(401, "No autenticado"));
  }

  if (!req.user.emailVerified) {
    return next(
      new AppError(
        403,
        "Verifica tu correo para realizar esta acción",
        undefined,
        "EMAIL_NOT_VERIFIED"
      )
    );
  }

  return next();
}
