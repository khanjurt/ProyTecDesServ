import type { Request, Response, NextFunction } from "express";

export const getAllComments = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: "Endpoint para obtener todos los comentarios",
    });
  } catch (error) {
    next(error);
  }
};

export const createComment = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(201).json({
      message: "Endpoint para crear un comentario",
    });
  } catch (error) {
    next(error);
  }
};

export const getCommentById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para obtener el comentario con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const updateComment = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para actualizar completamente el comentario con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const patchComment = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para actualizar parcialmente el comentario con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteComment = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para eliminar el comentario con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};
