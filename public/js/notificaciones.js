/*
 * Notificaciones en las vistas: el menú del avatar en el navbar y la pestaña "Notificaciones" del perfil.
 * Las dos usan las mismas funciones: pedir la lista al API, pintarla y marcar como leídas.
 * Después de marcar, se vuelve a pedir la lista: así lo que se ve siempre es lo que hay en el API.
 */
import { api } from "./api.js";
import { aviso, escapar, fechaCorta } from "./ui.js";

/** "Hace un momento", "Hace 5 min", "Hace 3 h", "Hace 2 días" y, después de una semana, la fecha. */
export function haceCuanto(fecha) {
  const minutos = Math.floor((Date.now() - new Date(fecha).getTime()) / 60000);
  if (minutos < 1) return "Hace un momento";
  if (minutos < 60) return `Hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `Hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias < 7) return dias === 1 ? "Hace 1 día" : `Hace ${dias} días`;
  return fechaCorta(fecha);
}

/** A dónde lleva una notificación: al comentario, al video o a ninguna parte (bienvenida). */
function enlaceDe(n) {
  if (!n.video) return null;
  if (n.comment && n.type !== "video_like") return `/videos/${n.video}#comentario-${n.comment}`;
  return `/videos/${n.video}`;
}

/**
 * Texto de la notificación en HTML. Todo lo que escriben los usuarios (nombre, título, extracto) pasa por
 * escapar(). Hay dos enlaces separados: el nombre lleva al perfil y "tu video" o "tu comentario" al contenido.
 */
export function textoDe(n) {
  const actor = n.actor
    ? `<a class="notif-actor" href="/users/${escapar(n.actor.userId)}"><strong>${escapar(n.actor.username)}</strong></a>`
    : "<strong>Alguien</strong>";
  const href = enlaceDe(n);
  const enlace = (texto) => (href ? `<a class="notif-enlace" href="${href}">${texto}</a>` : texto);
  const titulo = n.videoTitle ? ` «${escapar(n.videoTitle)}»` : "";
  const extracto = n.excerpt ? `: “${escapar(n.excerpt)}”` : "";

  switch (n.type) {
    case "video_comment":
      return `${actor} comentó en ${enlace("tu video" + titulo)}${extracto}`;
    case "comment_reply":
      return `${actor} respondió a ${enlace("tu comentario")}${extracto}`;
    case "video_like":
      return `${actor} le dio me gusta a ${enlace("tu video" + titulo)}`;
    case "comment_like":
      return `${actor} le dio me gusta a ${enlace("tu comentario")}${extracto}`;
    case "welcome":
      return "¡Te damos la bienvenida a <strong>VideoHub</strong>!";
    default:
      return "Tienes una notificación nueva";
  }
}

function htmlDe(n) {
  const icono = { video_comment: "💬", comment_reply: "↩", video_like: "♥", comment_like: "♥", welcome: "👋" }[n.type] ?? "🔔";
  return `
    <li class="notificacion ${n.read ? "" : "nueva"}" data-id="${escapar(n._id)}">
      <span class="notif-icono" aria-hidden="true">${icono}</span>
      <div class="notif-texto">
        <p>${textoDe(n)}</p>
        <time class="meta" title="${escapar(new Date(n.createdAt).toLocaleString("es-MX"))}">${haceCuanto(n.createdAt)}</time>
      </div>
      ${n.read ? "" : '<button class="notif-marcar" type="button" title="Marcar como leída" aria-label="Marcar como leída"></button>'}
    </li>`;
}

/** Pone el número de notificaciones sin leer en la insignia del navbar y en la pestaña del perfil. */
export function mostrarSinLeer(cantidad) {
  document.querySelectorAll(".conteo-notificaciones").forEach((elemento) => {
    elemento.textContent = cantidad;
    elemento.hidden = cantidad === 0;
  });
}

/** Pide las últimas notificaciones al API y las pinta en la lista (un <ul>). */
export async function cargarNotificaciones(lista, limite) {
  try {
    const respuesta = await api.get(`/api/notifications?limit=${limite}`);
    lista.innerHTML = respuesta.data.length
      ? respuesta.data.map(htmlDe).join("")
      : '<li class="notif-vacia">No tienes notificaciones.</li>';
    mostrarSinLeer(respuesta.unreadCount);
  } catch (error) {
    lista.innerHTML = '<li class="notif-vacia">No se pudieron cargar las notificaciones.</li>';
  }
}

/**
 * Clics dentro de una lista: el punto azul marca la notificación como leída, y un enlace de una notificación
 * sin leer primero la marca y después navega. `recargar` vuelve a pedir la lista.
 */
export function conectarLista(lista, recargar) {
  lista.addEventListener("click", async (evento) => {
    const item = evento.target.closest(".notificacion");
    if (!item) return;
    const marcar = evento.target.closest(".notif-marcar");
    const enlace = evento.target.closest("a");

    if (marcar) {
      await marcarLeida(item.dataset.id);
      await recargar();
    } else if (enlace && item.classList.contains("nueva")) {
      evento.preventDefault();
      await marcarLeida(item.dataset.id);
      location.href = enlace.href;
    }
  });
}

async function marcarLeida(id) {
  try {
    await api.patch(`/api/notifications/${id}/read`);
  } catch (error) {
    aviso(error.message, "error");
  }
}

/** Marca todas como leídas y vuelve a pedir la lista. */
export async function marcarTodas(recargar) {
  try {
    await api.patch("/api/notifications/read-all");
    await recargar();
  } catch (error) {
    aviso(error.message, "error");
  }
}

/** Menú del avatar en el navbar: al abrirlo pide las últimas 5. */
export function iniciarMenu() {
  const menu = document.getElementById("menu-usuario");
  const lista = document.getElementById("menu-notificaciones-lista");
  if (!menu || !lista) return;

  const recargar = () => cargarNotificaciones(lista, 5);
  menu.addEventListener("toggle", () => {
    if (menu.open) recargar();
  });
  conectarLista(lista, recargar);
  document.getElementById("menu-marcar-todas")?.addEventListener("click", () => marcarTodas(recargar));
}
