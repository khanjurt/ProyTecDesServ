/*
 * Detecta el tipo real de un archivo leyendo sus primeros bytes (es decir su "firma" o magic bytes).
 * No se confía en la extensión ni en el mimetype que manda el cliente: como por ejemplo un .exe renombrado a .png no tiene la firma de un PNG y se rechaza.
 */

export interface TipoDetectado {
  mime: string;
  ext: string;
}

// Evalua si los bytes del buffer a partir de "inicio" son exactamente "firma"
function empiezaCon(buffer: Buffer, firma: number[], inicio = 0): boolean {
  if (buffer.length < inicio + firma.length) return false;
  return firma.every((byte, i) => buffer[inicio + i] === byte);
}

// evalua si el texto ASCII en esa posición es "texto"? (por ejemplo "WEBP" o "ftyp")
function textoEn(buffer: Buffer, texto: string, inicio: number): boolean {
  return buffer.subarray(inicio, inicio + texto.length).toString("latin1") === texto;
}

// Devuelve el tipo del archivo según su contenido, o null si no es ninguno de los que conocemos.
export function detectarTipo(buffer: Buffer): TipoDetectado | null {
  // JPEG: FF D8 FF
  if (empiezaCon(buffer, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg" };

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (empiezaCon(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: "image/png", ext: "png" };

  // WEBP: "RIFF" + 4 bytes de tamaño + "WEBP"
  if (textoEn(buffer, "RIFF", 0) && textoEn(buffer, "WEBP", 8)) return { mime: "image/webp", ext: "webp" };

  // MP4: 4 bytes de tamaño + "ftyp"
  if (textoEn(buffer, "ftyp", 4)) return { mime: "video/mp4", ext: "mp4" };

  // WEBM: firma EBML 1A 45 DF A3 y la palabra "webm" en el encabezado
  if (empiezaCon(buffer, [0x1a, 0x45, 0xdf, 0xa3]) && buffer.subarray(0, 64).toString("latin1").includes("webm")) {
    return { mime: "video/webm", ext: "webm" };
  }

  return null;
}
