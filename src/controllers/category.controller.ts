import type { Request, Response, NextFunction } from "express";

export const getAllCategories = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: "Endpoint para obtener todas las categorias",
    });
  } catch (error) {
    next(error);
  }
};

export const createCategory = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(201).json({
      message: "Endpoint para crear una categoria",
    });
  } catch (error) {
    next(error);
  }
};

export const getCategoryById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para obtener la categoria con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const updateCategory = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para actualizar completamente la categoria con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const patchCategory = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para actualizar parcialmente la categoria con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteCategory = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para eliminar la categoria con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};
