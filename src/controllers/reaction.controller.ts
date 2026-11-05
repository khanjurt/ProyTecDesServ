import type { Request, Response } from "express";
import { ReactionModel } from "../models/Reaction.model";
import { UserModel } from "../models/User.model";
import { VideoModel } from "../models/Video.model";
import { AppError } from "../middleware/error.middleware";
import { canManageResource } from "../middleware/auth.middleware";

export const getAllReactions = async (_req: Request, res: Response) => {
  const query = res.locals.query ?? {};
  const filter: Record<string, unknown> = {};
  if (query.video) filter.video = query.video;
  if (query.user) filter.user = query.user;
  res.status(200).json(await ReactionModel.find(filter).sort({ createdAt: -1 }));
};

export const createReaction = async (req: Request, res: Response) => {
  const { video, type } = req.body;
  if (!req.user) throw new AppError(401, "No autenticado");
  const [videoExists, userExists] = await Promise.all([VideoModel.exists({ _id: video }), UserModel.exists({ _id: req.user._id })]);
  if (!videoExists) throw AppError.invalidReference("video", "El video especificado no existe");
  if (!userExists) throw new AppError(401, "El usuario asociado a la sesión ya no existe");
  const reaction = await ReactionModel.create({ video, user: req.user._id, type });
  await VideoModel.updateOne({ _id: video }, { $inc: { likesCount: 1 } }, { timestamps: false });
  res.status(201).json(reaction);
};

export const getReactionById = async (req: Request, res: Response) => {
  const reaction = await ReactionModel.findById(req.params.id);
  if (!reaction) throw new AppError(404, "Reacción no encontrada");
  res.status(200).json(reaction);
};

export const updateReaction = async (_req: Request, _res: Response) => {
  throw new AppError(405, "Las reacciones no se pueden editar; elimínela y cree otra");
};

export const patchReaction = async (_req: Request, _res: Response) => {
  throw new AppError(405, "Las reacciones no se pueden editar; elimínela y cree otra");
};

export const deleteReaction = async (req: Request, res: Response) => {
  const reaction = await ReactionModel.findById(req.params.id);
  if (!reaction) throw new AppError(404, "Reacción no encontrada");
  if (!canManageResource(reaction.user, req.user)) throw new AppError(404, "Reacción no encontrada");
  await reaction.deleteOne();
  await VideoModel.updateOne({ _id: reaction.video, likesCount: { $gt: 0 } }, { $inc: { likesCount: -1 } }, { timestamps: false });
  res.status(200).json({ message: "Reacción eliminada correctamente" });
};
