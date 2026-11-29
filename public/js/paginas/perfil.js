/*
 * Página de mi perfil (views/user/profile.handlebars).
 *  - Reenviar el correo de verificación.
 *  - Editar el perfil y cambiar (o crear) la contraseña.
 *  - Eliminar la cuenta.
 *  - Subir un video nuevo con su archivo y su miniatura.
 *  - Eliminar videos desde "Mis videos" (Editar lleva al detalle del video).
 *  - Pestaña de notificaciones.
 * Después de cada cambio se recarga la página, así todo lo que se ve viene del servidor.
 */
import { api, subirArchivo } from "../api.js";
import { aviso, mostrarError, datosDe, conectarDialogo } from "../ui.js";
import { cargarNotificaciones, conectarLista, marcarTodas } from "../notificaciones.js";

const userId = document.getElementById("perfil").dataset.userId;

/* ---------- Subir un video ---------- */

const formularioSubir = document.getElementById("form-subir");
if (formularioSubir) {
  // Las zonas de archivo ocultan el input: se muestra el nombre del archivo elegido
  formularioSubir.querySelectorAll('input[type="file"]').forEach((input) => {
    input.addEventListener("change", () => {
      const texto = input.closest(".zona-archivo").querySelector("[data-nombre-archivo]");
      if (input.files[0]) texto.textContent = input.files[0].name;
    });
  });

  formularioSubir.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const { archivoVideo, archivoMiniatura, ...datos } = datosDe(formularioSubir);
    if (!archivoVideo || archivoVideo.size === 0) {
      aviso("Elige el archivo del video.", "error");
      return;
    }

    const boton = document.getElementById("boton-publicar");
    boton.disabled = true;
    boton.textContent = "Subiendo…";
    let video = null;
    try {
      // 1. Se crea el video con sus datos y 2. se suben sus archivos
      video = await api.post("/api/videos", datos);
      await subirArchivo(video._id, "video", archivoVideo);
      await subirArchivo(video._id, "thumbnail", archivoMiniatura);
      location.href = `/videos/${video._id}`;
    } catch (error) {
      // Si el archivo no se pudo subir, se borra el video recién creado para no dejarlo sin archivo
      if (video) await api.delete(`/api/videos/${video._id}`).catch(() => {});
      mostrarError(error, formularioSubir);
      boton.disabled = false;
      boton.textContent = "Publicar video";
    }
  });
}

/* ---------- Reenviar el correo de verificación ---------- */

document.getElementById("reenviar-verificacion")?.addEventListener("click", async (evento) => {
  evento.target.disabled = true;
  try {
    await api.post("/api/auth/resend-verification");
    aviso("Te enviamos un nuevo enlace de verificación. Revisa tu correo.");
  } catch (error) {
    mostrarError(error);
  } finally {
    evento.target.disabled = false;
  }
});

/* ---------- Editar perfil ---------- */

const formPerfil = conectarDialogo(document.getElementById("abrir-editar-perfil"), document.getElementById("dialogo-editar-perfil"));
formPerfil.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const datos = datosDe(formPerfil);
  const correoAnterior = formPerfil.elements.email.defaultValue;
  try {
    await api.patch(`/api/users/${userId}`, datos);
    // Con un correo nuevo la cuenta queda sin verificar: se manda el enlace al correo nuevo
    if (datos.email !== correoAnterior) {
      await api.post("/api/auth/resend-verification");
      alert(`Te enviamos un enlace a ${datos.email} para verificar tu correo nuevo.`);
    }
    location.reload();
  } catch (error) {
    mostrarError(error, formPerfil); // p. ej. 409: el usuario o el correo ya están en uso
  }
});

/* ---------- Cambiar o crear la contraseña ---------- */

const dialogoContrasena = document.getElementById("dialogo-contrasena");
const formContrasena = conectarDialogo(document.getElementById("abrir-contrasena"), dialogoContrasena);
formContrasena.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const { currentPassword, newPassword, confirmar } = datosDe(formContrasena);
  if (newPassword !== confirmar) {
    mostrarError({ detalles: [{ field: "confirmar", message: "Las contraseñas no coinciden." }] }, formContrasena);
    return;
  }
  try {
    // currentPassword no existe en las cuentas creadas con Google (no tienen contraseña)
    const { message } = await api.post("/api/auth/change-password", { currentPassword, newPassword });
    dialogoContrasena.close();
    aviso(message);
  } catch (error) {
    mostrarError(error, formContrasena);
  }
});

/* ---------- Eliminar la cuenta ---------- */

document.getElementById("abrir-eliminar-cuenta").addEventListener("click", async () => {
  const seguro = confirm(
    "¿Eliminar tu cuenta? Se borrarán tus videos, comentarios, me gusta y notificaciones. No se puede deshacer."
  );
  if (!seguro) return;
  try {
    await api.delete(`/api/users/${userId}`); // el API también cierra la sesión
    location.href = "/";
  } catch (error) {
    mostrarError(error); // p. ej. 409: la cuenta creó categorías
  }
});

/* ---------- Mis videos: eliminar ---------- */

document.getElementById("mis-videos-lista")?.addEventListener("click", async (evento) => {
  const boton = evento.target.closest('[data-accion="eliminar-video"]');
  if (!boton) return;
  if (!confirm("¿Eliminar este video? También se borrarán sus comentarios y me gusta.")) return;
  const videoId = boton.closest("[data-video-id]").dataset.videoId;
  try {
    await api.delete(`/api/videos/${videoId}`);
    location.reload();
  } catch (error) {
    mostrarError(error);
  }
});

/* ---------- Notificaciones ---------- */

const listaNotificaciones = document.getElementById("perfil-notificaciones-lista");
const recargarNotificaciones = () => cargarNotificaciones(listaNotificaciones, 50);
conectarLista(listaNotificaciones, recargarNotificaciones);
document.getElementById("perfil-marcar-todas").addEventListener("click", () => marcarTodas(recargarNotificaciones));
recargarNotificaciones();
