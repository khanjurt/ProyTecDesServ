import fs from "node:fs/promises";
import path from "node:path";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { AppError } from "../middleware/error.middleware.js";
import { getLogger } from "../config/logger.js";

/*
 * Almacenamiento de archivos. Es el único módulo que sabe dónde quedan los archivos.
 * los controladores y servicios solo llaman a guardarArchivo, obtenerUrl y eliminarArchivo.
 *
 * STORAGE_DRIVER elige la implementación.
 *   - cloud (por defecto): Cloudflare R2 con el SDK de S3 (R2 es compatible con la API de S3,
 *     solo cambia el endpoint). El bucket es privado y los archivos se entregan con URLs firmadas.
 *   - local: carpeta uploads/ del proyecto, solo para desarrollar sin internet.
 */

// Se lee al usarse y no al importar, para que funcione también en scripts que cargan el .env después, como el seed
export function usaAlmacenamientoLocal(): boolean {
  return process.env.STORAGE_DRIVER === "local";
}

// Carpeta del modo local (está en .gitignore)
export const CARPETA_LOCAL = path.resolve(__dirname, "..", "..", "uploads");


let cliente: S3Client | null = null;

// El cliente se crea la primera vez que se usa, con las variables del .env
function clienteS3(): S3Client {
  if (!cliente) {
    cliente = new S3Client({
      region: process.env.S3_REGION || "auto",
      endpoint: process.env.S3_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
      },
      // R2 no necesita las sumas de verificación extra que las versiones nuevas del SDK agregan por defecto
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return cliente;
}

function bucket(): string {
  return process.env.S3_BUCKET ?? "";
}

// Si la nube falla se registra el error y el cliente recibe un 503 sin detalles
function errorDeAlmacenamiento(err: unknown, accion: string, key: string): AppError {
  getLogger("storage").error({ err, accion, key }, "Falló el almacenamiento de archivos");
  return new AppError(503, "El almacenamiento de archivos no está disponible, intenta más tarde", undefined, "STORAGE_UNAVAILABLE");
}

// Guarda un archivo con la clave indicada (por ejemplo "thumbnails/<uuid>.png")
export async function guardarArchivo(key: string, contenido: Buffer, contentType: string): Promise<void> {
  try {
    if (usaAlmacenamientoLocal()) {
      const destino = path.join(CARPETA_LOCAL, key);
      await fs.mkdir(path.dirname(destino), { recursive: true });
      await fs.writeFile(destino, contenido);
      return;
    }
    await clienteS3().send(
      new PutObjectCommand({ Bucket: bucket(), Key: key, Body: contenido, ContentType: contentType })
    );
  } catch (err) {
    throw errorDeAlmacenamiento(err, "guardar", key);
  }
}


// URL para ver o descargar el archivo
// En la nube es una URL firmada que vence en unos minutos
export async function obtenerUrl(key: string): Promise<string> {
  if (usaAlmacenamientoLocal()) {
    return `/uploads/${key}`;
  }
  try {
    const minutosUrl = Number(process.env.SIGNED_URL_MINUTES) || 5; // minutos que dura la URL firmada
    const comando = new GetObjectCommand({ Bucket: bucket(), Key: key });
    return await getSignedUrl(clienteS3(), comando, { expiresIn: minutosUrl * 60 });
  } catch (err) {
    throw errorDeAlmacenamiento(err, "obtenerUrl", key);
  }
}

// Lee el contenido binario de un archivo desde el almacenamiento configurado (R2 o carpeta local)
export async function leerArchivo(key: string): Promise<Buffer> {
  try {
    if (usaAlmacenamientoLocal()) {
      return await fs.readFile(path.join(CARPETA_LOCAL, key));
    }
    const resp = await clienteS3().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
    if (!resp.Body) {
      throw new Error("El objeto en el almacenamiento no devolvió contenido");
    }
    const bytes = await resp.Body.transformToByteArray();
    return Buffer.from(bytes);
  } catch (err) {
    throw errorDeAlmacenamiento(err, "leer", key);
  }
}

// Elimina el archivo. Si ya no existía no es un error
export async function eliminarArchivo(key: string): Promise<void> {
  try {
    if (usaAlmacenamientoLocal()) {
      await fs.rm(path.join(CARPETA_LOCAL, key), { force: true });
      return;
    }
    await clienteS3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
  } catch (err) {
    throw errorDeAlmacenamiento(err, "eliminar", key);
  }
}
