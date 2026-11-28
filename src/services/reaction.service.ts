import { ReactionModel, type IReaction, type ReactionType } from "../models/Reaction.model.js";
import { VideoModel } from "../models/Video.model.js";
import type { IUser } from "../models/User.model.js";
import { AppError } from "../middleware/error.middleware.js";
import { notifyReactionAdded, notifyReactionRemoved } from "./notification.service.js";

/**
 * Registra una reacción (like), actualiza likesCount en MongoDB y, una vez confirmado,
 * emite los eventos de tiempo real correspondientes.
 */
export async function createVideoReaction(
  videoId: string,
  type: ReactionType,
  actor: IUser
): Promise<IReaction> {
  const videoDoc = await VideoModel.findById(videoId);
  if (!videoDoc) {
    throw AppError.invalidReference("video", "El video especificado no existe");
  }

  // El dueño de la reacción es el usuario con sesión, nunca viene del body
  const reaction = await ReactionModel.create({
    video: videoDoc._id,
    user: actor._id,
    type,
  });

  const updatedVideo = await VideoModel.findByIdAndUpdate(
    videoDoc._id,
    { $inc: { likesCount: 1 } },
    { returnDocument: "after", timestamps: false }
  );

  notifyReactionAdded({
    videoId: String(videoDoc._id),
    videoTitle: videoDoc.title,
    videoAuthorId: String(videoDoc.author.userId),
    actor: {
      userId: String(actor._id),
      username: actor.username,
    },
    likesCount: updatedVideo?.likesCount ?? videoDoc.likesCount + 1,
    createdAt: reaction.createdAt ?? new Date(),
  });

  return reaction;
}

/**
 * Elimina una reacción, descuenta likesCount en MongoDB y emite la actualización del contador.
 */
export async function removeVideoReaction(reactionId: string): Promise<void> {
  const reaction = await ReactionModel.findByIdAndDelete(reactionId);
  if (!reaction) {
    throw new AppError(404, "Reacción no encontrada");
  }

  const updatedVideo = await VideoModel.findOneAndUpdate(
    { _id: reaction.video, likesCount: { $gt: 0 } },
    { $inc: { likesCount: -1 } },
    { returnDocument: "after", timestamps: false }
  );

  const likesCount =
    updatedVideo?.likesCount ??
    (await VideoModel.findById(reaction.video).select("likesCount"))?.likesCount ??
    0;

  notifyReactionRemoved({
    videoId: String(reaction.video),
    likesCount,
  });
}
