import jwt from "jsonwebtoken";
import { UserModel } from "../models/User.model.js";
import type { IUser, UserRole } from "../models/User.model.js";
import { SESSION_COOKIE } from "../config/session.js";

/*
 * Validacion de la sesion en un solo lugar. La usan requireAuth y optionalAuth, y es la que
 * debe usar cualquier otro punto de entrada que necesite saber quién es el usuario (por ejemplo, un canal
 * de tiempo real), asi las reglas del token (firma, vencimiento, usuario existente) no se copian.
 */

export interface JwtPayload {
  sub: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

// Por que no se aceptó una sesión. El code lo puede distinguir el cliente; el mensaje es para mostrarlo.
export type SessionErrorCode = "UNAUTHORIZED" | "TOKEN_EXPIRED";

export class SessionError extends Error {
  constructor(
    message: string,
    public readonly code: SessionErrorCode = "UNAUTHORIZED"
  ) {
    super(message);
    this.name = "SessionError";
  }
}

// Lee una cookie de un encabezado Cookie sin procesar ("a=1; token=xyz"). Devuelve undefined si no está.
export function cookieFromHeader(header: string | undefined, nombre: string): string | undefined {
  if (!header) return undefined;
  for (const parte of header.split(";")) {
    const separador = parte.indexOf("=");
    if (separador === -1) continue;
    if (parte.slice(0, separador).trim() !== nombre) continue;
    const valor = parte.slice(separador + 1).trim();
    try {
      return decodeURIComponent(valor);
    } catch {
      return valor;
    }
  }
  return undefined;
}

/**
 * Obtiene el token de sesión de donde venga. encabezado Authorization (Bearer), cookies ya interpretadas
 * (req.cookies de cookie-parser) o el encabezado Cookie sin procesar (para clientes sin cookie-parser).
 * El encabezado Authorization tiene prioridad, como en las rutas protegidas.
 */
export function extractSessionToken(fuente: {
  authorization?: string;
  cookies?: Record<string, string | undefined>;
  cookieHeader?: string;
}): string | undefined {
  const { authorization, cookies, cookieHeader } = fuente;
  if (authorization?.startsWith("Bearer ")) {
    const token = authorization.slice("Bearer ".length).trim();
    if (token) return token;
  }
  return cookies?.[SESSION_COOKIE] || cookieFromHeader(cookieHeader, SESSION_COOKIE) || undefined;
}

/**
 * Verifica un token de sesión y devuelve el usuario. Lanza SessionError si falta, es inválido, expiró
 * o el usuario ya no existe. Lanza Error (no SessionError) si el servidor no tiene JWT_SECRET: es un fallo
 * de configuración, no del cliente.
 */
export async function authenticateSessionToken(token: string | undefined): Promise<IUser> {
  if (!token) {
    throw new SessionError("No autenticado: token de sesión no proporcionado");
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET no configurado en el servidor");
  }

  let decoded: JwtPayload;
  try {
    decoded = jwt.verify(token, secret) as JwtPayload;
  } catch (err: unknown) {
    if ((err as { name?: string })?.name === "TokenExpiredError") {
      throw new SessionError("El token de sesión ha expirado", "TOKEN_EXPIRED");
    }
    throw new SessionError("Token de sesión inválido");
  }

  if (!decoded || !decoded.sub) {
    throw new SessionError("Token con estructura inválida");
  }

  const user = await UserModel.findById(decoded.sub);
  if (!user) {
    throw new SessionError("El usuario asociado a la sesión ya no existe");
  }
  return user;
}
