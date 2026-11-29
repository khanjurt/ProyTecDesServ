import type { Request, Response } from "express";
import type { Types } from "mongoose";
import { CommentModel } from "../models/Comment.model";
import { CommentLikeModel } from "../models/CommentLike.model";
import { AppError } from "../middleware/error.middleware";
import * as commentService from "../services/comment.service";
import { esVideoVisible } from "../services/video.service";

const ORDENES = {
  recent: { createdAt: -1 },
  oldest: { createdAt: 1 },
  likes: { likesCount: -1, createdAt: -1 },
} as const;

// Cualquier documento de comentario de Mongoose (solo se usan _id y toJSON)
type ComentarioDoc = { _id?: unknown; toJSON(): any };

/**
 * Agrega likedByMe a cada comentario: true si el usuario con sesión le dio "me gusta".
 * Sin sesión siempre es false. Se resuelve con una sola consulta para toda la lista.
 */
async function conLikedByMe(comentarios: ComentarioDoc[], userId?: Types.ObjectId) {
  let gustados = new Set<string>();
  if (userId && comentarios.length > 0) {
    const filtro: Record<string, any> = { user: userId, comment: { $in: comentarios.map((c) => c._id) } };
    const ids = await CommentLikeModel.find(filtro).distinct("comment");
    gustados = new Set(ids.map(String));
  }
  return comentarios.map((c) => ({ ...c.toJSON(), likedByMe: gustados.has(String(c._id)) }));
}

// GET /api/comments?video=&author=&sort=&threads=
// Lista los comentarios filtrados por video o por autor. sort: recent (por defecto), oldest o likes.
// - Sin threads (por defecto): lista plana con comentarios y respuestas; cada uno trae parent.
// - Con threads=true: solo los comentarios principales (en el orden pedido), cada uno con sus respuestas
//   en replies, de la más antigua a la más reciente. Es lo que usa la página del video.
export const getAllComments = async (req: Request, res: Response) => {
  const query = res.locals.query ?? {};
  const filter: Record<string, any> = {};

  if (query.video) {
    // Los comentarios de un video privado solo los ve quien puede ver el video, para los demás la lista sale vacía, igual que la de un video que no existe
    if (!(await esVideoVisible(query.video, req.user))) {
      res.status(200).json([]);
      return;
    }
    filter.video = query.video;
  }

  if (query.author) {
    filter["author.userId"] = query.author;
  }

  const orden = ORDENES[query.sort as keyof typeof ORDENES] ?? ORDENES.recent;
  const userId = req.user?._id as Types.ObjectId | undefined;

  if (query.threads === "true") {
    const principales = await CommentModel.find({ ...filter, parent: null }).sort(orden);
    // Todas las respuestas de esos comentarios (aunque se filtre por autor, un hilo se muestra completo)
    const filtroRespuestas: Record<string, any> = { parent: { $in: principales.map((c) => c._id) } };
    const respuestas = principales.length > 0 ? await CommentModel.find(filtroRespuestas).sort({ createdAt: 1, _id: 1 }) : [];
    const todos = await conLikedByMe([...principales, ...respuestas], userId); // una sola consulta de likedByMe
    const respuestasDe = new Map<string, typeof todos>();
    for (const r of todos.slice(principales.length)) {
      const padre = String(r.parent);
      respuestasDe.set(padre, [...(respuestasDe.get(padre) ?? []), r]);
    }
    res.status(200).json(todos.slice(0, principales.length).map((c) => ({ ...c, replies: respuestasDe.get(String(c._id)) ?? [] })));
    return;
  }

  const comments = await CommentModel.find(filter).sort(orden);
  res.status(200).json(await conLikedByMe(comments, userId));
};

// GET /api/comments/:id
export const getCommentById = async (req: Request, res: Response) => {
  const comment = await CommentModel.findById(req.params.id);

  if (!comment) {
    throw new AppError(404, "Comentario no encontrado");
  }

  const [conMarca] = await conLikedByMe([comment], req.user?._id as Types.ObjectId | undefined);
  res.status(200).json(conMarca);
};

// POST /api/comments
// Las reglas (video existente, respuestas de un nivel), las notificaciones y el correo viven en comment.service.
export const createComment = async (req: Request, res: Response) => {
  const { video, content, parent } = req.body;
  if (!(await esVideoVisible(video, req.user))) throw AppError.invalidReference("video", "El video especificado no existe");
  const comment = await commentService.createComment({ videoId: video, content, parentId: parent, author: req.user! });
  res.status(201).json(comment);
};

// PUT /api/comments/:id
// Reemplazo completo de los campos editables del comentario (solo contenido)
export const updateComment = async (req: Request, res: Response) => {
  res.status(200).json(await commentService.updateCommentContent(String(req.params.id), req.body.content));
};

// PATCH /api/comments/:id
// Actualización parcial del comentario
export const patchComment = async (req: Request, res: Response) => {
  res.status(200).json(await commentService.updateCommentContent(String(req.params.id), req.body.content));
};

// DELETE /api/comments/:id
// Borrado físico. Un comentario principal se lleva sus respuestas; con ellos se borran sus "me gusta" y sus notificaciones.
export const deleteComment = async (req: Request, res: Response) => {
  const { deletedReplies } = await commentService.deleteComment(String(req.params.id));
  res.status(200).json({ message: "Comentario eliminado correctamente", deletedReplies });
};

// POST /api/comments/:id/like
// Da "me gusta" a un comentario (una vez por usuario) y avisa a su autor.
export const likeComment = async (req: Request, res: Response) => {
  res.status(201).json(await commentService.likeComment(String(req.params.id), req.user!));
};

// DELETE /api/comments/:id/like
// Quita el "me gusta" propio y borra la notificación que generó.
export const unlikeComment = async (req: Request, res: Response) => {
  res.status(200).json(await commentService.unlikeComment(String(req.params.id), req.user!));
};