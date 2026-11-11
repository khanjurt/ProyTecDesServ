import type { Request, Response } from "express";
import { CommentModel } from "../models/Comment.model";
import { VideoModel } from "../models/Video.model";
import { UserModel } from "../models/User.model";
import { AppError } from "../middleware/error.middleware";
import { sendCommentNotificationEmail } from "../services/mail.service";
import { getLogger } from "../config/logger.js";

// GET /api/comments?video=&author=
// Permite listar todos los comentarios o filtrarlos por video o por autor
export const getAllComments = async (_req: Request, res: Response) => {
  const query = res.locals.query ?? {};
  const filter: Record<string, any> = {};

  if (query.video) {
    filter.video = query.video;
  }
  if (query.author) {
    filter["author.userId"] = query.author;
  }

  const comments = await CommentModel.find(filter).sort({ createdAt: -1 });
  res.status(200).json(comments);
};

// GET /api/comments/:id
export const getCommentById = async (req: Request, res: Response) => {
  const comment = await CommentModel.findById(req.params.id);
  if (!comment) {
    throw new AppError(404, "Comentario no encontrado");
  }

  res.status(200).json(comment);
};

// POST /api/comments
// Valida la existencia de las entidades foráneas, guarda el snapshot del autor
// y notifica por correo al autor del video de forma asíncrona tolerante a fallos
export const createComment = async (req: Request, res: Response) => {
  const { video, content } = req.body;

  const videoDoc = await VideoModel.findById(video);
  if (!videoDoc) {
    throw AppError.invalidReference("video", "El video especificado no existe");
  }

  const author = req.user!;

  const comment = await CommentModel.create({
    video,
    content,
    author: {
      userId: author._id,
      username: author.username,
    },
  });

  getLogger().info({ commentId: String(comment._id), videoId: String(videoDoc._id) }, "Comentario creado");

  // Notificar por correo al autor del video si quien comenta no es el mismo autor
  // refactorizado, ahora la respuesta no espera al correo y en caso de fallo solo queda en el log
  const mailLog = getLogger("mail");
  const videoAuthorId = videoDoc.author.userId.toString();
  if (videoAuthorId === author._id.toString()) {
    mailLog.debug({ videoId: String(videoDoc._id) }, "Sin notificación: el autor comentó su propio video");
  } else {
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
          videoDoc._id.toString()
        );
      })
      .catch((err) => {
        mailLog.error({ err, videoId: String(videoDoc._id) }, "Error inesperado al preparar la notificación de comentario");
      });
  }

  res.status(201).json(comment);
};

// PUT /api/comments/:id
// Reemplazo completo de los campos editables del comentario (solo contenido)
export const updateComment = async (req: Request, res: Response) => {
  const comment = await CommentModel.findByIdAndUpdate(
    req.params.id,
    { content: req.body.content },
    { returnDocument: "after", runValidators: true }
  );

  if (!comment) {
    throw new AppError(404, "Comentario no encontrado");
  }

  res.status(200).json(comment);
};

// PATCH /api/comments/:id
// Actualización parcial del comentario
export const patchComment = async (req: Request, res: Response) => {
  const comment = await CommentModel.findByIdAndUpdate(
    req.params.id,
    { content: req.body.content },
    { returnDocument: "after", runValidators: true }
  );

  if (!comment) {
    throw new AppError(404, "Comentario no encontrado");
  }

  res.status(200).json(comment);
};

// DELETE /api/comments/:id
// Borrado físico directo del comentario
export const deleteComment = async (req: Request, res: Response) => {
  const comment = await CommentModel.findByIdAndDelete(req.params.id);
  if (!comment) {
    throw new AppError(404, "Comentario no encontrado");
  }

  res.status(200).json({ message: "Comentario eliminado correctamente" });
};
