import { AppError } from "../middleware/error.middleware.js";
import { getLogger } from "../config/logger.js";

/*
 * Cliente único del servicio de terceros: Groq Audio Transcriptions API (Whisper).
 * Ningún controlador ni otro servicio arma URLs, encabezados ni peticiones HTTP a Groq.
 *
 * Variables en .env:
 *   GROQ_API_KEY      - Llave de API gratuita obtenida en https://console.groq.com
 *   GROQ_API_URL      - URL base (default: https://api.groq.com/openai/v1)
 *   GROQ_MODEL        - Modelo Whisper (default: whisper-large-v3-turbo)
 *   GROQ_TIMEOUT_MS   - Tiempo límite en milisegundos (default: 15000)
 *   GROQ_MAX_FILE_MB  - Tamaño máximo aceptado antes de enviar (default: 25)
 *
 * Códigos de error hacia el cliente (sin detalles internos ni credenciales del proveedor):
 *   503 EXTERNAL_SERVICE_UNAVAILABLE  - Falta GROQ_API_KEY, error de red o fallo 5xx del proveedor
 *   504 EXTERNAL_SERVICE_TIMEOUT      - La llamada excedió GROQ_TIMEOUT_MS
 *   502 EXTERNAL_SERVICE_ERROR        - Error 4xx del proveedor (p. ej. llave inválida) o respuesta mal formada
 */

export interface GroqTranscriptionResult {
  text: string;
  language: string;
  durationSeconds: number | null;
  model: string;
}

export interface TranscribirAudioInput {
  contenido: Buffer;
  filename: string;
  mimeType: string;
  language?: string;
}

const DEFAULT_API_URL = "https://api.groq.com/openai/v1";
const DEFAULT_MODEL = "whisper-large-v3-turbo";
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_FILE_MB = 25;

function numeroPositivo(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function getGroqMaxFileMb(): number {
  return numeroPositivo(process.env.GROQ_MAX_FILE_MB, DEFAULT_MAX_FILE_MB);
}

export function getGroqMaxFileBytes(): number {
  return getGroqMaxFileMb() * 1024 * 1024;
}

function esErrorDeTimeout(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const name = err.name;
  const code = (err as { code?: string; cause?: { code?: string } }).code ?? (err as { cause?: { code?: string } }).cause?.code;
  return name === "TimeoutError" || name === "AbortError" || code === "ABORT_ERR" || code === "ETIMEDOUT";
}

/**
 * Envía el audio/video a Groq Whisper y devuelve únicamente los campos validados
 * y normalizados para el modelo propio de VideoHub.
 */
export async function transcribirAudio(input: TranscribirAudioInput): Promise<GroqTranscriptionResult> {
  const log = getLogger("groq");
  const apiKey = (process.env.GROQ_API_KEY ?? "").trim();
  const baseUrl = (process.env.GROQ_API_URL || DEFAULT_API_URL).trim().replace(/\/+$/, "");
  const model = (process.env.GROQ_MODEL || DEFAULT_MODEL).trim();
  const timeoutMs = numeroPositivo(process.env.GROQ_TIMEOUT_MS, DEFAULT_TIMEOUT_MS);

  if (!apiKey) {
    log.warn({ model }, "Servicio de transcripción no configurado (falta GROQ_API_KEY)");
    throw new AppError(
      503,
      "El servicio externo de transcripción no está disponible en este momento",
      undefined,
      "EXTERNAL_SERVICE_UNAVAILABLE"
    );
  }

  const endpoint = `${baseUrl}/audio/transcriptions`;
  const form = new FormData();
  const blob = new Blob([new Uint8Array(input.contenido)], { type: input.mimeType });
  form.append("file", blob, input.filename);
  form.append("model", model);
  form.append("response_format", "verbose_json");
  if (input.language) {
    form.append("language", input.language);
  }

  const inicio = Date.now();
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const durationMs = Date.now() - inicio;
    if (esErrorDeTimeout(err)) {
      log.error(
        { durationMs, timeoutMs, model, fileSize: input.contenido.length },
        "Timeout al llamar al servicio de transcripción de Groq"
      );
      throw new AppError(
        504,
        "El servicio externo de transcripción tardó demasiado en responder",
        undefined,
        "EXTERNAL_SERVICE_TIMEOUT"
      );
    }

    log.error(
      { durationMs, model, fileSize: input.contenido.length, errorName: err instanceof Error ? err.name : "UnknownError" },
      "No se pudo conectar con el servicio de transcripción de Groq"
    );
    throw new AppError(
      503,
      "El servicio externo de transcripción no está disponible, intenta más tarde",
      undefined,
      "EXTERNAL_SERVICE_UNAVAILABLE"
    );
  }

  const durationMs = Date.now() - inicio;

  if (!response.ok) {
    const upstreamStatus = response.status;
    log.error(
      { durationMs, upstreamStatus, model, fileSize: input.contenido.length },
      "El servicio de transcripción de Groq respondió con error"
    );
    if (upstreamStatus >= 500) {
      throw new AppError(
        503,
        "El servicio externo de transcripción no está disponible temporalmente",
        undefined,
        "EXTERNAL_SERVICE_UNAVAILABLE"
      );
    }
    throw new AppError(
      502,
      "El servicio externo de transcripción rechazó la solicitud",
      undefined,
      "EXTERNAL_SERVICE_ERROR"
    );
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    log.error({ durationMs, model }, "Respuesta no JSON del servicio de transcripción de Groq");
    throw new AppError(
      502,
      "El servicio externo de transcripción devolvió una respuesta inválida",
      undefined,
      "EXTERNAL_SERVICE_ERROR"
    );
  }

  if (!data || typeof data !== "object" || typeof (data as { text?: unknown }).text !== "string") {
    log.error({ durationMs, model }, "Estructura inesperada en la respuesta de Groq");
    throw new AppError(
      502,
      "El servicio externo de transcripción devolvió una respuesta inválida",
      undefined,
      "EXTERNAL_SERVICE_ERROR"
    );
  }

  const raw = data as { text: string; language?: unknown; duration?: unknown };
  const text = raw.text.trim();
  const language = typeof raw.language === "string" && raw.language.trim() ? raw.language.trim() : input.language || "unknown";
  const durationSeconds =
    typeof raw.duration === "number" && Number.isFinite(raw.duration) && raw.duration >= 0
      ? Math.round(raw.duration * 100) / 100
      : null;

  log.info(
    { durationMs, model, language, durationSeconds, chars: text.length, fileSize: input.contenido.length },
    "Transcripción obtenida desde Groq"
  );

  return { text, language, durationSeconds, model };
}
