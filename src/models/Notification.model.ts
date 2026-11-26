import { Schema, model, Document, Types } from "mongoose";

/*
 * Notificación para un usuario. Se crea cuando alguien interactúa con su contenido y al registrarse.
 * - actor es una copia (snapshot) de quien la generó, como el autor de videos y comentarios, la bienvenida no tiene.
 * - video y comment apuntan a lo que la generó, para llevar al usuario ahí al darle clic
 * - excerpt guarda el inicio del comentario, para mostrarlo sin consultar otra colección
 */
export type NotificationType = "video_comment" | "comment_reply" | "video_like" | "comment_like" | "welcome";

export const NOTIFICATION_TYPES: NotificationType[] = ["video_comment", "comment_reply", "video_like", "comment_like", "welcome"];

export interface INotificationActor {
  userId: Types.ObjectId; // ref -> User
  username: string;
}

export interface INotification extends Document {
  recipient: Types.ObjectId; // ref -> User
  type: NotificationType;
  actor: INotificationActor | null;
  video: Types.ObjectId | null; // ref -> Video
  comment: Types.ObjectId | null; // ref -> Comment
  excerpt: string;
  read: boolean;
  createdAt: Date;
}

const ActorSchema = new Schema<INotificationActor>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    username: { type: String, required: true },
  },
  { _id: false }
);

const NotificationSchema = new Schema<INotification>(
  {
    recipient: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    actor: { type: ActorSchema, default: null },
    video: { type: Schema.Types.ObjectId, ref: "Video", default: null },
    comment: { type: Schema.Types.ObjectId, ref: "Comment", default: null },
    excerpt: { type: String, default: "", maxlength: 120 },
    read: { type: Boolean, default: false },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Listado de un usuario (más recientes primero) y conteo de no leídas
NotificationSchema.index({ recipient: 1, createdAt: -1 });
NotificationSchema.index({ recipient: 1, read: 1 });

export const NotificationModel = model<INotification>("Notification", NotificationSchema);
