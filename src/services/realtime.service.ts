import { getIO, syncUserRoleRooms } from "../config/socket.js";
import { getLogger } from "../config/logger.js";
import type { NotificationType } from "../models/Notification.model.js";
import type { UserRole } from "../models/User.model.js";
import type { VideoVisibility } from "../models/Video.model.js";

/*
 * Emisión centralizada de eventos en tiempo real (Socket.IO) hacia rooms autorizadas.
 * Los servicios de dominio llaman a estas funciones únicamente después de confirmar
 * cada operación en MongoDB. Nunca se incluyen credenciales, tokens ni correos.
 */

export interface NotificationCreatedEventPayload {
  type: "notification:created";
  notificationId: string;
  notificationType: NotificationType;
  actor: { userId: string; username: string } | null;
  videoId: string | null;
  commentId: string | null;
  excerpt: string;
  createdAt: string;
}

export interface CommentCreatedEventPayload {
  type: "comment:created";
  commentId: string;
  videoId: string;
  videoTitle: string;
  parentId: string | null;
  author: { userId: string; username: string };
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
  changedBy: { userId: string; username: string };
  updatedAt: string;
}

export interface VideoPublishedEventPayload {
  type: "video:published";
  videoId: string;
  title: string;
  visibility: VideoVisibility;
  category: { categoryId: string; name: string };
  author: { userId: string; username: string };
  publishedAt: string;
}

export interface VideoDeletedEventPayload {
  type: "video:deleted";
  videoId: string;
  title: string;
  deletedBy: { userId: string; username: string } | null;
  deletedAt: string;
}

export interface VideoTranscribedEventPayload {
  type: "video:transcribed";
  videoId: string;
  title: string;
  language: string;
  preview: string;
  model: string;
  generatedAt: string;
}

/**
 * Envía en tiempo real una notificación recién persistida en MongoDB
 * exclusivamente a la room personal del destinatario (`user:<recipientId>`).
 */
export function emitNotificationCreated(params: {
  notificationId: string;
  recipientId: string;
  notificationType: NotificationType;
  actor: { userId: string; username: string } | null;
  videoId: string | null;
  commentId: string | null;
  excerpt: string;
  createdAt: Date;
}): void {
  const io = getIO();
  if (!io) return;

  const payload: NotificationCreatedEventPayload = {
    type: "notification:created",
    notificationId: params.notificationId,
    notificationType: params.notificationType,
    actor: params.actor,
    videoId: params.videoId,
    commentId: params.commentId,
    excerpt: params.excerpt,
    createdAt: params.createdAt.toISOString(),
  };

  const room = `user:${params.recipientId}`;
  io.to(room).emit("notification:created", payload);
  getLogger("realtime").debug(
    { event: "notification:created", notificationId: params.notificationId, room },
    "Notificación en tiempo real emitida"
  );
}

/**
 * Emite `comment:created` tras confirmar el comentario en MongoDB.
 * Destinatarios: room del video (`video:<id>`), room privada de gestión (`video:manage:<id>`)
 * y room personal del autor del video (`user:<videoAuthorId>`) si comentó otra persona.
 */
export function emitCommentCreated(params: {
  commentId: string;
  videoId: string;
  videoTitle: string;
  videoAuthorId: string;
  parentId: string | null;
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
    parentId: params.parentId,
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
 * - `video:likesUpdated` (solo contador agregado, sin identidad) a las rooms del video.
 * - `reaction:received` solo al autor del video (`user:<authorId>`) y `video:manage:<id>` si es un tercero.
 */
export function emitReactionAdded(params: {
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
 * Emite `video:likesUpdated` tras eliminar una reacción en MongoDB, sin revelar identidad.
 */
export function emitReactionRemoved(params: {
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
 * Sincroniza la pertenencia a `role:admin` y emite `user:roleChanged`
 * únicamente al usuario afectado (`user:<id>`) y a los administradores (`role:admin`).
 */
export async function emitUserRoleChanged(params: {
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
 * Emite `video:published`:
 * - Si el video es público: broadcast a todos los conectados (`io.emit`).
 * - Si el video es privado: únicamente al autor (`user:<authorId>`) y administradores (`role:admin`),
 *   nunca a terceros.
 */
export function emitVideoPublished(params: {
  videoId: string;
  title: string;
  visibility: VideoVisibility;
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
    visibility: params.visibility,
    category: params.category,
    author: params.author,
    publishedAt: params.publishedAt.toISOString(),
  };

  if (params.visibility === "private") {
    const rooms = [`user:${params.author.userId}`, "role:admin"];
    io.to(rooms).emit("video:published", payload);
    getLogger("realtime").debug(
      { event: "video:published", videoId: params.videoId, visibility: "private", rooms },
      "Evento privado de video publicado emitido solo a autor y admins"
    );
    return;
  }

  io.emit("video:published", payload);
  getLogger("realtime").debug(
    { event: "video:published", videoId: params.videoId, visibility: "public" },
    "Evento público de video publicado emitido"
  );
}

/**
 * Emite `video:deleted` al autor, a quienes estén suscritos al video y a los administradores.
 */
export function emitVideoDeleted(params: {
  videoId: string;
  title: string;
  videoAuthorId: string;
  deletedBy: { userId: string; username: string } | null;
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

/**
 * Emite `video:transcribed` tras guardar la transcripción de Groq Whisper en MongoDB.
 * Si el video es privado, solo se entrega al autor, su room de gestión y administradores.
 */
export function emitVideoTranscribed(params: {
  videoId: string;
  title: string;
  visibility: VideoVisibility;
  videoAuthorId: string;
  language: string;
  preview: string;
  model: string;
  generatedAt: Date;
}): void {
  const io = getIO();
  if (!io) return;

  const payload: VideoTranscribedEventPayload = {
    type: "video:transcribed",
    videoId: params.videoId,
    title: params.title,
    language: params.language,
    preview: params.preview,
    model: params.model,
    generatedAt: params.generatedAt.toISOString(),
  };

  const rooms =
    params.visibility === "private"
      ? [`user:${params.videoAuthorId}`, `video:manage:${params.videoId}`, "role:admin"]
      : [`user:${params.videoAuthorId}`, `video:${params.videoId}`, `video:manage:${params.videoId}`];

  io.to(rooms).emit("video:transcribed", payload);
  getLogger("realtime").debug(
    { event: "video:transcribed", videoId: params.videoId, visibility: params.visibility, rooms },
    "Evento de transcripción completada emitido"
  );
}
