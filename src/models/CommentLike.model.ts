import { Schema, model, Document, Types } from "mongoose";

/*
 * "Me gusta" en un comentario. Es una colección puente entre usuarios y comentarios (N:M), igual que
 * REACTIONS lo es entre usuarios y videos. El conteo se guarda desnormalizado en Comment.likesCount.
 */
export interface ICommentLike extends Document {
  comment: Types.ObjectId; // ref -> Comment
  user: Types.ObjectId; // ref -> User
  createdAt: Date;
}

const CommentLikeSchema = new Schema<ICommentLike>(
  {
    comment: { type: Schema.Types.ObjectId, ref: "Comment", required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false }, // un "me gusta" no se edita, solo se da o se quita
  }
);

// Un usuario solo puede dar un "me gusta" por comentario (un segundo intento responde 409)
CommentLikeSchema.index({ comment: 1, user: 1 }, { unique: true });
// Para borrar los "me gusta" de un usuario al eliminar su cuenta
CommentLikeSchema.index({ user: 1 });

export const CommentLikeModel = model<ICommentLike>("CommentLike", CommentLikeSchema);
