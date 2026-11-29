import { Schema, model, Document, Types } from "mongoose";

export interface IVideoAuthorSnapshot {
  userId: Types.ObjectId; // ref -> User
  username: string;
}


export interface IVideoCategorySnapshot {
  categoryId: Types.ObjectId; // ref -> Category
  name: string;
}

// Datos de un archivo subido. El archivo en sí vive en el almacenamiento (R2), aquí solo su clave y metadatos.
export interface IVideoFile {
  key: string; // clave en el almacenamiento, generada por el servidor (p. ej. "videos/<uuid>.mp4")
  originalName: string; // nombre con el que lo subió el usuario (solo como informacion)
  mimeType: string; // tipo detectado por el contenido
  size: number; // tamaño en bytes
  owner: Types.ObjectId; // ref -> User, quién lo subió
  uploadedAt: Date;
}

// Transcripción generada por el servicio de terceros (Groq Whisper) y transformada al modelo propio.
export interface IVideoTranscription {
  text: string;
  language: string;
  durationSeconds: number | null;
  model: string;
  provider: "groq";
  generatedAt: Date;
}

export type VideoVisibility = "public" | "private";

export interface IVideo extends Document {
  title: string;
  description?: string;
  author: IVideoAuthorSnapshot;
  category: IVideoCategorySnapshot;
  videoUrl?: string;
  thumbnailUrl?: string;
  videoFile?: IVideoFile | null;
  thumbnailFile?: IVideoFile | null;
  transcription?: IVideoTranscription | null;
  visibility: VideoVisibility;
  views: number;
  likesCount: number;
  publishedAt: Date;
  updatedAt: Date;
}

const VideoAuthorSchema = new Schema<IVideoAuthorSnapshot>(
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
  { _id: false } // es un subdocumento embebido, por eso no es necesario que le añadamos su propia id
);

const VideoCategorySchema = new Schema<IVideoCategorySnapshot>(
  {
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
  },
  { _id: false }
);

const VideoFileSchema = new Schema<IVideoFile>(
  {
    key: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true, min: 0 },
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const VideoTranscriptionSchema = new Schema<IVideoTranscription>(
  {
    text: { type: String, default: "" },
    language: { type: String, required: true, trim: true },
    durationSeconds: { type: Number, default: null, min: 0 },
    model: { type: String, required: true, trim: true },
    provider: { type: String, enum: ["groq"], default: "groq" },
    generatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const VideoSchema = new Schema<IVideo>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    description: {
      type: String,
      default: "",
      maxlength: 2000,
    },
    author: {
      type: VideoAuthorSchema,
      required: true,
    },
    category: {
      type: VideoCategorySchema,
      required: true,
    },
    // URL externa del video (opcional): se usa si el video no tiene un archivo subido
    videoUrl: {
      type: String,
      default: "",
    },
    thumbnailUrl: {
      type: String,
      default: "",
    },
    // Archivos subidos (null si no tiene). Se suben con POST /api/videos/:id/files/:tipo
    videoFile: { type: VideoFileSchema, default: null },
    thumbnailFile: { type: VideoFileSchema, default: null },
    // Transcripción generada con Groq Whisper (null si aún no se genera)
    transcription: { type: VideoTranscriptionSchema, default: null },
    // public: lo ve cualquiera, private: solo el autor y los administradores
    visibility: {
      type: String,
      enum: ["public", "private"],
      default: "public",
    },
    views: {
      type: Number,
      default: 0,
      min: 0,
    },
    likesCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: { createdAt: "publishedAt", updatedAt: "updatedAt" },
    toJSON: {
      // Cada archivo se devuelve con la URL del API para verlo o descargarlo
      transform: (_doc: unknown, ret: Record<string, any>) => {
        if (ret.videoFile) ret.videoFile.url = urlDeArchivo(ret._id, "video");
        if (ret.thumbnailFile) ret.thumbnailFile.url = urlDeArchivo(ret._id, "thumbnail");
        return ret;
      },
    },
  }
);

/** Ruta del API que entrega un archivo del video (redirige al archivo en el almacenamiento). */
export function urlDeArchivo(videoId: unknown, tipo: "video" | "thumbnail"): string {
  return `/api/videos/${String(videoId)}/files/${tipo}`;
}

// Indices de apoyo para búsqueda, filtrado y ordenamiento 
VideoSchema.index({ title: "text" });
VideoSchema.index({ "category.categoryId": 1 });
VideoSchema.index({ publishedAt: -1 });
VideoSchema.index({ views: -1 });

export const VideoModel = model<IVideo>("Video", VideoSchema);