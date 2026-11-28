import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { UserModel, IUser, UserRole } from "../models/User.model.js";
import { SESSION_COOKIE } from "../config/session.js";
import { AppError } from "./error.middleware.js";

export interface JwtPayload {
  sub: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}


declare global {
  namespace Express {
    interface User extends IUser {}
    interface Request {
      user?: IUser;
    }
  }
}

/** Extrae el JWT de un encabezado 'Authorization: Bearer <token>'. */
export function extractBearerToken(authHeader?: string): string | undefined {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return undefined;
  }
  const token = authHeader.slice(7).trim();
  return token || undefined;
}

/** Extrae el JWT de sesión desde un encabezado Cookie sin procesar (usado en Socket.IO). */
export function extractTokenFromCookieHeader(cookieHeader?: string): string | undefined {
  if (!cookieHeader) return undefined;

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const name = part.slice(0, separator).trim();
    if (name !== SESSION_COOKIE) continue;

    const rawValue = part.slice(separator + 1).trim();
    if (!rawValue) return undefined;
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }
  return undefined;
}

/**
 * Valida un JWT de sesión y carga el usuario actualizado desde MongoDB.
 * Se reutiliza tanto en requireAuth (Express) como en el middleware de Socket.IO.
 */
export async function authenticateSessionToken(token: string | undefined): Promise<IUser> {
  if (!token) {
    throw new AppError(401, "No autenticado: token de sesión no proporcionado", undefined, "UNAUTHORIZED");
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new AppError(500, "JWT_SECRET no configurado en el servidor", undefined, "SERVER_CONFIG_ERROR");
  }

  let decoded: JwtPayload;
  try {
    decoded = jwt.verify(token, secret) as JwtPayload;
  } catch (err: any) {
    if (err?.name === "TokenExpiredError") {
      throw new AppError(401, "El token de sesión ha expirado", undefined, "TOKEN_EXPIRED");
    }
    throw new AppError(401, "Token de sesión inválido", undefined, "UNAUTHORIZED");
  }

  if (!decoded || !decoded.sub) {
    throw new AppError(401, "Token con estructura inválida", undefined, "UNAUTHORIZED");
  }

  const user = await UserModel.findById(decoded.sub);
  if (!user) {
    throw new AppError(401, "El usuario asociado a la sesión ya no existe", undefined, "UNAUTHORIZED");
  }

  return user;
}

/**
 * Middleware que verifica la presencia y validez de un token JWT
 * (recibido por encabezado 'Authorization: Bearer <token>' o en cookie httpOnly 'token').
 * Responde 401 si falta, si es inválido, si expiró o si el usuario referenciado ya no existe.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token =
      extractBearerToken(req.headers.authorization) ??
      (req.cookies?.[SESSION_COOKIE] as string | undefined);

    const user = await authenticateSessionToken(token);
    req.user = user;
    res.locals.user = user.toJSON();

    return next();
  } catch (error) {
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
  try {
    let token: string | undefined;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.split(" ")[1];
    } else if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    }

    if (!token || !process.env.JWT_SECRET) {
      return next();
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET) as JwtPayload;
      if (decoded && decoded.sub) {
        const user = await UserModel.findById(decoded.sub);
        if (user) {
          req.user = user;
          res.locals.user = user.toJSON();
        }
      }
    } catch {
      // Si la cookie es inválida o expiró, la limpiamos y continuamos como visitante
      res.clearCookie("token");
    }

    return next();
  } catch {
    return next();
  }
}

/**
 * Middleware que protege las Vistas, si no hay sesion redirige al login de responder 401 en JSON
 * Usa req.user, que ya dejo optionalAuth (fue registrado globalmente en app.ts)
*/

export function requireAuthView(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.redirect("/login");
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
