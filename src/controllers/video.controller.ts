import type { Request, Response, NextFunction } from "express";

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

export const getAllVideos = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: "Endpoint para obtener todos los videos",
    });
  } catch (error) {
    next(error);
  }
};

export const createVideo = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(201).json({
      message: "Endpoint para publicar un video",
    });
  } catch (error) {
    next(error);
  }
};

export const getVideoById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para obtener el video con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const updateVideo = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para actualizar completamente el video con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const patchVideo = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para actualizar parcialmente el video con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteVideo = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para eliminar el video con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};
