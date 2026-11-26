import { Schema, model, Document, Types } from "mongoose";


export interface ICommentAuthorSnapshot {
  userId: Types.ObjectId; // ref -> User
  username: string;
}

export interface IComment extends Document {
  video: Types.ObjectId; // ref -> Video
  author: ICommentAuthorSnapshot;
  parent: Types.ObjectId | null; // ref -> Comment (null si es un comentario principal si no, es una respuesta)
  content: string;
  likesCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const CommentAuthorSchema = new Schema<ICommentAuthorSnapshot>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    username: {
      type: String,
      required: true,
    },
  },
  { _id: false }
);

const CommentSchema = new Schema<IComment>(
  {
    video: {
      type: Schema.Types.ObjectId,
      ref: "Video",
      required: true,
    },
    author: {
      type: CommentAuthorSchema,
      required: true,
    },
    // Respuestas: un solo nivel, como en YouTube. Una respuesta apunta a un comentario principal del mismo video
    parent: {
      type: Schema.Types.ObjectId,
      ref: "Comment",
      default: null,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    // Conteo desnormalizado de COMMENT_LIKES, igual que likesCount en VIDEOS
    likesCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Índice de apoyo para consultar rápidamente los comentarios de un video
CommentSchema.index({ video: 1, createdAt: -1 });
// Respuestas de un comentario y "más gustados" de un video
CommentSchema.index({ parent: 1, createdAt: 1 });
CommentSchema.index({ video: 1, likesCount: -1 });

export const CommentModel = model<IComment>("Comment", CommentSchema);