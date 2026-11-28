import { VideoModel, type IVideo } from "../models/Video.model.js";
import { CategoryModel } from "../models/Category.model.js";
import { CommentModel } from "../models/Comment.model.js";
import { ReactionModel } from "../models/Reaction.model.js";
import type { IUser } from "../models/User.model.js";
import { AppError } from "../middleware/error.middleware.js";
import { notifyVideoDeleted, notifyVideoPublished } from "./notification.service.js";

export interface PublishVideoInput {
  title: string;
  description?: string;
  videoUrl: string;
  thumbnailUrl?: string;
  categoryId: string;
}

/**
 * Publica un video en MongoDB y, tras confirmarlo, emite el evento público 'video:published'.
 */
export async function publishVideo(input: PublishVideoInput, author: IUser): Promise<IVideo> {
  const { categoryId, ...data } = input;
  const category = await CategoryModel.findById(categoryId);
  if (!category) {
    throw AppError.invalidReference("categoryId", "La categoría especificada no existe");
  }

  // El autor es el usuario con sesión, nunca viene del body
  const video = await VideoModel.create({
    ...data,
    author: { userId: author._id, username: author.username },
    category: { categoryId: category._id, name: category.name },
  });

  notifyVideoPublished({
    videoId: String(video._id),
    title: video.title,
    category: {
      categoryId: String(category._id),
      name: category.name,
    },
    author: {
      userId: String(author._id),
      username: author.username,
    },
    publishedAt: video.publishedAt ?? new Date(),
  });

  return video;
}

/**
 * Elimina un video junto con sus comentarios y reacciones en MongoDB y emite 'video:deleted'.
 */
export async function removeVideo(videoId: string, actor: IUser): Promise<void> {
  const video = await VideoModel.findByIdAndDelete(videoId);
  if (!video) {
    throw new AppError(404, "Video no encontrado");
  }

  await Promise.all([
    CommentModel.deleteMany({ video: video._id }),
    ReactionModel.deleteMany({ video: video._id }),
  ]);

  notifyVideoDeleted({
    videoId: String(video._id),
    title: video.title,
    videoAuthorId: String(video.author.userId),
    deletedBy: {
      userId: String(actor._id),
      username: actor.username,
    },
  });
}
