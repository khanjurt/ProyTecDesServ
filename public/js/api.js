/*
 * Llamadas al API desde las vistas.
 * Mandan y reciben JSON (excepto subir, que manda un archivo) y usan la cookie de sesión del navegador.
 * Si el API responde con error, se lanza un ApiError con el mensaje y los detalles que regresó el servidor,
 * para que cada página lo muestre (ver mostrarError en ui.js).
 */

export class ApiError extends Error {
  constructor(status, mensaje, detalles = []) {
    super(mensaje);
    this.status = status; // código HTTP (0 si no hubo respuesta del servidor)
    this.detalles = detalles; // errores por campo: [{ field, message }]
  }
}

async function peticion(metodo, url, cuerpo) {
  const opciones = { method: metodo, headers: {}, credentials: "same-origin" };
  if (cuerpo instanceof FormData) {
    // Archivo: el navegador pone solo el Content-Type multipart/form-data
    opciones.body = cuerpo;
  } else if (cuerpo !== undefined) {
    opciones.headers["Content-Type"] = "application/json";
    opciones.body = JSON.stringify(cuerpo);
  }

  let respuesta;
  try {
    respuesta = await fetch(url, opciones);
  } catch {
    throw new ApiError(0, "No se pudo conectar con el servidor. Revisa tu conexión.");
  }

  const datos = await respuesta.json().catch(() => null);
  if (respuesta.ok) return datos;

  // Sin sesión (o la sesión venció): al login, y después regresa a esta página
  if (respuesta.status === 401) {
    location.href = "/login?next=" + encodeURIComponent(location.pathname);
  }

  // Formato de error del API: { error: { message, details } }
  const error = datos?.error ?? {};
  throw new ApiError(respuesta.status, error.message ?? "Ocurrió un error. Intenta de nuevo.", error.details ?? []);
}

export const api = {
  get: (url) => peticion("GET", url),
  post: (url, cuerpo) => peticion("POST", url, cuerpo),
  patch: (url, cuerpo) => peticion("PATCH", url, cuerpo),
  delete: (url) => peticion("DELETE", url),
};

/**
 * Sube un archivo de un video (tipo "video" o "thumbnail") por multipart/form-data en el campo "file".
 * Si el input se dejó vacío no hace nada.
 */
export async function subirArchivo(videoId, tipo, archivo) {
  if (!archivo || archivo.size === 0) return null;
  const formulario = new FormData();
  formulario.append("file", archivo);
  return peticion("POST", `/api/videos/${videoId}/files/${tipo}`, formulario);
}
