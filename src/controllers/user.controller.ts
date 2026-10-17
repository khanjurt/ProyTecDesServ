import type { Request, Response, NextFunction } from "express";

export const getAllUsers = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: "Endpoint para obtener todos los usuarios",
    });
  } catch (error) {
    next(error);
  }
};

export const createUser = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(201).json({
      message: "Endpoint para crear un usuario",
    });
  } catch (error) {
    next(error);
  }
};

export const getUserById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para obtener el usuario con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const updateUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para actualizar completamente el usuario con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const patchUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para actualizar parcialmente el usuario con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: `Endpoint para eliminar el usuario con id ${req.params.id}`,
    });
  } catch (error) {
    next(error);
  }
};
