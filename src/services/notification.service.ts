import { getIO, syncUserRoleRooms } from "../config/socket.js";
import { getLogger } from "../config/logger.js";
import type { UserRole } from "../models/User.model.js";

export interface CommentCreatedEventPayload {
  type: "comment:created";
  commentId: string;
  videoId: string;
  videoTitle: string;
  author: {
    userId: string;
    username: string;
  };
  content: string;
  createdAt: string;
}

export interface VideoLikesUpdatedEventPayload {
  type: "video:likesUpdated";
  videoId: string;
  likesCount: number;
  action: "added" | "removed";
  updatedAt: string;
}

export interface ReactionReceivedEventPayload {
  type: "reaction:received";
  videoId: string;
  videoTitle: string;
  fromUsername: string;
  likesCount: number;
  createdAt: string;
}

export interface UserRoleChangedEventPayload {
  type: "user:roleChanged";
  userId: string;
  username: string;
  previousRole: UserRole;
  newRole: UserRole;
  changedBy: {
    userId: string;
    username: string;
  };
  updatedAt: string;
}

export interface VideoPublishedEventPayload {
  type: "video:published";
  videoId: string;
  title: string;
  category: {
    categoryId: string;
    name: string;
  };
  author: {
    userId: string;
    username: string;
  };
  publishedAt: string;
}

export interface VideoDeletedEventPayload {
  type: "video:deleted";
  videoId: string;
  title: string;
  deletedBy: {
    userId: string;
    username: string;
  };
  deletedAt: string;
}

/**
 * Emite el evento 'comment:created' tras confirmar el comentario en MongoDB.
 * Destinatarios: room pública del video, room privada de gestión y room personal del autor
 * del video (si quien comentó es otra persona). Socket.IO evita duplicados automáticamente.
 */
export function notifyCommentCreated(params: {
  commentId: string;
  videoId: string;
  videoTitle: string;
  videoAuthorId: string;
  author: { userId: string; username: string };
  content: string;
  createdAt: Date;
}): void {
  const io = getIO();
  if (!io) return;

  const payload: CommentCreatedEventPayload = {
    type: "comment:created",
    commentId: params.commentId,
    videoId: params.videoId,
    videoTitle: params.videoTitle,
    author: params.author,
    content: params.content,
    createdAt: params.createdAt.toISOString(),
  };

  const rooms = [`video:${params.videoId}`, `video:manage:${params.videoId}`];
  if (params.videoAuthorId !== params.author.userId) {
    rooms.push(`user:${params.videoAuthorId}`);
  }

  io.to(rooms).emit("comment:created", payload);
  getLogger("realtime").debug(
    { event: "comment:created", videoId: params.videoId, rooms },
    "Evento de comentario emitido"
  );
}

/**
 * Emite actualizaciones de likes tras confirmar la reacción en MongoDB:
 * - 'video:likesUpdated' (solo contador agregado, sin identidad del usuario) a quienes siguen el video.
 * - 'reaction:received' solo al autor del video (user:<authorId>) y su room de gestión si es un tercero.
 */
export function notifyReactionAdded(params: {
  videoId: string;
  videoTitle: string;
  videoAuthorId: string;
  actor: { userId: string; username: string };
  likesCount: number;
  createdAt: Date;
}): void {
  const io = getIO();
  if (!io) return;

  const log = getLogger("realtime");
  const countPayload: VideoLikesUpdatedEventPayload = {
    type: "video:likesUpdated",
    videoId: params.videoId,
    likesCount: params.likesCount,
    action: "added",
    updatedAt: params.createdAt.toISOString(),
  };

  io.to([`video:${params.videoId}`, `video:manage:${params.videoId}`]).emit(
    "video:likesUpdated",
    countPayload
  );

  if (params.videoAuthorId !== params.actor.userId) {
    const personalPayload: ReactionReceivedEventPayload = {
      type: "reaction:received",
      videoId: params.videoId,
      videoTitle: params.videoTitle,
      fromUsername: params.actor.username,
      likesCount: params.likesCount,
      createdAt: params.createdAt.toISOString(),
    };
    const ownerRooms = [`user:${params.videoAuthorId}`, `video:manage:${params.videoId}`];
    io.to(ownerRooms).emit("reaction:received", personalPayload);
    log.debug(
      { event: "reaction:received", videoId: params.videoId, rooms: ownerRooms },
      "Notificación personal de like emitida"
    );
  }
}

/**
 * Emite 'video:likesUpdated' tras eliminar una reacción en MongoDB.
 * No incluye la identidad de quien quitó el like para respetar la privacidad de las reacciones.
 */
export function notifyReactionRemoved(params: {
  videoId: string;
  likesCount: number;
}): void {
  const io = getIO();
  if (!io) return;

  const payload: VideoLikesUpdatedEventPayload = {
    type: "video:likesUpdated",
    videoId: params.videoId,
    likesCount: params.likesCount,
    action: "removed",
    updatedAt: new Date().toISOString(),
  };

  io.to([`video:${params.videoId}`, `video:manage:${params.videoId}`]).emit(
    "video:likesUpdated",
    payload
  );
  getLogger("realtime").debug(
    { event: "video:likesUpdated", videoId: params.videoId, action: "removed" },
    "Actualización de contador de likes emitida"
  );
}

/**
 * Sincroniza la pertenencia a role:admin de los sockets del usuario afectado y emite
 * 'user:roleChanged' únicamente al usuario afectado (user:<id>) y a los administradores (role:admin).
 */
export async function notifyUserRoleChanged(params: {
  targetUserId: string;
  username: string;
  previousRole: UserRole;
  newRole: UserRole;
  changedBy: { userId: string; username: string };
  updatedAt: Date;
}): Promise<void> {
  const io = getIO();
  if (!io) return;

  await syncUserRoleRooms(params.targetUserId, params.newRole);

  const payload: UserRoleChangedEventPayload = {
    type: "user:roleChanged",
    userId: params.targetUserId,
    username: params.username,
    previousRole: params.previousRole,
    newRole: params.newRole,
    changedBy: params.changedBy,
    updatedAt: params.updatedAt.toISOString(),
  };

  const rooms = [`user:${params.targetUserId}`, "role:admin"];
  io.to(rooms).emit("user:roleChanged", payload);
  getLogger("realtime").info(
    { event: "user:roleChanged", targetUserId: params.targetUserId, newRole: params.newRole },
    "Evento de cambio de rol emitido"
  );
}

/**
 * Emite 'video:published' a todos los clientes autenticados conectados (información pública del catálogo).
 */
export function notifyVideoPublished(params: {
  videoId: string;
  title: string;
  category: { categoryId: string; name: string };
  author: { userId: string; username: string };
  publishedAt: Date;
}): void {
  const io = getIO();
  if (!io) return;

  const payload: VideoPublishedEventPayload = {
    type: "video:published",
    videoId: params.videoId,
    title: params.title,
    category: params.category,
    author: params.author,
    publishedAt: params.publishedAt.toISOString(),
  };

  io.emit("video:published", payload);
  getLogger("realtime").debug(
    { event: "video:published", videoId: params.videoId },
    "Evento público de video publicado emitido"
  );
}

/**
 * Emite 'video:deleted' al autor, a quienes estén suscritos al video y a los administradores.
 */
export function notifyVideoDeleted(params: {
  videoId: string;
  title: string;
  videoAuthorId: string;
  deletedBy: { userId: string; username: string };
}): void {
  const io = getIO();
  if (!io) return;

  const payload: VideoDeletedEventPayload = {
    type: "video:deleted",
    videoId: params.videoId,
    title: params.title,
    deletedBy: params.deletedBy,
    deletedAt: new Date().toISOString(),
  };

  const rooms = [
    `user:${params.videoAuthorId}`,
    `video:${params.videoId}`,
    `video:manage:${params.videoId}`,
    "role:admin",
  ];
  io.to(rooms).emit("video:deleted", payload);
  getLogger("realtime").debug(
    { event: "video:deleted", videoId: params.videoId, rooms },
    "Evento de video eliminado emitido"
  );
}
