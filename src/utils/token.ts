import crypto from "crypto";
import { TokenModel } from "../models/Token.model.js";
import type { IToken, TokenPurpose } from "../models/Token.model.js";

export interface GeneratedToken {
  rawToken: string;
  tokenHash: string;
}

/**
 * Genera un token aleatorio criptográficamente seguro de 32 bytes (64 caracteres hex)
 * y su correspondiente hash SHA-256 para almacenamiento en base de datos.
 * El token en claro viaja únicamente en el correo; en la base de datos se guarda solo el hash.
 */
export function generateSecureToken(): GeneratedToken {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  return { rawToken, tokenHash };
}

/**
 * Calcula el hash SHA-256 en hexadecimal de un token en texto claro.
 */
export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

/**
 * Utiliza el token una sola vez y evita que pueda reutilizarse
 * Busca el token por su hash y proposito, verificando que no haya sido usado ni haya expirado
 * Marca el token como usado en la misma operacion para evitar que dos peticiones puedan utilizarlo al mismo tiempo
 * Si el token no existe, ya fue utilizado o expiro, devuelve null.
 */
export async function consumeToken(rawToken: string, purpose: TokenPurpose): Promise<IToken | null> {
  const now = new Date();
  return TokenModel.findOneAndUpdate(
    { tokenHash: hashToken(rawToken), purpose, usedAt: null, expiresAt: { $gt: now } },
    { $set: { usedAt: now } },
    { returnDocument: "after" }
  );
}

/**
 * Convierte un string de duración (ej. "24h", "1h", "30m", o milisegundos) a una fecha de expiración futura.
 */
export function parseDurationToExpiry(durationStr: string | undefined, defaultMs: number): Date {
  if (!durationStr) {
    return new Date(Date.now() + defaultMs);
  }

  const trimmed = durationStr.trim();
  const match = trimmed.match(/^(\d+)([smhd])?$/i);

  if (!match) {
    const numeric = Number(trimmed);
    if (!isNaN(numeric) && numeric > 0) {
      return new Date(Date.now() + numeric);
    }
    return new Date(Date.now() + defaultMs);
  }

  const value = parseInt(match[1], 10);
  const unit = (match[2] || "ms").toLowerCase();

  let ms = defaultMs;
  switch (unit) {
    case "s":
      ms = value * 1000;
      break;
    case "m":
      ms = value * 60 * 1000;
      break;
    case "h":
      ms = value * 60 * 60 * 1000;
      break;
    case "d":
      ms = value * 24 * 60 * 60 * 1000;
      break;
    default:
      ms = value;
  }

  return new Date(Date.now() + ms);
}

// 24 horas por defecto para verificación de correo
export function getVerifyTokenExpiry(): Date {
  return parseDurationToExpiry(process.env.VERIFY_TOKEN_TTL, 24 * 60 * 60 * 1000);
}

// 1 hora por defecto para recuperación de contraseña
export function getResetTokenExpiry(): Date {
  return parseDurationToExpiry(process.env.RESET_TOKEN_TTL, 60 * 60 * 1000);
}
