/*
 * Redirecciones después de iniciar sesión (?next=).
 *
 * El destino lo controla quien arma el enlace, así que antes de redirigir se valida que sea una ruta de
 * VideoHub. Si no se validara, un enlace como /login?next=https://sitio-falso.com mandaría al usuario a otro
 * sitio justo después de escribir su contraseña (open redirect).
 */

// Adónde ir después del login cuando no hay un destino válido. 
export const DEFAULT_AFTER_LOGIN = "/profile";

// Origen ficticio solo para interpretar la ruta con URL y comprobar que no se sale del sitio
const ORIGEN_INTERNO = "http://videohub.local";

// Páginas a las que no tiene sentido volver después de iniciar sesión (o que harían un ciclo)
const RUTAS_EXCLUIDAS = new Set(["/login", "/register", "/logout", "/forgot-password", "/reset-password"]);

const LONGITUD_MAXIMA = 2048;

/**
 * Devuelve `valor` como ruta interna segura (pathname + query + hash), o null si no lo es.
 * Se rechaza:
 * - lo que no sea texto, esté vacío o sea demasiado largo;
 * - lo que no empiece con una sola "/" (https://..., //sitio.com, javascript:...);
 * - las barras invertidas y los caracteres de control, que algunos navegadores convierten en "/";
 * - las rutas del API y las páginas de acceso (login, registro, recuperar contraseña).
 */
export function safeRedirectPath(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const ruta = valor.trim();
  if (ruta === "" || ruta.length > LONGITUD_MAXIMA) return null;
  if (!ruta.startsWith("/") || ruta.startsWith("//")) return null;
  if (/[\\\u0000-\u001f\u007f]/.test(ruta)) return null;

  let url: URL;
  try {
    url = new URL(ruta, ORIGEN_INTERNO);
  } catch {
    return null;
  }
  if (url.origin !== ORIGEN_INTERNO) return null;

  // Express no distingue mayúsculas ni la "/" final en las rutas: /LOGIN/ también es el login
  const comparable = (url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname).toLowerCase();
  if (RUTAS_EXCLUIDAS.has(comparable) || comparable === "/api" || comparable.startsWith("/api/")) return null;

  return url.pathname + url.search + url.hash;
}

// `ruta` con el parámetro ?next= si `destino` es válido; sin él, si no lo es. 
export function withNext(ruta: string, destino: unknown): string {
  const seguro = safeRedirectPath(destino);
  return seguro ? `${ruta}?next=${encodeURIComponent(seguro)}` : ruta;
}

// Enlace al login que, después de iniciar sesión, regresa a `destino`. 
export function loginUrl(destino?: unknown): string {
  return withNext("/login", destino);
}

// Enlace al registro que conserva `destino` para cuando la persona inicie sesión. 
export function registerUrl(destino?: unknown): string {
  return withNext("/register", destino);
}
