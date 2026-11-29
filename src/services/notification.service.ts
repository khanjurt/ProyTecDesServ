import type { Types } from "mongoose";
import { NotificationModel } from "../models/Notification.model.js";
import type { NotificationType } from "../models/Notification.model.js";
import { getLogger } from "../config/logger.js";
import { AppError } from "../middleware/error.middleware.js";
import { emitNotificationCreated } from "./realtime.service.js";

/*
 * Notificaciones: crearlas y borrarlas como efecto de otras acciones, y marcarlas como leídas.
 * Una notificación es un efecto secundario: si falla, la acción principal (comentar, dar me gusta, registrarse)
 * ya se hizo y no se revierte; el error solo queda en el log, igual que con los correos.
 */

type Id = Types.ObjectId | string;

export interface NotificationActor {
  _id: Id;
  username: string;
}

export interface NewNotification {
  recipient: Id;
  type: NotificationType;
  actor?: NotificationActor | null;
  video?: Id | null;
  comment?: Id | null;
  excerpt?: string;
}

const LONGITUD_EXTRACTO = 120;

// Inicio de un texto en una sola línea, para mostrarlo en la notificación. 
export function excerptOf(texto: string): string {
  const limpio = texto.replace(/\s+/g, " ").trim();
  return limpio.length > LONGITUD_EXTRACTO ? `${limpio.slice(0, LONGITUD_EXTRACTO - 1)}…` : limpio;
}

// Crea una notificación. Nunca notifica a quien hizo la acción sobre su propio contenido. 
export async function notify(datos: NewNotification): Promise<void> {
  if (datos.actor && String(datos.actor._id) === String(datos.recipient)) return;
  try {
    const creada = await NotificationModel.create({
      recipient: datos.recipient,
      type: datos.type,
      actor: datos.actor ? { userId: datos.actor._id, username: datos.actor.username } : null,
      video: datos.video ?? null,
      comment: datos.comment ?? null,
      excerpt: datos.excerpt ? excerptOf(datos.excerpt) : "",
    });
    emitNotificationCreated({
      notificationId: String(creada._id),
      recipientId: String(datos.recipient),
      notificationType: creada.type,
      actor: creada.actor ? { userId: String(creada.actor.userId), username: creada.actor.username } : null,
      videoId: creada.video ? String(creada.video) : null,
      commentId: creada.comment ? String(creada.comment) : null,
      excerpt: creada.excerpt,
      createdAt: creada.createdAt ?? new Date(),
    });
  } catch (err) {
    getLogger("notifications").error({ err, type: datos.type }, "No se pudo crear la notificación");
  }
}

/**
 * Marca como leída una notificación del usuario. Busca por id y destinatario a la vez: una notificación ajena
 * no se encuentra (404), igual que una que no existe, para no revelar que existe.
 */
export async function markAsRead(id: Id, userId: Id) {
  const notificacion = await NotificationModel.findOneAndUpdate(
    { _id: id, recipient: userId },
    { read: true },
    { returnDocument: "after" }
  );
  if (!notificacion) throw new AppError(404, "Notificación no encontrada");
  return notificacion;
}

// Marca como leídas todas las notificaciones sin leer del usuario. Devuelve cuántas cambiaron. 
export async function markAllAsRead(userId: Id): Promise<number> {
  const resultado = await NotificationModel.updateMany({ recipient: userId, read: false }, { read: true });
  return resultado.modifiedCount;
}

// Borra las notificaciones que cumplan el filtro (p. ej., la de un "me gusta" que se quitó). 
export async function removeNotifications(filtro: Record<string, unknown>): Promise<void> {
  try {
    await NotificationModel.deleteMany(filtro);
  } catch (err) {
    getLogger("notifications").error({ err }, "No se pudieron borrar notificaciones");
  }
}
