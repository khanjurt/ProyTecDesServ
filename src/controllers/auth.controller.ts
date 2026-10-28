import type { Request, Response } from "express";
import bcrypt from "bcrypt";
//import jwt from "jsonwebtoken";
import { UserModel } from "../models/User.model";
import { AppError } from "../middleware/error.middleware";


export const register = async (req: Request, res: Response) => {
  const { password, ...data } = req.body;
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await UserModel.create({ ...data, passwordHash });
  res.status(201).json(user);
};

export const login = async (req: Request, res: Response) => {
  const { email, password } = req.body;

  // En el esquema User, passwordHash tiene select: false, por lo que se pide explícitamente
  const user = await UserModel.findOne({ email }).select("+passwordHash");
  const esValida = user ? await bcrypt.compare(password, user.passwordHash) : false;

  if (!user || !esValida) {
    throw new AppError(401, "Correo o contraseña incorrectos");
  }

  //const token = jwt.sign(
  //  { sub: user._id.toString(), role: user.role, username: user.username },
  //  process.env.JWT_SECRET || "videohub-development-secret",
  //  { expiresIn: "2h" },
  //);
 //res.status(200).json({ token, user });
  res.json({
    message: "Credenciales válidas (el token de sesión se implementa en la siguiente entrega)",
    user, // toJSON elimina passwordHash
  });
};
