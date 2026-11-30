import { Router } from "express";
import {
  getAllVideos,
  createVideo,
  getVideoById,
  addVideoView,
  updateVideo,
  patchVideo,
  deleteVideo,
  uploadVideoFile,
  getVideoFile,
  deleteVideoFile,
  transcribeVideo,
  getVideoTranscription,
  deleteVideoTranscription,
} from "../controllers/video.controller";
import { recibirArchivo } from "../middleware/upload.middleware.js";
import { validate } from "../middleware/validate.middleware";
import { requireAuth, requireVerifiedEmail } from "../middleware/auth.middleware.js";
import { ignoreBodyFields, videoOwnerOrAdmin } from "../middleware/ownership.middleware.js";
import { idParams } from "../validators/common";
import {
  createVideoBody,
  listVideosQuery,
  patchVideoBody,
  putVideoBody,
  transcribeVideoBody,
  videoFileParams,
} from "../validators/video.validators";
 
const router = Router();
 
// Consultar es público; publicar exige estar autenticado y con correo verificado (403 EMAIL_NOT_VERIFIED);
// editar y eliminar exige ser el autor o administrador.
// authorId se ignora si el cliente lo manda ya que el autor es el usuario logueado.
router
  .route("/")
  /**
   * @openapi
   * /videos:
   *   get:
   *     tags: [Videos]
   *     summary: Lista paginada de videos con búsqueda y filtros
   *     description: Público. Sin sesión solo trae los videos públicos; con sesión, también los privados propios; un admin ve todos.
   *     parameters:
   *       - in: query
   *         name: search
   *         description: Busca en el título (sin distinguir mayúsculas)
   *         schema: { type: string, maxLength: 100 }
   *       - in: query
   *         name: category
   *         description: Id de la categoría
   *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
   *       - in: query
   *         name: author
   *         description: Id del autor
   *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
   *       - in: query
   *         name: sort
   *         description: Ordena por fecha de publicación o por vistas
   *         schema: { type: string, enum: [date, views], default: date }
   *       - in: query
   *         name: order
   *         schema: { type: string, enum: [asc, desc], default: desc }
   *       - in: query
   *         name: page
   *         schema: { type: integer, minimum: 1, default: 1 }
   *       - in: query
   *         name: limit
   *         schema: { type: integer, minimum: 1, maximum: 100, default: 20 }
   *     responses:
   *       200:
   *         description: Una página de videos
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/VideoList' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   */
  .get(validate({ query: listVideosQuery }), getAllVideos)
  /**
   * @openapi
   * /videos:
   *   post:
   *     tags: [Videos]
   *     summary: Publica un video
   *     description: >-
   *       Con sesión y **correo verificado**. Un usuario sin verificar recibe 403 con `code: EMAIL_NOT_VERIFIED`.
   *       El autor es el usuario de la sesión. Si `categoryId` no existe responde 400.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/VideoInput' }
   *     responses:
   *       201:
   *         description: Video publicado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Video' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/EmailNotVerified' }
   */
  .post(
    requireAuth,
    requireVerifiedEmail,
    ignoreBodyFields("authorId"),
    validate({ body: createVideoBody }),
    createVideo
  );

router
  .route("/:id")
  /**
   * @openapi
   * /videos/{id}:
   *   get:
   *     tags: [Videos]
   *     summary: Detalle de un video
   *     description: >-
   *       Público si el video es público. Un video privado solo lo ven su autor y los admins: sin sesión responde 401
   *       y con la sesión de otro usuario 404 (no revela que existe). Solo consulta, no suma vistas; las reproducciones
   *       se registran con `POST /videos/{id}/views`.
   *     parameters:
   *       - $ref: '#/components/parameters/VideoId'
   *     responses:
   *       200:
   *         description: El video
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Video' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .get(validate({ params: idParams }), getVideoById)
  /**
   * @openapi
   * /videos/{id}:
   *   put:
   *     tags: [Videos]
   *     summary: Reemplaza un video
   *     description: >-
   *       **El autor del video o un admin** (403 para los demás). `title`, `videoUrl` y `categoryId` son obligatorios. El autor no se puede cambiar.
   *       Si `categoryId` no existe responde 400.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/VideoId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/VideoInput' }
   *     responses:
   *       200:
   *         description: Video actualizado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Video' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .put(requireAuth, videoOwnerOrAdmin, ignoreBodyFields("authorId"), validate({ params: idParams, body: putVideoBody }), updateVideo)
  /**
   * @openapi
   * /videos/{id}:
   *   patch:
   *     tags: [Videos]
   *     summary: Actualiza parte de un video
   *     description: >-
   *       **El autor del video o un admin** (403 para los demás). Al menos un campo. El autor no se puede cambiar.
   *       Si `categoryId` no existe responde 400.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/VideoId'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/VideoPatchInput' }
   *     responses:
   *       200:
   *         description: Video actualizado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Video' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .patch(requireAuth, videoOwnerOrAdmin, ignoreBodyFields("authorId"), validate({ params: idParams, body: patchVideoBody }), patchVideo)
  /**
   * @openapi
   * /videos/{id}:
   *   delete:
   *     tags: [Videos]
   *     summary: Elimina un video
   *     description: '**El autor del video o un admin** (403 para los demás). Borra también sus comentarios, reacciones y sus archivos del almacenamiento.'
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/VideoId'
   *     responses:
   *       200:
   *         description: Video eliminado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Message' }
   *             example: { message: 'Video eliminado correctamente' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *       503: { $ref: '#/components/responses/StorageUnavailable' }
   */
  .delete(requireAuth, videoOwnerOrAdmin, validate({ params: idParams }), deleteVideo);

/**
 * @openapi
 * /videos/{id}/views:
 *   post:
 *     tags: [Videos]
 *     summary: Registra una reproducción del video
 *     description: >-
 *       Público. Suma 1 a `views` y devuelve el total nuevo. La página del video lo llama la primera vez que
 *       se da play en cada visita. No cambia `updatedAt`.
 *     parameters:
 *       - $ref: '#/components/parameters/VideoId'
 *     responses:
 *       200:
 *         description: Total de reproducciones después de sumar esta
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/VideoViews' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router.post("/:id/views", validate({ params: idParams }), addVideoView);

// Archivos del video: tipo "video" (el archivo del video) o "thumbnail" (la miniatura).
// Ver es público si el video es público; subir y eliminar, solo el autor o un admin.
router
  .route("/:id/files/:tipo")
  /**
   * @openapi
   * /videos/{id}/files/{tipo}:
   *   post:
   *     tags: [Archivos]
   *     summary: Sube o reemplaza el archivo del video o su miniatura
   *     description: >-
   *       **El autor del video o un admin** (403 para los demás). El archivo va por `multipart/form-data` en el campo `file`.
   *
   *       - `video`: mp4 o webm, máximo **50 MB** (`MAX_VIDEO_MB`).
   *       - `thumbnail`: jpg, png o webp, máximo **2 MB** (`MAX_THUMBNAIL_MB`).
   *
   *       El tipo se valida por el contenido del archivo (magic bytes), no por la extensión. Se guarda con un nombre
   *       generado por el servidor (`<carpeta>/<uuid>.<ext>`); si el video ya tenía un archivo de ese tipo, se reemplaza
   *       y el anterior se borra del almacenamiento.
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/VideoId'
   *       - $ref: '#/components/parameters/FileType'
   *     requestBody:
   *       required: true
   *       content:
   *         multipart/form-data:
   *           schema:
   *             type: object
   *             required: [file]
   *             properties:
   *               file: { type: string, format: binary, description: 'video: mp4/webm ≤ 50 MB · thumbnail: jpg/png/webp ≤ 2 MB' }
   *     responses:
   *       201:
   *         description: Archivo guardado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/VideoFile' }
   *       400: { $ref: '#/components/responses/FileRequired' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *       413: { $ref: '#/components/responses/FileTooLarge' }
   *       422: { $ref: '#/components/responses/InvalidFileType' }
   *       503: { $ref: '#/components/responses/StorageUnavailable' }
   */
  .post(requireAuth, validate({ params: videoFileParams }), videoOwnerOrAdmin, recibirArchivo, uploadVideoFile)
  /**
   * @openapi
   * /videos/{id}/files/{tipo}:
   *   get:
   *     tags: [Archivos]
   *     summary: Ve o descarga un archivo del video
   *     description: >-
   *       Redirige (302) a una **URL firmada** que vence en unos minutos (`SIGNED_URL_MINUTES`); el archivo llega con el
   *       Content-Type con el que se subió. Los archivos de un video **público** se ven sin sesión. Los de un video
   *       **privado**, solo su autor o un admin: sin sesión 401 y con la sesión de otro usuario 404.
   *     parameters:
   *       - $ref: '#/components/parameters/VideoId'
   *       - $ref: '#/components/parameters/FileType'
   *     responses:
   *       302:
   *         description: Redirección a la URL firmada del archivo
   *         headers:
   *           Location: { schema: { type: string }, description: URL firmada (temporal) del archivo }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *       503: { $ref: '#/components/responses/StorageUnavailable' }
   */
  .get(validate({ params: videoFileParams }), getVideoFile)
  /**
   * @openapi
   * /videos/{id}/files/{tipo}:
   *   delete:
   *     tags: [Archivos]
   *     summary: Elimina un archivo del video
   *     description: '**El autor del video o un admin** (403 para los demás). Lo borra del almacenamiento y del video; después responde 404.'
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/VideoId'
   *       - $ref: '#/components/parameters/FileType'
   *     responses:
   *       200:
   *         description: Archivo eliminado
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Message' }
   *             example: { message: 'Archivo eliminado correctamente' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *       503: { $ref: '#/components/responses/StorageUnavailable' }
   */
  .delete(requireAuth, validate({ params: videoFileParams }), videoOwnerOrAdmin, deleteVideoFile);

// Transcripción del video mediante servicio de terceros (Groq Whisper).
// Consultar sigue la misma visibilidad del video; generar y eliminar, solo el autor o un admin.
router
  .route("/:id/transcription")
  /**
   * @openapi
   * /videos/{id}/transcription:
   *   post:
   *     tags: [Transcripción]
   *     summary: Genera o regenera la transcripción del video con Groq Whisper
   *     description: >-
   *       **El autor del video o un admin** (403 para los demás). Lee el archivo del video desde el almacenamiento
   *       en la nube, lo envía al servicio externo **Groq Audio Transcriptions (Whisper)**, transforma la respuesta
   *       al modelo propio de VideoHub, la guarda en `video.transcription` y emite el evento `video:transcribed`.
   *       El video debe tener un `videoFile` subido (no solo URL externa) de hasta 25 MB (`GROQ_MAX_FILE_MB`).
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/VideoId'
   *     requestBody:
   *       required: false
   *       content:
   *         application/json:
   *           schema: { $ref: '#/components/schemas/TranscribeInput' }
   *     responses:
   *       200:
   *         description: Transcripción generada y guardada en el video
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/VideoTranscriptionResponse' }
   *       400: { $ref: '#/components/responses/VideoFileRequired' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *       422: { $ref: '#/components/responses/TranscriptionFileTooLarge' }
   *       502: { $ref: '#/components/responses/ExternalServiceError' }
   *       503: { $ref: '#/components/responses/ExternalServiceUnavailable' }
   *       504: { $ref: '#/components/responses/ExternalServiceTimeout' }
   */
  .post(
    requireAuth,
    validate({ params: idParams, body: transcribeVideoBody }),
    videoOwnerOrAdmin,
    transcribeVideo
  )
  /**
   * @openapi
   * /videos/{id}/transcription:
   *   get:
   *     tags: [Transcripción]
   *     summary: Consulta la transcripción guardada de un video
   *     description: >-
   *       Público si el video es público. Si es privado, solo su autor o un admin (401 sin sesión, 404 con otro usuario).
   *       Responde 404 (`TRANSCRIPTION_NOT_FOUND`) si el video aún no tiene transcripción.
   *     parameters:
   *       - $ref: '#/components/parameters/VideoId'
   *     responses:
   *       200:
   *         description: Transcripción del video
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/VideoTranscriptionResponse' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .get(validate({ params: idParams }), getVideoTranscription)
  /**
   * @openapi
   * /videos/{id}/transcription:
   *   delete:
   *     tags: [Transcripción]
   *     summary: Elimina la transcripción guardada de un video
   *     description: '**El autor del video o un admin** (403 para los demás). Borra `video.transcription` en MongoDB.'
   *     security: [{ bearerAuth: [] }, { cookieAuth: [] }]
   *     parameters:
   *       - $ref: '#/components/parameters/VideoId'
   *     responses:
   *       200:
   *         description: Transcripción eliminada
   *         content:
   *           application/json:
   *             schema: { $ref: '#/components/schemas/Message' }
   *             example: { message: 'Transcripción eliminada correctamente' }
   *       400: { $ref: '#/components/responses/ValidationError' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  .delete(requireAuth, validate({ params: idParams }), videoOwnerOrAdmin, deleteVideoTranscription);

export default router;