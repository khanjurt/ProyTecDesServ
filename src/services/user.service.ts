import { UserModel, type IUser, type UserRole } from "../models/User.model.js";
import { AppError } from "../middleware/error.middleware.js";
import { notifyUserRoleChanged } from "./notification.service.js";

/**
 * Cambia el rol de un usuario (solo admin, no puede cambiar su propio rol) y,
 * tras persistir el cambio en MongoDB, sincroniza rooms y notifica al usuario y a role:admin.
 */
export async function updateUserRole(
  targetUserId: string,
  newRole: UserRole,
  actor: IUser
): Promise<IUser> {
  if (String(actor._id) === String(targetUserId)) {
    throw new AppError(400, "No puedes cambiar tu propio rol");
  }

  const existing = await UserModel.findById(targetUserId);
  if (!existing) {
    throw new AppError(404, "Usuario no encontrado");
  }

  const previousRole = existing.role;
  const user = await UserModel.findByIdAndUpdate(
    targetUserId,
    { role: newRole },
    { returnDocument: "after", runValidators: true }
  );
  if (!user) {
    throw new AppError(404, "Usuario no encontrado");
  }

  await notifyUserRoleChanged({
    targetUserId: String(user._id),
    username: user.username,
    previousRole,
    newRole: user.role,
    changedBy: {
      userId: String(actor._id),
      username: actor.username,
    },
    updatedAt: user.updatedAt ?? new Date(),
  });

  return user;
}
