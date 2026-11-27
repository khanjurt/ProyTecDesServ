import type { Request, Response } from "express";
import { VideoModel } from "../models/Video.model";
import { CategoryModel } from "../models/Category.model";
import * as videoService from "../services/video.service";
import { AppError } from "../middleware/error.middleware";

export function videoFilter(query: { search?: string; category?: string; author?: string }) {
  const filter: Record<string, any> = {};
  if (query.search) {
    // Se escapan los caracteres especiales para que el texto se busque tal cual se escribio
    filter.title = { $regex: query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  }
  if (query.category) filter["category.categoryId"] = query.category;
  if (query.author) filter["author.userId"] = query.author;
  return filter;
}

export const getAllVideos = async ( _req: Request, res: Response) => {
  const query = res.locals.query ?? {};
  const filter = videoFilter(query);
  const sortField = query.sort === "views" ? "views" : "publishedAt";
  const sortDirection = query.order === "asc" ? 1 : -1;
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const [videos, total] = await Promise.all([
    // _id desempata: con valores iguales (p. ej. mismas vistas) el orden queda fijo y ninguna página repite ni salta videos
    VideoModel.find(filter).sort({ [sortField]: sortDirection, _id: sortDirection }).skip((page - 1) * limit).limit(limit),
    VideoModel.countDocuments(filter),
  ]);
  res.status(200).json({ data: videos, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};

export const createVideo = async (req: Request, res: Response) => {
  const { categoryId, ...data } = req.body;
  const category = await CategoryModel.findById(categoryId);
  if (!category) throw AppError.invalidReference("categoryId", "La categoría especificada no existe");

  // El autor es el usuario con sesion nunca viene del body
  const author = req.user!;
  const video = await VideoModel.create({
    ...data,
    author: { userId: author._id, username: author.username },
    category: { categoryId: category._id, name: category.name },
  });
  res.status(201).json(video);
};

// GET /api/videos/:id solo consulta: no suma vistas (un GET no debe cambiar datos y se repite sin efectos al
// recargar, en Postman o en Swagger). Las reproducciones se registran con POST /api/videos/:id/views.
export const getVideoById = async (req: Request, res: Response) => {
  const video = await VideoModel.findById(req.params.id);
  if (!video) throw new AppError(404, "Video no encontrado");
  res.status(200).json(video);
};

// POST /api/videos/:id/views
// Registra una reproducción: suma 1 a views en una sola operación atómica ($inc), así dos reproducciones al mismo
// tiempo no se pisan. No cambia updatedAt porque reproducir no es editar el video.
export const addVideoView = async (req: Request, res: Response) => {
  const video = await VideoModel.findByIdAndUpdate(
    req.params.id,
    { $inc: { views: 1 } },
    { returnDocument: "after", timestamps: false },
  ).select("views");
  if (!video) throw new AppError(404, "Video no encontrado");
  res.status(200).json({ views: video.views });
};

export const updateVideo = async (req: Request, res: Response) => {
  const video = await updateVideoData(String(req.params.id), req.body);
  res.status(200).json(video);
};

export const patchVideo = async (req: Request, res: Response) => {
  const video = await updateVideoData(String(req.params.id), req.body);
  res.status(200).json(video);
};

// El borrado en cascada (comentarios, "me gusta", reacciones y notificaciones) vive en video.service
export const deleteVideo = async (req: Request, res: Response) => {
  await videoService.deleteVideo(String(req.params.id));
  res.status(200).json({ message: "Video eliminado correctamente" });
};

async function updateVideoData(id: string, input: Record<string, any>) {
  const changes: Record<string, any> = { ...input };
  if (input.categoryId) {
    const category = await CategoryModel.findById(input.categoryId);
    if (!category) throw AppError.invalidReference("categoryId", "La categoría especificada no existe");
    changes.category = { categoryId: category._id, name: category.name };
  }
  delete changes.categoryId;
  const video = await VideoModel.findByIdAndUpdate(id, changes, { returnDocument: "after", runValidators: true });
  if (!video) throw new AppError(404, "Video no encontrado");
  return video;
}
