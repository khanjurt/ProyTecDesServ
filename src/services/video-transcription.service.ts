import path from "node:path";
import { VideoModel, type IVideoTranscription } from "../models/Video.model.js";
import { AppError } from "../middleware/error.middleware.js";
import { getLogger } from "../config/logger.js";
import { leerArchivo } from "./storage.service.js";
import { getGroqMaxFileBytes, getGroqMaxFileMb, transcribirAudio } from "./groq.client.js";
import { emitVideoTranscribed } from "./realtime.service.js";

/*
 * Caso de uso de transcripción de videos usando el servicio externo Groq Whisper.
 * Obtiene el video desde storage.service (sin acoplarse a R2/local), llama a groq.client,
 * guarda el resultado normalizado en Video.transcription y emite el evento en tiempo real.
 */

export async function generarTranscripcion(
  videoId: string,
  opciones: { language?: string } = {}
): Promise<{ videoId: string; transcription: IVideoTranscription }> {
  const video = await VideoModel.findById(videoId);
  if (!video) {
    throw new AppError(404, "Video no encontrado");
  }

  if (!video.videoFile) {
    throw new AppError(
      400,
      "El video no tiene un archivo subido para transcribir. Sube primero un archivo con POST /api/videos/:id/files/video",
      undefined,
      "VIDEO_FILE_REQUIRED"
    );
  }

  const maxBytes = getGroqMaxFileBytes();
  if (video.videoFile.size > maxBytes) {
    throw new AppError(
      422,
      `El archivo del video supera el límite de ${getGroqMaxFileMb()} MB admitido por el servicio de transcripción`,
      undefined,
      "TRANSCRIPTION_FILE_TOO_LARGE"
    );
  }

  const contenido = await leerArchivo(video.videoFile.key);
  const filename = path.basename(video.videoFile.key);
  const resultado = await transcribirAudio({
    contenido,
    filename,
    mimeType: video.videoFile.mimeType,
    language: opciones.language,
  });

  const transcription: IVideoTranscription = {
    text: resultado.text,
    language: resultado.language,
    durationSeconds: resultado.durationSeconds,
    model: resultado.model,
    provider: "groq",
    generatedAt: new Date(),
  };

  await VideoModel.updateOne({ _id: video._id }, { $set: { transcription } });

  getLogger("transcription").info(
    {
      videoId: String(video._id),
      language: transcription.language,
      model: transcription.model,
      durationSeconds: transcription.durationSeconds,
      chars: transcription.text.length,
    },
    "Transcripción guardada en el video"
  );

  emitVideoTranscribed({
    videoId: String(video._id),
    title: video.title,
    visibility: video.visibility ?? "public",
    videoAuthorId: String(video.author.userId),
    language: transcription.language,
    preview: transcription.text.slice(0, 140),
    model: transcription.model,
    generatedAt: transcription.generatedAt,
  });

  return { videoId: String(video._id), transcription };
}

export function obtenerTranscripcion(video: { _id: unknown; transcription?: IVideoTranscription | null }) {
  if (!video.transcription) {
    throw new AppError(404, "Este video aún no tiene transcripción", undefined, "TRANSCRIPTION_NOT_FOUND");
  }
  return { videoId: String(video._id), transcription: video.transcription };
}

export async function eliminarTranscripcion(videoId: string): Promise<void> {
  const video = await VideoModel.findById(videoId).select("transcription");
  if (!video) {
    throw new AppError(404, "Video no encontrado");
  }
  if (!video.transcription) {
    throw new AppError(404, "Este video no tiene transcripción", undefined, "TRANSCRIPTION_NOT_FOUND");
  }

  await VideoModel.updateOne({ _id: video._id }, { $set: { transcription: null } });
  getLogger("transcription").info({ videoId: String(video._id) }, "Transcripción eliminada");
}
