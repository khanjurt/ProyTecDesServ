import type { Types } from "mongoose";
import { UserModel, type UserRole } from "../models/User.model.js";
import { CategoryModel } from "../models/Category.model.js";
import { VideoModel } from "../models/Video.model.js";
import { CommentModel } from "../models/Comment.model.js";
import { ReactionModel } from "../models/Reaction.model.js";
import { CommentLikeModel } from "../models/CommentLike.model.js";
import { NotificationModel } from "../models/Notification.model.js";
import { AppError } from "../middleware/error.middleware.js";
import { deleteVideosWithDependents } from "./video.service.js";
import { emitUserRoleChanged } from "./realtime.service.js";


// Borrado de un usuario con todo lo suyo. Sus videos se borran con video.service (la misma función que DELETE /api/videos/:id), así lo que dependa de un video se limpia igual en los dos casos.

type Id = Types.ObjectId | string;

/**
 * Borra un usuario. 404 si no existe; 409 si creó categorías (hay que borrarlas primero).
 * Se van: sus videos (con lo que depende de ellos), sus comentarios con las respuestas que recibieron,
 * sus reacciones y "me gusta" (descontándolos de los contadores que se quedan) y las notificaciones
 * que recibió o generó.
 */
export async function deleteUser(id: Id) {
  const user = await UserModel.findById(id);
  if (!user) throw new AppError(404, "Usuario no encontrado");

  const categories = await CategoryModel.countDocuments({ createdBy: user._id });
  if (categories > 0) {
    throw new AppError(409, `No se puede eliminar el usuario: creó ${categories} categoría(s). Elimina esas categorías primero`);
  }

  const videoIds = await VideoModel.find({ "author.userId": user._id }).distinct("_id");

  // Sus "me gusta" en videos que se quedan: se descuentan del contador
  const likedVideoIds = await ReactionModel.find({ user: user._id }).distinct("video");
  await VideoModel.updateMany(
    { _id: { $in: likedVideoIds }, likesCount: { $gt: 0 } },
    { $inc: { likesCount: -1 } },
    { timestamps: false }
  );

  // Comentarios que se van: los de sus videos, los suyos y las respuestas (de otros) a sus comentarios
  const propios = await CommentModel.find({ "author.userId": user._id }).distinct("_id");
  const commentIds = await CommentModel.find({
    $or: [{ video: { $in: videoIds } }, { _id: { $in: propios } }, { parent: { $in: propios } }],
  }).distinct("_id");

  // Sus "me gusta" en comentarios que se quedan: se descuentan del contador
  const likedCommentIds = await CommentLikeModel.find({ user: user._id, comment: { $nin: commentIds } }).distinct("comment");
  await CommentModel.updateMany(
    { _id: { $in: likedCommentIds }, likesCount: { $gt: 0 } },
    { $inc: { likesCount: -1 } },
    { timestamps: false }
  );

  // Sus videos con todo lo que depende de ellos (comentarios, "me gusta", reacciones y notificaciones)
  await deleteVideosWithDependents(videoIds);

  // Lo suyo que está en contenido de otros
  await CommentLikeModel.deleteMany({ $or: [{ user: user._id }, { comment: { $in: commentIds } }] });
  await CommentModel.deleteMany({ _id: { $in: commentIds } });
  await ReactionModel.deleteMany({ user: user._id });
  await NotificationModel.deleteMany({
    $or: [{ recipient: user._id }, { "actor.userId": user._id }, { comment: { $in: commentIds } }],
  });
  await user.deleteOne();
  return user;
}

/**
 * Cambia el rol de un usuario (solo admin, nunca el propio) y tras guardar en MongoDB
 * sincroniza la room `role:admin` y emite `user:roleChanged` al usuario afectado y a los admins.
 */
export async function changeUserRole(
  targetUserId: Id,
  newRole: UserRole,
  actor: { _id: Id; username: string }
) {
  if (String(actor._id) === String(targetUserId)) {
    throw new AppError(400, "No puedes cambiar tu propio rol");
  }

  const existing = await UserModel.findById(targetUserId);
  if (!existing) throw new AppError(404, "Usuario no encontrado");

  const previousRole = existing.role;
  const user = await UserModel.findByIdAndUpdate(
    targetUserId,
    { role: newRole },
    { returnDocument: "after", runValidators: true }
  );
  if (!user) throw new AppError(404, "Usuario no encontrado");

  await emitUserRoleChanged({
    targetUserId: String(user._id),
    username: user.username,
    previousRole,
    newRole: user.role,
    changedBy: { userId: String(actor._id), username: actor.username },
    updatedAt: user.updatedAt ?? new Date(),
  });

  return user;
}
