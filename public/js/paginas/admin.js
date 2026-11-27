/*
 * Panel de administración (views/admin/dashboard.handlebars).
 *  - Usuarios: cambiar el rol (no el propio) y eliminar.
 *  - Categorías: crear, editar y eliminar.
 * Cada acción llama al API y, si sale bien, recarga la página. Si el API la rechaza (por ejemplo, 409 porque
 * el usuario creó categorías o porque la categoría tiene videos), se muestra el mensaje que regresa.
 */
import { api } from "../api.js";
import { mostrarError, datosDe } from "../ui.js";

/* ---------- Usuarios ---------- */

document.getElementById("tabla-usuarios")?.addEventListener("click", async (evento) => {
  const boton = evento.target.closest("button[data-accion]");
  if (!boton) return;
  const { userId, username, role } = boton.closest("tr").dataset;

  try {
    if (boton.dataset.accion === "rol") {
      const nuevoRol = role === "admin" ? "user" : "admin";
      const pregunta = nuevoRol === "admin" ? `¿Hacer administrador a ${username}?` : `¿Quitarle el rol de administrador a ${username}?`;
      if (!confirm(pregunta)) return;
      await api.patch(`/api/users/${userId}/role`, { role: nuevoRol });
    }

    if (boton.dataset.accion === "eliminar-usuario") {
      if (!confirm(`¿Eliminar a ${username}? Se borrarán sus videos, comentarios y me gusta. No se puede deshacer.`)) return;
      await api.delete(`/api/users/${userId}`);
    }

    location.reload();
  } catch (error) {
    mostrarError(error);
  }
});

/* ---------- Categorías ---------- */

// Crear
const formNueva = document.getElementById("form-nueva-categoria");
formNueva.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  try {
    await api.post("/api/categories", datosDe(formNueva));
    location.reload();
  } catch (error) {
    mostrarError(error, formNueva); // p. ej. 409: ya existe una categoría con ese nombre
  }
});

// Editar: el diálogo se llena con los datos de la fila
const dialogo = document.getElementById("dialogo-categoria");
const formEditar = document.getElementById("form-editar-categoria");
let categoriaId = null;
dialogo.querySelector("[data-cerrar]").addEventListener("click", () => dialogo.close());
formEditar.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  try {
    await api.patch(`/api/categories/${categoriaId}`, datosDe(formEditar));
    location.reload();
  } catch (error) {
    mostrarError(error, formEditar);
  }
});

document.getElementById("tabla-categorias")?.addEventListener("click", async (evento) => {
  const boton = evento.target.closest("button[data-accion]");
  if (!boton) return;
  const fila = boton.closest("tr");

  if (boton.dataset.accion === "editar-categoria") {
    categoriaId = fila.dataset.categoryId;
    formEditar.elements.name.value = fila.dataset.name;
    formEditar.elements.description.value = fila.dataset.description;
    dialogo.showModal();
  }

  if (boton.dataset.accion === "eliminar-categoria") {
    if (!confirm(`¿Eliminar la categoría «${fila.dataset.name}»?`)) return;
    try {
      await api.delete(`/api/categories/${fila.dataset.categoryId}`);
      location.reload();
    } catch (error) {
      mostrarError(error); // 409 si la categoría tiene videos
    }
  }
});
