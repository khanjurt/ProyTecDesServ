import type { Request, Response } from "express";
import { CommentModel } from "../models/Comment.model";
import { AppError } from "../middleware/error.middleware";
import { createVideoComment } from "../services/comment.service.js";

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
// Delega la persistencia y las notificaciones (correo + tiempo real) a comment.service.ts
export const createComment = async (req: Request, res: Response) => {
  const { video, content } = req.body;
  const comment = await createVideoComment(video, content, req.user!);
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
