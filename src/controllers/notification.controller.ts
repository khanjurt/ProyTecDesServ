import type { Request, Response } from "express";
import { NotificationModel } from "../models/Notification.model";
import { VideoModel } from "../models/Video.model";
import * as notificationService from "../services/notification.service";

/*
 * Notificaciones del usuario con sesión. Son datos personales: cada quien solo ve y marca las suyas,
 * y una notificación ajena responde 404 (igual que las reacciones), para no revelar que existe.
 */

// GET /api/notifications?page=&limit=&unread=
// Más recientes primero, paginadas, con el conteo de no leídas (para la insignia del navbar).
export const getMyNotifications = async (req: Request, res: Response) => {
  const me = req.user!;
  const { page, limit, unread } = res.locals.query;

  const filter: Record<string, unknown> = { recipient: me._id };
  if (unread === "true") filter.read = false;
  if (unread === "false") filter.read = true;

  const [notificaciones, total, unreadCount] = await Promise.all([
    NotificationModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    NotificationModel.countDocuments(filter),
    NotificationModel.countDocuments({ recipient: me._id, read: false }),
  ]);

  // Título actual de cada video, para mostrar "comentó en tu video «...»" aunque el título haya cambiado
  const videoIds = [...new Set(notificaciones.filter((n) => n.video).map((n) => String(n.video)))];
  const videos = await VideoModel.find({ _id: { $in: videoIds } }).select("title").lean();
  const titulos = new Map(videos.map((v) => [String(v._id), v.title]));

  res.status(200).json({
    data: notificaciones.map((n) => ({ ...n, videoTitle: n.video ? titulos.get(String(n.video)) ?? null : null })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    unreadCount,
  });
};

// PATCH /api/notifications/:id/read
export const markNotificationRead = async (req: Request, res: Response) => {
  res.status(200).json(await notificationService.markAsRead(String(req.params.id), req.user!._id));
};

// PATCH /api/notifications/read-all
export const markAllNotificationsRead = async (req: Request, res: Response) => {
  const updated = await notificationService.markAllAsRead(req.user!._id);
  res.status(200).json({ updated, unreadCount: 0 });
};
