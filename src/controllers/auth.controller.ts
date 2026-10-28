import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import { UserModel } from "../models/User.model";
import { AppError } from "../middleware/error.middleware";

// POST /api/auth/login
// Valida credenciales contra la base de datos comparando el hash de la contraseña con bcrypt.
// Nota: La emisión de tokens JWT y manejo de sesiones corresponde a la siguiente entrega.
export const login = async (req: Request, res: Response) => {
  const { email, password } = req.body;

  // En el esquema User, passwordHash tiene select: false, por lo que se pide explícitamente
  const user = await UserModel.findOne({ email }).select("+passwordHash");
  const esValida = user ? await bcrypt.compare(password, user.passwordHash) : false;

  if (!user || !esValida) {
    throw new AppError(401, "Correo o contraseña incorrectos");
  }

  // toJSON en el modelo elimina automáticamente passwordHash y __v
  res.status(200).json({
    message: "Credenciales válidas (el token de sesión se implementa en la siguiente entrega)",
    user,
  });
};
