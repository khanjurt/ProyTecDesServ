import type { Types } from "mongoose";
import { VideoModel } from "../models/Video.model.js";
import { CommentModel } from "../models/Comment.model.js";
import { CommentLikeModel } from "../models/CommentLike.model.js";
import { ReactionModel } from "../models/Reaction.model.js";
import { NotificationModel } from "../models/Notification.model.js";
import { AppError } from "../middleware/error.middleware.js";

/*
 * Borrado de videos en un solo lugar. Lo usan DELETE /api/videos/:id y el borrado de un usuario
 * (user.service), para que todo lo que depende de un video se limpie igual en los dos casos.
 */

type Id = Types.ObjectId | string;

/**
 * Borra lo que depende de los videos indicados: sus comentarios (con sus "me gusta"), sus reacciones y sus
 * notificaciones. No borra los videos en sí. Devuelve los ids de los comentarios borrados.
 */
export async function deleteVideoDependents(videoIds: Id[]): Promise<Types.ObjectId[]> {
  if (videoIds.length === 0) return [];
  const commentIds = await CommentModel.find({ video: { $in: videoIds } }).distinct("_id");
  await Promise.all([
    CommentModel.deleteMany({ video: { $in: videoIds } }),
    CommentLikeModel.deleteMany({ comment: { $in: commentIds } }),
    ReactionModel.deleteMany({ video: { $in: videoIds } }),
    NotificationModel.deleteMany({ video: { $in: videoIds } }),
  ]);
  return commentIds;
}

/**
 * Borra varios videos con todo lo que depende de ellos (primero lo que depende, después los videos).
 * Es el único lugar que borra documentos de videos: cualquier limpieza extra al borrar un video va aquí.
 */
export async function deleteVideosWithDependents(videoIds: Id[]): Promise<void> {
  if (videoIds.length === 0) return;
  await deleteVideoDependents(videoIds);
  await VideoModel.deleteMany({ _id: { $in: videoIds } });
}

// Borra un video con todo lo que depende de él. 404 si no existe. Devuelve el video borrado. 
export async function deleteVideo(id: Id) {
  const video = await VideoModel.findById(id);
  if (!video) throw new AppError(404, "Video no encontrado");
  await deleteVideosWithDependents([video._id]);
  return video;
}
