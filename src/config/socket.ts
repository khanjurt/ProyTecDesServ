import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import { z } from "zod";
import { socketCorsOptions } from "./cors.js";
import { getLogger } from "./logger.js";
import {
  authenticateSessionToken,
  extractSessionToken,
  SessionError,
} from "../services/auth-session.service.js";
import { puedeGestionarVideo, puedeVerVideo } from "../middleware/ownership.middleware.js";
import { UserModel, type IUser, type UserRole } from "../models/User.model.js";
import { VideoModel } from "../models/Video.model.js";
import { objectId } from "../validators/common.js";

export interface SocketAckResponse {
  ok: boolean;
  room?: string;
  code?: string;
  message?: string;
}

type AckCallback = (response: SocketAckResponse) => void;

const videoRoomPayloadSchema = z.object({ videoId: objectId }).strict();

let ioInstance: Server | null = null;

/** Devuelve la instancia activa de Socket.IO, o null si aún no se inicializa. */
export function getIO(): Server | null {
  return ioInstance;
}

function sendAck(callback: unknown, response: SocketAckResponse): void {
  if (typeof callback === "function") {
    (callback as AckCallback)(response);
  }
}

/**
 * Extrae el JWT del handshake de Socket.IO sin exponerlo en logs:
 * 1) socket.handshake.auth.token (admite con o sin prefijo "Bearer ")
 * 2) encabezado Authorization: Bearer <token> o cookie de sesión httpOnly "token" (extractSessionToken)
 */
function extractHandshakeToken(socket: Socket): string | undefined {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === "string" && authToken.trim()) {
    const trimmed = authToken.trim();
    return trimmed.startsWith("Bearer ") ? trimmed.slice(7).trim() || undefined : trimmed;
  }

  return extractSessionToken({
    authorization: socket.handshake.headers.authorization,
    cookieHeader: socket.handshake.headers.cookie,
  });
}

/**
 * Inicializa el servidor de Socket.IO compartiendo el mismo servidor HTTP y puerto de Express.
 * Reutiliza authenticateSessionToken (la misma validación que requireAuth) y registra eventos en Pino sin tokens.
 */
export function initSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: socketCorsOptions(),
  });

  // Autenticación obligatoria en el handshake usando la misma lógica centralizada que requireAuth
  io.use(async (socket, next) => {
    const log = getLogger("realtime");
    try {
      const token = extractHandshakeToken(socket);
      const user = await authenticateSessionToken(token);
      socket.data.user = user;
      next();
    } catch (err) {
      const code = err instanceof SessionError ? err.code : "UNAUTHORIZED";
      const message = err instanceof SessionError ? err.message : "No autorizado";

      log.warn({ socketId: socket.id, code }, "Conexión Socket.IO rechazada");

      const authError = new Error(message) as Error & { data?: { code: string } };
      authError.data = { code };
      next(authError);
    }
  });

  io.on("connection", async (socket) => {
    const log = getLogger("realtime");
    const user = socket.data.user as IUser;
    const userId = String(user._id);

    // Room personal del usuario autenticado y room de rol para administradores
    await socket.join(`user:${userId}`);
    if (user.role === "admin") {
      await socket.join("role:admin");
    }

    log.info(
      { socketId: socket.id, userId, role: user.role },
      "Cliente Socket.IO conectado"
    );

    // Room de actividad de un video: respeta visibilidad (videos privados solo para autor o admin)
    socket.on("video:join", async (payload: unknown, callback?: unknown) => {
      const parsed = videoRoomPayloadSchema.safeParse(payload);
      if (!parsed.success) {
        sendAck(callback, {
          ok: false,
          code: "INVALID_ID",
          message: "videoId debe ser un ObjectId válido (24 caracteres hexadecimales)",
        });
        return;
      }

      try {
        const [currentUser, video] = await Promise.all([
          UserModel.findById(userId),
          VideoModel.findById(parsed.data.videoId).select("visibility author"),
        ]);

        if (!currentUser) {
          sendAck(callback, {
            ok: false,
            code: "UNAUTHORIZED",
            message: "El usuario asociado a la sesión ya no existe",
          });
          return;
        }
        socket.data.user = currentUser;

        if (!video || !puedeVerVideo(video, currentUser)) {
          sendAck(callback, {
            ok: false,
            code: "NOT_FOUND",
            message: "Video no encontrado",
          });
          return;
        }

        const room = `video:${parsed.data.videoId}`;
        await socket.join(room);
        log.debug({ socketId: socket.id, userId, room }, "Socket unido a room de video");
        sendAck(callback, { ok: true, room });
      } catch (err) {
        log.error({ err, socketId: socket.id, userId }, "Error al unirse a room de video");
        sendAck(callback, { ok: false, code: "INTERNAL_ERROR", message: "No se pudo unir a la room" });
      }
    });

    socket.on("video:leave", async (payload: unknown, callback?: unknown) => {
      const parsed = videoRoomPayloadSchema.safeParse(payload);
      if (!parsed.success) {
        sendAck(callback, {
          ok: false,
          code: "INVALID_ID",
          message: "videoId debe ser un ObjectId válido (24 caracteres hexadecimales)",
        });
        return;
      }

      const room = `video:${parsed.data.videoId}`;
      await socket.leave(room);
      log.debug({ socketId: socket.id, userId, room }, "Socket salió de room de video");
      sendAck(callback, { ok: true, room });
    });

    // Room privada de gestión/creador del video: solo autor del video o admin (ownership.middleware.ts)
    socket.on("video:manage:join", async (payload: unknown, callback?: unknown) => {
      const parsed = videoRoomPayloadSchema.safeParse(payload);
      if (!parsed.success) {
        sendAck(callback, {
          ok: false,
          code: "INVALID_ID",
          message: "videoId debe ser un ObjectId válido (24 caracteres hexadecimales)",
        });
        return;
      }

      try {
        const [currentUser, video] = await Promise.all([
          UserModel.findById(userId),
          VideoModel.findById(parsed.data.videoId).select("visibility author"),
        ]);

        if (!currentUser) {
          sendAck(callback, {
            ok: false,
            code: "UNAUTHORIZED",
            message: "El usuario asociado a la sesión ya no existe",
          });
          return;
        }
        socket.data.user = currentUser;

        if (!video) {
          sendAck(callback, {
            ok: false,
            code: "NOT_FOUND",
            message: "Video no encontrado",
          });
          return;
        }

        if (!puedeGestionarVideo(video, currentUser)) {
          log.warn(
            { socketId: socket.id, userId, videoId: parsed.data.videoId },
            "Acceso denegado a room privada de gestión de video ajeno"
          );
          // Si el video es privado, responde 404/NOT_FOUND para no revelar su existencia; si es público, FORBIDDEN
          const isPrivate = video.visibility === "private";
          sendAck(callback, {
            ok: false,
            code: isPrivate ? "NOT_FOUND" : "FORBIDDEN",
            message: isPrivate
              ? "Video no encontrado"
              : "Solo el autor del video o un administrador pueden unirse a esta room",
          });
          return;
        }

        const room = `video:manage:${parsed.data.videoId}`;
        await socket.join(room);
        log.info({ socketId: socket.id, userId, room }, "Socket unido a room privada de gestión");
        sendAck(callback, { ok: true, room });
      } catch (err) {
        log.error({ err, socketId: socket.id, userId }, "Error al unirse a room privada de gestión");
        sendAck(callback, { ok: false, code: "INTERNAL_ERROR", message: "No se pudo unir a la room" });
      }
    });

    socket.on("video:manage:leave", async (payload: unknown, callback?: unknown) => {
      const parsed = videoRoomPayloadSchema.safeParse(payload);
      if (!parsed.success) {
        sendAck(callback, {
          ok: false,
          code: "INVALID_ID",
          message: "videoId debe ser un ObjectId válido (24 caracteres hexadecimales)",
        });
        return;
      }

      const room = `video:manage:${parsed.data.videoId}`;
      await socket.leave(room);
      log.debug({ socketId: socket.id, userId, room }, "Socket salió de room privada de gestión");
      sendAck(callback, { ok: true, room });
    });

    socket.on("disconnect", (reason) => {
      log.info(
        { socketId: socket.id, userId, reason },
        "Cliente Socket.IO desconectado"
      );
    });
  });

  ioInstance = io;
  return io;
}

/**
 * Sincroniza la pertenencia a la room role:admin para sockets activos de un usuario
 * cuando un administrador cambia su rol en caliente.
 */
export async function syncUserRoleRooms(userId: string, newRole: UserRole): Promise<void> {
  if (!ioInstance) return;

  const sockets = await ioInstance.in(`user:${userId}`).fetchSockets();
  for (const socket of sockets) {
    if (socket.data.user) {
      socket.data.user.role = newRole;
    }
    if (newRole === "admin") {
      socket.join("role:admin");
    } else {
      socket.leave("role:admin");
    }
  }
}
