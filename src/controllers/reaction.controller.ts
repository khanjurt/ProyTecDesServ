import type { Request, Response, NextFunction } from "express";

export const getAllReactions = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: "Endpoint para obtener todas las reacciones",
    });
  } catch (error) {
    next(error);
  }
};

export const createReaction = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(201).json({
      message: "Endpoint para crear una reaccion",
    });
  } catch (error) {
    next(error);
  }
};

export const getReactionById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para obtener la reaccion con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const updateReaction = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para actualizar completamente la reaccion con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const patchReaction = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para actualizar parcialmente la reaccion con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteReaction = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para eliminar la reaccion con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};
