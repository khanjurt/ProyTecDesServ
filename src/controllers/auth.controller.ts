import type { Request, Response, NextFunction } from "express";

export const register = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(201).json({
      message: "Endpoint para registrar un nuevo usuario",
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    res.status(200).json({
      message: "Endpoint para iniciar sesion",
    });
  } catch (error) {
    next(error);
  }
};
