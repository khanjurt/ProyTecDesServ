/*
 * Página del detalle de un video (views/videos/detail.handlebars).
 *  1. Contar la reproducción la primera vez que se da play.
 *  2. "Me gusta" del video.
 *  3. Compartir (copiar el enlace).
 *  4. Editar y eliminar el video (solo el autor o un admin ven los botones; el API también lo revisa).
 *  5. Comentarios: listar, ordenar, publicar, responder, editar, eliminar y "me gusta".
 */
import { api, subirArchivo } from "../api.js";
import { sesion, aviso, mostrarError, datosDe, escapar, fechaCorta, conectarDialogo } from "../ui.js";

const pagina = document.getElementById("detalle-video");
const videoId = pagina.dataset.videoId;
const urlLogin = pagina.dataset.loginUrl;
const usuario = sesion();

/* ---------- 1. Reproducciones: se cuenta solo la primera vez que se da play en esta visita ---------- */

const reproductor = document.getElementById("reproductor");
let reproduccionContada = false;
reproductor?.addEventListener("play", async () => {
  if (reproduccionContada) return;
  reproduccionContada = true;
  try {
    const { views } = await api.post(`/api/videos/${videoId}/views`);
    document.getElementById("vistas").textContent = views;
  } catch {
    reproduccionContada = false; // se intenta otra vez en el siguiente play
  }
});

/* ---------- 2. "Me gusta" del video ---------- */

// Sin sesión el botón es un enlace al login (lo pinta la plantilla). Con sesión, data-reaction-id guarda
// el id de mi reacción: si está vacío la creo, si tiene valor la borro.
const botonLike = document.getElementById("like-video");
botonLike?.addEventListener("click", async () => {
  const conteo = document.getElementById("like-video-conteo");
  botonLike.disabled = true;
  try {
    if (botonLike.dataset.reactionId) {
      await api.delete(`/api/reactions/${botonLike.dataset.reactionId}`);
      botonLike.dataset.reactionId = "";
      conteo.textContent = Number(conteo.textContent) - 1;
    } else {
      const reaccion = await api.post("/api/reactions", { video: videoId, type: "like" });
      botonLike.dataset.reactionId = reaccion._id;
      conteo.textContent = Number(conteo.textContent) + 1;
    }
    botonLike.setAttribute("aria-pressed", botonLike.dataset.reactionId ? "true" : "false");
  } catch (error) {
    mostrarError(error);
  } finally {
    botonLike.disabled = false;
  }
});

/* ---------- 3. Compartir ---------- */

document.getElementById("compartir")?.addEventListener("click", async () => {
  const enlace = `${location.origin}/videos/${videoId}`;
  try {
    await navigator.clipboard.writeText(enlace);
    aviso("Enlace copiado al portapapeles.");
  } catch {
    aviso(`Copia este enlace: ${enlace}`);
  }
});

/* ---------- 4. Editar y eliminar el video ---------- */

const botonEditar = document.getElementById("editar-video");
const dialogoEditar = document.getElementById("dialogo-editar-video");
if (botonEditar && dialogoEditar) {
  const formulario = conectarDialogo(botonEditar, dialogoEditar);
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    // Los archivos no van en el JSON: se suben aparte, después de guardar los datos
    const { archivoVideo, archivoMiniatura, ...datos } = datosDe(formulario);
    const boton = formulario.querySelector('[type="submit"]');
    boton.disabled = true;
    boton.textContent = "Guardando…";
    try {
      await api.patch(`/api/videos/${videoId}`, datos);
      await subirArchivo(videoId, "video", archivoVideo);
      await subirArchivo(videoId, "thumbnail", archivoMiniatura);
      location.reload(); // la página se vuelve a generar con los datos guardados
    } catch (error) {
      mostrarError(error, formulario);
      boton.disabled = false;
      boton.textContent = "Guardar cambios";
    }
  });
  // Desde "Editar" en Mis videos del perfil se llega con #editar
  if (location.hash === "#editar") dialogoEditar.showModal();
}

document.getElementById("eliminar-video")?.addEventListener("click", async () => {
  if (!confirm("¿Eliminar este video? También se borrarán sus comentarios y me gusta. No se puede deshacer.")) return;
  try {
    await api.delete(`/api/videos/${videoId}`);
    location.href = "/videos";
  } catch (error) {
    mostrarError(error);
  }
});

/* ---------- 4.1 Transcripción con Groq Whisper ---------- */

const botonTranscribir = document.getElementById("generar-transcripcion");
botonTranscribir?.addEventListener("click", async () => {
  const textoOriginal = botonTranscribir.textContent;
  botonTranscribir.disabled = true;
  botonTranscribir.textContent = "Transcribiendo…";
  try {
    const { transcription } = await api.post(`/api/videos/${videoId}/transcription`, {});
    const textoEl = document.getElementById("transcripcion-texto");
    const metaEl = document.getElementById("transcripcion-meta");
    if (textoEl) {
      textoEl.classList.remove("vacio");
      textoEl.textContent = transcription.text || "(Sin voz detectada en el audio)";
    }
    if (metaEl) {
      metaEl.textContent = `Idioma: ${transcription.language} · Modelo: ${transcription.model} · Recién generada`;
    }
    botonTranscribir.textContent = "Regenerar transcripción";
    aviso("Transcripción generada y guardada.");
  } catch (error) {
    mostrarError(error);
    botonTranscribir.textContent = textoOriginal;
  } finally {
    botonTranscribir.disabled = false;
  }
});

/* ---------- 5. Comentarios ---------- */

const lista = document.getElementById("comentarios-lista");
const estado = document.getElementById("comentarios-estado");
const orden = document.getElementById("comentarios-orden");
const total = document.getElementById("comentarios-total");
let comentarios = []; // lo que regresó el API: cada comentario principal con sus respuestas en replies

/** HTML de un comentario (o respuesta). El texto de los usuarios siempre pasa por escapar(). */
function htmlComentario(c, esRespuesta) {
  const esMio = usuario && c.author.userId === usuario.id;
  const botones = [
    `<button class="boton-like boton-like-mini" type="button" data-accion="like" aria-pressed="${c.likedByMe}">
       <span class="corazon" aria-hidden="true"></span> ${c.likesCount}
     </button>`,
    usuario && !esRespuesta ? '<button class="boton-texto" type="button" data-accion="responder">Responder</button>' : "",
    esMio ? '<button class="boton-texto" type="button" data-accion="editar">Editar</button>' : "",
    esMio || usuario?.esAdmin ? '<button class="boton-texto boton-texto-peligro" type="button" data-accion="eliminar">Eliminar</button>' : "",
  ].join("");
  const editado = c.updatedAt !== c.createdAt ? ' <span class="meta">(editado)</span>' : "";
  const respuestas = (c.replies ?? []).map((r) => htmlComentario(r, true)).join("");

  return `
    <li class="comentario" id="comentario-${c._id}" data-id="${c._id}">
      <span class="avatar avatar-sm" aria-hidden="true">${escapar(c.author.username)}</span>
      <div class="comentario-cuerpo">
        <p class="comentario-cabecera">
          <a class="enlace-autor" href="/users/${escapar(c.author.userId)}"><strong>${escapar(c.author.username)}</strong></a>
          <span class="meta">${fechaCorta(c.createdAt)}</span>${editado}
        </p>
        <p class="comentario-texto">${escapar(c.content)}</p>
        <div class="comentario-acciones">${botones}</div>
        ${respuestas ? `<ul class="respuestas">${respuestas}</ul>` : ""}
      </div>
    </li>`;
}

/** Pide los comentarios al API (cada principal con sus respuestas) y los pinta. */
async function cargarComentarios() {
  try {
    comentarios = await api.get(`/api/comments?video=${videoId}&sort=${orden.value}&threads=true`);
    lista.innerHTML = comentarios.map((c) => htmlComentario(c, false)).join("");
    total.textContent = comentarios.reduce((suma, c) => suma + 1 + c.replies.length, 0);
    estado.textContent = comentarios.length ? "" : "Aún no hay comentarios. Sé la primera persona en comentar.";
    // Si se llegó desde una notificación (#comentario-<id>), se baja hasta ese comentario
    if (location.hash.startsWith("#comentario-")) document.querySelector(location.hash)?.scrollIntoView({ block: "center" });
  } catch (error) {
    estado.textContent = "No se pudieron cargar los comentarios.";
  }
}

/** Busca un comentario (o respuesta) por id en lo que regresó el API. */
function buscar(id) {
  for (const c of comentarios) {
    if (c._id === id) return c;
    const respuesta = c.replies.find((r) => r._id === id);
    if (respuesta) return respuesta;
  }
  return null;
}

/** Formulario pequeño (responder o editar) debajo de un comentario. Al enviar llama a guardar(texto). */
function abrirFormulario(item, textoInicial, textoBoton, guardar) {
  if (item.querySelector(":scope > .comentario-cuerpo > .comentario-form")) return; // ya está abierto
  const formulario = document.createElement("form");
  formulario.className = "comentario-form";
  formulario.innerHTML = `
    <textarea name="content" rows="2" maxlength="1000" required>${escapar(textoInicial)}</textarea>
    <div class="comentar-botones">
      <button class="boton-texto" type="button" data-cancelar>Cancelar</button>
      <button class="boton-principal" type="submit">${textoBoton}</button>
    </div>`;
  formulario.querySelector("[data-cancelar]").addEventListener("click", () => formulario.remove());
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    try {
      await guardar(formulario.elements.content.value);
      await cargarComentarios();
    } catch (error) {
      mostrarError(error, formulario);
    }
  });
  item.querySelector(":scope > .comentario-cuerpo > .comentario-acciones").after(formulario);
  formulario.elements.content.focus();
}

// Un solo listener para todos los botones de los comentarios
lista.addEventListener("click", async (evento) => {
  const boton = evento.target.closest("button[data-accion]");
  if (!boton) return;
  const item = boton.closest(".comentario");
  const comentario = buscar(item.dataset.id);
  const accion = boton.dataset.accion;

  if (accion === "like") {
    if (!usuario) return (location.href = urlLogin);
    try {
      const url = `/api/comments/${comentario._id}/like`;
      if (comentario.likedByMe) await api.delete(url);
      else await api.post(url);
      await cargarComentarios();
    } catch (error) {
      mostrarError(error);
    }
  }

  if (accion === "responder") {
    abrirFormulario(item, "", "Responder", (texto) =>
      api.post("/api/comments", { video: videoId, content: texto, parent: comentario._id }));
  }

  if (accion === "editar") {
    abrirFormulario(item, comentario.content, "Guardar", (texto) =>
      api.patch(`/api/comments/${comentario._id}`, { content: texto }));
  }

  if (accion === "eliminar") {
    const respuestas = comentario.replies?.length ?? 0;
    const mensaje = respuestas
      ? `¿Eliminar este comentario y sus ${respuestas} respuesta(s)? No se puede deshacer.`
      : "¿Eliminar este comentario? No se puede deshacer.";
    if (!confirm(mensaje)) return;
    try {
      await api.delete(`/api/comments/${comentario._id}`);
      await cargarComentarios();
    } catch (error) {
      mostrarError(error);
    }
  }
});

// Publicar un comentario nuevo
const formComentar = document.getElementById("form-comentar");
formComentar?.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  try {
    await api.post("/api/comments", { video: videoId, content: datosDe(formComentar).content });
    formComentar.reset();
    await cargarComentarios();
  } catch (error) {
    mostrarError(error, formComentar);
  }
});

orden.addEventListener("change", cargarComentarios);
cargarComentarios();
