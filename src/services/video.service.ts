import type { Types } from "mongoose";
import { CategoryModel } from "../models/Category.model.js";
import { VideoModel, type VideoVisibility } from "../models/Video.model.js";
import { CommentModel } from "../models/Comment.model.js";
import { CommentLikeModel } from "../models/CommentLike.model.js";
import { ReactionModel } from "../models/Reaction.model.js";
import { NotificationModel } from "../models/Notification.model.js";
import { AppError } from "../middleware/error.middleware.js";
import { puedeVerVideo } from "../middleware/ownership.middleware.js";
import { eliminarArchivo } from "./storage.service.js";
import { emitVideoDeleted, emitVideoPublished } from "./realtime.service.js";

/*
 * Borrado de videos en un solo lugar. Lo usan DELETE /api/videos/:id y el borrado de un usuario
 * (user.service), para que todo lo que depende de un video se limpie igual en los dos casos.
 */

type Id = Types.ObjectId | string;
type Usuario = { _id: unknown; role: string } | null | undefined;

/**
 * Filtro de MongoDB con los videos que el usuario puede ver en un listado: el admin ve todos, un usuario ve los
 * publicos y los suyos, y sin sesion solo los publicos. Se usa $ne para que cuenten como publicos los videos
 * guardados antes de que existiera el campo visibility.
 */
export function filtroVisibles(user: Usuario): Record<string, unknown> {
  if (user?.role === "admin") return {};
  if (user) return { $or: [{ visibility: { $ne: "private" } }, { "author.userId": user._id }] };
  return { visibility: { $ne: "private" } };
}

// Busca un video que el usuario pueda ver. Si este no existe da un 404. Si es privado: cuando esta sin sesion 
// da 401 y con sesión de otro usuario da 404

export async function buscarVideoVisible(id: Id, user: Usuario) {
  const video = await VideoModel.findById(id);
  if (!video) throw new AppError(404, "Video no encontrado");
  if (!puedeVerVideo(video, user)) {
    if (!user) throw new AppError(401, "Inicia sesión para ver este video", undefined, "UNAUTHORIZED");
    throw new AppError(404, "Video no encontrado");
  }
  return video;
}

// Evalua si existe el video y el usuario lo puede ver, Para comentar o dar "me gusta" (400 si no, como un id inexistente)
export async function esVideoVisible(id: Id, user: Usuario): Promise<boolean> {
  const video = await VideoModel.findById(id).select("visibility author");
  return video !== null && puedeVerVideo(video, user);
}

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
 * Borra varios videos con todo lo que depende de ellos (sus archivos, después lo que depende y al final los videos).
 * Es el único lugar que borra documentos de videos: cualquier limpieza extra al borrar un video va aquí.
 */
export async function deleteVideosWithDependents(videoIds: Id[]): Promise<void> {
  if (videoIds.length === 0) return;
  // Primero los archivos del almacenamiento: si la nube no responde (503) no se borra nada de la base de datos
  const conArchivos = await VideoModel.find({ _id: { $in: videoIds } }).select("videoFile thumbnailFile");
  for (const video of conArchivos) {
    if (video.videoFile) await eliminarArchivo(video.videoFile.key);
    if (video.thumbnailFile) await eliminarArchivo(video.thumbnailFile.key);
  }
  await deleteVideoDependents(videoIds);
  await VideoModel.deleteMany({ _id: { $in: videoIds } });
}

/**
 * Publica un video en MongoDB y, tras confirmarlo, emite `video:published` respetando su visibilidad
 * (público: a todos los conectados; privado: solo al autor y administradores).
 */
export async function createVideo(
  input: {
    title: string;
    description?: string;
    videoUrl?: string;
    thumbnailUrl?: string;
    visibility?: VideoVisibility;
    categoryId: Id;
  },
  author: { _id: Id; username: string }
) {
  const { categoryId, ...data } = input;
  const category = await CategoryModel.findById(categoryId);
  if (!category) throw AppError.invalidReference("categoryId", "La categoría especificada no existe");

  const video = await VideoModel.create({
    ...data,
    author: { userId: author._id, username: author.username },
    category: { categoryId: category._id, name: category.name },
  });

  emitVideoPublished({
    videoId: String(video._id),
    title: video.title,
    visibility: video.visibility ?? "public",
    category: { categoryId: String(category._id), name: category.name },
    author: { userId: String(author._id), username: author.username },
    publishedAt: video.publishedAt ?? new Date(),
  });

  return video;
}

// Borra un video con todo lo que depende de él. 404 si no existe. Devuelve el video borrado. 
export async function deleteVideo(id: Id, actor?: { _id: Id; username: string }) {
  const video = await VideoModel.findById(id);
  if (!video) throw new AppError(404, "Video no encontrado");
  await deleteVideosWithDependents([video._id]);
  emitVideoDeleted({
    videoId: String(video._id),
    title: video.title,
    videoAuthorId: String(video.author.userId),
    deletedBy: actor ? { userId: String(actor._id), username: actor.username } : null,
  });
  return video;
}
