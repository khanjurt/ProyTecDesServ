import type { Request, Response } from "express";
import { VideoModel } from "../models/Video.model";
import { CategoryModel } from "../models/Category.model";
import * as videoService from "../services/video.service";
import * as videoFileService from "../services/video-file.service";
import * as videoTranscriptionService from "../services/video-transcription.service";
import type { TipoArchivo } from "../config/files";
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

export const getAllVideos = async (req: Request, res: Response) => {
  const query = res.locals.query ?? {};
  // Solo los videos que puede ver quien consulta, para los privados unicamente su autor o un admin
  const filter = { ...videoFilter(query), ...videoService.filtroVisibles(req.user) };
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
  // El autor es el usuario con sesion nunca viene del body
  const video = await videoService.createVideo(req.body, req.user!);
  res.status(201).json(video);
};

// GET /api/videos/:id solo consulta: no suma vistas (un GET no debe cambiar datos y se repite sin efectos al
// recargar, en Postman o en Swagger). Las reproducciones se registran con POST /api/videos/:id/views.
export const getVideoById = async (req: Request, res: Response) => {
  const video = await videoService.buscarVideoVisible(String(req.params.id), req.user);
  res.status(200).json(video);
};

// POST /api/videos/:id/views
// Registra una reproducción: suma 1 a views en una sola operación atómica ($inc), así dos reproducciones al mismo
// tiempo no se pisan. No cambia updatedAt porque reproducir no es editar el video.
export const addVideoView = async (req: Request, res: Response) => {
  await videoService.buscarVideoVisible(String(req.params.id), req.user);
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

// El borrado en cascada (comentarios, "me gusta", reacciones, notificaciones y evento en tiempo real) vive en video.service
export const deleteVideo = async (req: Request, res: Response) => {
  await videoService.deleteVideo(String(req.params.id), req.user!);
  res.status(200).json({ message: "Video eliminado correctamente" });
};

// POST /api/videos/:id/files/:tipo (multipart/form-data, campo "file")
// Sube o reemplaza el archivo del video o su miniatura. multer ya dejó el archivo en req.file.
export const uploadVideoFile = async (req: Request, res: Response) => {
  const archivo = await videoFileService.subirArchivo(String(req.params.id), req.params.tipo as TipoArchivo, req.file, req.user!);
  res.status(201).json(archivo);
};

// GET /api/videos/:id/files/:tipo
// Redirige (302) a la URL firmada del archivo. Si el video es privado, aplica las mismas reglas que el video.
export const getVideoFile = async (req: Request, res: Response) => {
  const video = await videoService.buscarVideoVisible(String(req.params.id), req.user);
  const url = await videoFileService.urlParaDescargar(video, req.params.tipo as TipoArchivo);
  res.redirect(302, url);
};

// DELETE /api/videos/:id/files/:tipo
export const deleteVideoFile = async (req: Request, res: Response) => {
  await videoFileService.eliminarArchivoDeVideo(String(req.params.id), req.params.tipo as TipoArchivo);
  res.status(200).json({ message: "Archivo eliminado correctamente" });
};

// POST /api/videos/:id/transcription
// Transcribe el audio del archivo del video con Groq Whisper, guarda el resultado y responde 200.
export const transcribeVideo = async (req: Request, res: Response) => {
  const resultado = await videoTranscriptionService.generarTranscripcion(String(req.params.id), {
    language: req.body?.language,
  });
  res.status(200).json(resultado);
};

// GET /api/videos/:id/transcription
// Consulta la transcripción guardada respetando la visibilidad del video.
export const getVideoTranscription = async (req: Request, res: Response) => {
  const video = await videoService.buscarVideoVisible(String(req.params.id), req.user);
  res.status(200).json(videoTranscriptionService.obtenerTranscripcion(video));
};

// DELETE /api/videos/:id/transcription
export const deleteVideoTranscription = async (req: Request, res: Response) => {
  await videoTranscriptionService.eliminarTranscripcion(String(req.params.id));
  res.status(200).json({ message: "Transcripción eliminada correctamente" });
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
