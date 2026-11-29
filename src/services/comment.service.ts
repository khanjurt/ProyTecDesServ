import type { Types } from "mongoose";
import { CommentModel } from "../models/Comment.model.js";
import type { IComment } from "../models/Comment.model.js";
import { CommentLikeModel } from "../models/CommentLike.model.js";
import { NotificationModel } from "../models/Notification.model.js";
import { VideoModel } from "../models/Video.model.js";
import { UserModel } from "../models/User.model.js";
import { AppError, duplicateKeyFields } from "../middleware/error.middleware.js";
import { sendCommentNotificationEmail } from "./mail.service.js";
import { notify, removeNotifications } from "./notification.service.js";
import { emitCommentCreated } from "./realtime.service.js";
import { getLogger } from "../config/logger.js";

/*
 * Escrituras de comentarios: crear (con respuestas), editar, eliminar en cascada y "me gusta".
 * Los controladores solo traducen la petición HTTP a estas funciones, aquí viven las reglas y los efectos
 * secundarios (notificaciones y correo), siempre después de guardar el cambio en la base de datos.
 */

type Id = Types.ObjectId | string;

// Quien hace la acción: basta con su id y su nombre (es lo que se guarda como snapshot). 
export interface Actor {
  _id: Id;
  username: string;
}

export interface LikeResult {
  liked: boolean;
  likesCount: number;
}

/**
 * Crea un comentario o, con parentId, una respuesta. Una respuesta solo puede ir a un comentario principal
 * del mismo video (un nivel, como en YouTube). Avisa al autor del comentario respondido y al autor del video,
 * y envía el correo al autor del video sin esperar a que termine.
 */
export async function createComment(datos: { videoId: Id; content: string; parentId?: Id | null; author: Actor }) {
  const { videoId, content, parentId, author } = datos;

  const videoDoc = await VideoModel.findById(videoId);
  if (!videoDoc) {
    throw AppError.invalidReference("video", "El video especificado no existe");
  }

  let parentDoc: IComment | null = null;
  if (parentId) {
    parentDoc = await CommentModel.findById(parentId);
    if (!parentDoc) {
      throw AppError.invalidReference("parent", "El comentario al que respondes no existe");
    }
    if (String(parentDoc.video) !== String(videoDoc._id)) {
      throw AppError.invalidReference("parent", "El comentario al que respondes es de otro video");
    }
    if (parentDoc.parent) {
      throw AppError.invalidReference("parent", "No se puede responder a una respuesta; responde al comentario principal");
    }
  }

  const comment = await CommentModel.create({
    video: videoId,
    content,
    parent: parentDoc ? parentDoc._id : null,
    author: { userId: author._id, username: author.username },
  });

  getLogger().info({ commentId: String(comment._id), videoId: String(videoDoc._id), reply: Boolean(parentDoc) }, "Comentario creado");

  const videoAuthorId = videoDoc.author.userId.toString();

  // Evento en tiempo real (después de persistir el comentario en MongoDB)
  emitCommentCreated({
    commentId: String(comment._id),
    videoId: String(videoDoc._id),
    videoTitle: videoDoc.title,
    videoAuthorId,
    parentId: parentDoc ? String(parentDoc._id) : null,
    author: { userId: String(author._id), username: author.username },
    content: comment.content,
    createdAt: comment.createdAt ?? new Date(),
  });

  // Notificaciones (notify nunca avisa a quien comenta su propio contenido):
  // - una respuesta avisa al autor del comentario respondido;
  // - todo comentario avisa al autor del video, salvo que ya se le avisó como autor del comentario respondido.
  if (parentDoc) {
    await notify({
      recipient: parentDoc.author.userId,
      type: "comment_reply",
      actor: author,
      video: videoDoc._id,
      comment: comment._id,
      excerpt: content,
    });
  }
  if (!parentDoc || String(parentDoc.author.userId) !== videoAuthorId) {
    await notify({
      recipient: videoDoc.author.userId,
      type: "video_comment",
      actor: author,
      video: videoDoc._id,
      comment: comment._id,
      excerpt: content,
    });
  }

  enviarCorreoDeComentario(videoDoc, author, content);
  return comment;
}

// Correo al autor del video. No se espera: si falla, solo queda en el log. 
function enviarCorreoDeComentario(
  videoDoc: { _id: Id; title: string; author: { userId: Id } },
  author: Actor,
  content: string
): void {
  const mailLog = getLogger("mail");
  const videoAuthorId = String(videoDoc.author.userId);
  if (videoAuthorId === String(author._id)) {
    mailLog.debug({ videoId: String(videoDoc._id) }, "Sin notificación: el autor comentó su propio video");
    return;
  }
  UserModel.findById(videoAuthorId)
    .then((videoAuthor) => {
      if (!videoAuthor?.email) {
        mailLog.warn({ videoId: String(videoDoc._id), videoAuthorId }, "Sin notificación: el autor del video ya no existe o no tiene correo");
        return;
      }
      return sendCommentNotificationEmail(
        { email: videoAuthor.email, username: videoAuthor.username },
        author.username,
        videoDoc.title,
        content,
        String(videoDoc._id)
      );
    })
    .catch((err) => {
      mailLog.error({ err, videoId: String(videoDoc._id) }, "Error inesperado al preparar la notificación de comentario");
    });
}

// Cambia el texto de un comentario. 404 si no existe. 
export async function updateCommentContent(id: Id, content: string) {
  const comment = await CommentModel.findByIdAndUpdate(id, { content }, { returnDocument: "after", runValidators: true });
  if (!comment) {
    throw new AppError(404, "Comentario no encontrado");
  }
  return comment;
}

/**
 * Borra un comentario. Un comentario principal se lleva sus respuestas; con ellos se borran sus "me gusta"
 * y sus notificaciones. Devuelve el comentario borrado y cuántas respuestas se fueron con él.
 */
export async function deleteComment(id: Id) {
  const comment = await CommentModel.findById(id);
  if (!comment) {
    throw new AppError(404, "Comentario no encontrado");
  }

  const respuestas = comment.parent ? [] : await CommentModel.find({ parent: comment._id }).distinct("_id");
  const ids = [comment._id, ...respuestas];

  await Promise.all([
    CommentModel.deleteMany({ _id: { $in: ids } }),
    CommentLikeModel.deleteMany({ comment: { $in: ids } }),
    NotificationModel.deleteMany({ comment: { $in: ids } }),
  ]);

  return { comment, deletedReplies: respuestas.length };
}

// Da "me gusta" a un comentario (una vez por usuario) y avisa a su autor. 409 si ya lo había dado.
export async function likeComment(commentId: Id, user: Actor): Promise<LikeResult> {
  const comment = await CommentModel.findById(commentId);
  if (!comment) {
    throw new AppError(404, "Comentario no encontrado");
  }

  try {
    await CommentLikeModel.create({ comment: comment._id, user: user._id });
  } catch (err) {
    if (duplicateKeyFields(err)) throw new AppError(409, "Ya le diste me gusta a este comentario");
    throw err;
  }

  // $inc atómico: dos "me gusta" al mismo tiempo no se pisan. No cambia updatedAt
  const actualizado = await CommentModel.findByIdAndUpdate(
    comment._id,
    { $inc: { likesCount: 1 } },
    { returnDocument: "after", timestamps: false }
  ).select("likesCount");

  await notify({
    recipient: comment.author.userId,
    type: "comment_like",
    actor: user,
    video: comment.video,
    comment: comment._id,
    excerpt: comment.content,
  });

  return { liked: true, likesCount: actualizado?.likesCount ?? comment.likesCount + 1 };
}

// Quita el "me gusta" propio y borra la notificación que generó. 404 si no lo había dado. 
export async function unlikeComment(commentId: Id, user: Actor): Promise<LikeResult> {
  const comment = await CommentModel.findById(commentId);
  if (!comment) {
    throw new AppError(404, "Comentario no encontrado");
  }

  const like = await CommentLikeModel.findOneAndDelete({ comment: comment._id, user: user._id });
  if (!like) {
    throw new AppError(404, "No le has dado me gusta a este comentario");
  }

  // El filtro likesCount > 0 evita que el contador quede negativo
  const actualizado = await CommentModel.findOneAndUpdate(
    { _id: comment._id, likesCount: { $gt: 0 } },
    { $inc: { likesCount: -1 } },
    { returnDocument: "after", timestamps: false }
  ).select("likesCount");

  await removeNotifications({ type: "comment_like", comment: comment._id, "actor.userId": user._id });

  return { liked: false, likesCount: actualizado?.likesCount ?? 0 };
}
