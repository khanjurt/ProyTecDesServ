import type { Types } from "mongoose";
import { ReactionModel, type ReactionType } from "../models/Reaction.model.js";
import { VideoModel } from "../models/Video.model.js";
import { AppError } from "../middleware/error.middleware.js";
import { notify, removeNotifications } from "./notification.service.js";
import { emitReactionAdded, emitReactionRemoved } from "./realtime.service.js";

/*
 * Escrituras de reacciones ("me gusta" a videos): crear y quitar, con el contador del video y la notificación
 * al autor. Los permisos (quién puede ver o quitar cada reacción) se revisan antes, en las rutas.
 */

type Id = Types.ObjectId | string;

// Crea la reacción del usuario a un video, suma 1 al contador y avisa al autor (nunca si es su propio video). 
export async function addReaction(datos: { videoId: Id; type: ReactionType; user: { _id: Id; username: string } }) {
  const { videoId, type, user } = datos;
  const videoDoc = await VideoModel.findById(videoId).select("title author likesCount");
  if (!videoDoc) throw AppError.invalidReference("video", "El video especificado no existe");

  // El dueño de la reacción es el usuario con sesión, nunca viene del body
  const reaction = await ReactionModel.create({ video: videoId, user: user._id, type });
  const updatedVideo = await VideoModel.findByIdAndUpdate(
    videoId,
    { $inc: { likesCount: 1 } },
    { returnDocument: "after", timestamps: false }
  ).select("likesCount");
  await notify({ recipient: videoDoc.author.userId, type: "video_like", actor: user, video: videoDoc._id });
  emitReactionAdded({
    videoId: String(videoDoc._id),
    videoTitle: videoDoc.title,
    videoAuthorId: String(videoDoc.author.userId),
    actor: { userId: String(user._id), username: user.username },
    likesCount: updatedVideo?.likesCount ?? videoDoc.likesCount + 1,
    createdAt: reaction.createdAt ?? new Date(),
  });
  return reaction;
}

// Quita una reacción, resta 1 al contador (sin bajar de 0) y borra su notificación. 404 si no existe. 
export async function removeReaction(id: Id) {
  const reaction = await ReactionModel.findByIdAndDelete(id);
  if (!reaction) throw new AppError(404, "Reacción no encontrada");
  const updatedVideo = await VideoModel.findOneAndUpdate(
    { _id: reaction.video, likesCount: { $gt: 0 } },
    { $inc: { likesCount: -1 } },
    { returnDocument: "after", timestamps: false }
  ).select("likesCount");
  // Si se quita el me gusta, su notificación deja de tener sentido
  await removeNotifications({ type: "video_like", video: reaction.video, "actor.userId": reaction.user });
  const likesCount =
    updatedVideo?.likesCount ??
    (await VideoModel.findById(reaction.video).select("likesCount"))?.likesCount ??
    0;
  emitReactionRemoved({ videoId: String(reaction.video), likesCount });
  return reaction;
}
