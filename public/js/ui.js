/*
 * Funciones comunes de las vistas: avisos, errores de formularios y datos de la sesión.
 */

/** Datos del usuario con sesión, que el layout pone en <body data-user-id data-user-role>. null si no hay sesión. */
export function sesion() {
  const { userId, userRole } = document.body.dataset;
  return userId ? { id: userId, esAdmin: userRole === "admin" } : null;
}

/** Muestra un aviso en la esquina de la pantalla durante unos segundos. tipo: "exito" o "error". */
export function aviso(mensaje, tipo = "exito") {
  const contenedor = document.getElementById("avisos");
  if (!contenedor) return alert(mensaje);
  const div = document.createElement("div");
  div.className = `aviso aviso-${tipo}`;
  div.textContent = mensaje;
  contenedor.append(div);
  setTimeout(() => div.remove(), 5000);
}

/** Quita los mensajes de error que haya en un formulario. */
export function limpiarErrores(formulario) {
  formulario.querySelectorAll(".campo-error").forEach((e) => e.remove());
}

/**
 * Muestra un error del API. Si trae errores por campo (400 de validación o 409 de duplicado) y hay formulario,
 * cada mensaje aparece debajo de su campo; si no, se muestra como aviso.
 */
export function mostrarError(error, formulario) {
  if (formulario) limpiarErrores(formulario);
  let mostradosEnCampos = 0;
  for (const detalle of error.detalles ?? []) {
    const campo = formulario?.elements.namedItem(detalle.field);
    if (!campo) continue;
    const mensaje = document.createElement("small");
    mensaje.className = "campo-error";
    mensaje.textContent = detalle.message;
    campo.after(mensaje);
    mostradosEnCampos++;
  }
  if (mostradosEnCampos === 0) aviso(error.message, "error");
}

/** Los valores de un formulario como objeto: { nombreDelCampo: valor }. */
export function datosDe(formulario) {
  return Object.fromEntries(new FormData(formulario));
}

/** Escapa el texto antes de meterlo en HTML, para que nadie pueda inyectar etiquetas (XSS). */
export function escapar(texto) {
  return String(texto ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Fecha corta en español, por ejemplo "26 nov 2026". */
export function fechaCorta(fecha) {
  return new Date(fecha).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
}

/** Abre y cierra un <dialog> con su botón. Al cerrar, el formulario vuelve a sus valores y sin errores. */
export function conectarDialogo(boton, dialogo) {
  const formulario = dialogo.querySelector("form");
  boton.addEventListener("click", () => dialogo.showModal());
  dialogo.querySelector("[data-cerrar]")?.addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("close", () => {
    formulario.reset();
    limpiarErrores(formulario);
  });
  return formulario;
}
