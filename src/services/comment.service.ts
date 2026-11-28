import { CommentModel, type IComment } from "../models/Comment.model.js";
import { VideoModel } from "../models/Video.model.js";
import { UserModel, type IUser } from "../models/User.model.js";
import { AppError } from "../middleware/error.middleware.js";
import { sendCommentNotificationEmail } from "./mail.service.js";
import { notifyCommentCreated } from "./notification.service.js";
import { getLogger } from "../config/logger.js";

/**
 * Crea un comentario validando que el video exista y, una vez confirmado en MongoDB,
 * dispara la notificación por correo y el evento en tiempo real.
 */
export async function createVideoComment(
  videoId: string,
  content: string,
  author: IUser
): Promise<IComment> {
  const videoDoc = await VideoModel.findById(videoId);
  if (!videoDoc) {
    throw AppError.invalidReference("video", "El video especificado no existe");
  }

  const comment = await CommentModel.create({
    video: videoDoc._id,
    content,
    author: {
      userId: author._id,
      username: author.username,
    },
  });

  getLogger().info(
    { commentId: String(comment._id), videoId: String(videoDoc._id) },
    "Comentario creado"
  );

  const videoAuthorId = videoDoc.author.userId.toString();
  const actorId = author._id.toString();

  // Notificación en tiempo real (solo después de guardar en la base de datos)
  notifyCommentCreated({
    commentId: String(comment._id),
    videoId: String(videoDoc._id),
    videoTitle: videoDoc.title,
    videoAuthorId,
    author: {
      userId: actorId,
      username: author.username,
    },
    content: comment.content,
    createdAt: comment.createdAt ?? new Date(),
  });

  // Notificación por correo tolerante a fallos si quien comenta no es el mismo autor
  const mailLog = getLogger("mail");
  if (videoAuthorId === actorId) {
    mailLog.debug({ videoId: String(videoDoc._id) }, "Sin notificación: el autor comentó su propio video");
  } else {
    UserModel.findById(videoAuthorId)
      .then((videoAuthor) => {
        if (!videoAuthor?.email) {
          mailLog.warn(
            { videoId: String(videoDoc._id), videoAuthorId },
            "Sin notificación: el autor del video ya no existe o no tiene correo"
          );
          return;
        }
        return sendCommentNotificationEmail(
          { email: videoAuthor.email, username: videoAuthor.username },
          author.username,
          videoDoc.title,
          content,
          videoDoc._id.toString()
        );
      })
      .catch((err) => {
        mailLog.error(
          { err, videoId: String(videoDoc._id) },
          "Error inesperado al preparar la notificación de comentario"
        );
      });
  }

  return comment;
}
