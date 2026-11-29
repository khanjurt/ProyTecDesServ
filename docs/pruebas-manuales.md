# Pruebas manuales de las vistas

Lista para revisar las pantallas en el navegador con datos reales. Complementa la colección de Postman, que prueba el API.

## Antes de empezar

1. `docker compose up -d`, `npm run seed` y `npm run dev`.
2. Abre dos navegadores (o una ventana normal y una privada) para tener dos sesiones a la vez.
3. Cuentas del seed: `admin@videohub.com` / `Admin123!`; `maria@videohub.com`, `luis@videohub.com` y los demás usuarios / `Usuario123!`; `sin_verificar@videohub.com` / `Usuario123!`.
4. Ten abierta la consola del navegador (F12): ninguna prueba debe dejar errores en rojo.

Marca cada casilla al comprobarla. "Aviso" es el mensaje temporal de la esquina de la pantalla.

## 1. Acceso (login, registro y `?next=`)

- [ ] Sin sesión, abre un video y pulsa **Iniciar sesión**: la URL lleva `?next=/videos/<id>` y, al entrar, regresa a ese video.
- [ ] Login con contraseña incorrecta: "Correo o contraseña incorrectos" en el formulario, con el correo conservado.
- [ ] Registro con un usuario o correo que ya existe: el error aparece en ese campo y lo escrito se conserva (menos las contraseñas).
- [ ] Registro con contraseñas distintas: error en la confirmación.
- [ ] Registro correcto: lleva al login con el aviso de cuenta creada; llega el correo de verificación (Ethereal o Mailtrap).
- [ ] `/login?next=https://google.com`: después de entrar se queda en VideoHub (`/profile`).

## 2. Navbar y notificaciones

- [ ] Con María, la insignia del avatar muestra sus notificaciones sin leer (el seed deja algunas sin leer).
- [ ] Al abrir el menú aparecen las 5 más recientes con texto, título del video y "hace …"; las no leídas tienen fondo y un punto azul.
- [ ] El punto azul marca esa notificación como leída y la insignia baja en 1.
- [ ] El nombre de quien generó la notificación lleva a su perfil público; "tu video «…»" o "tu comentario" lleva al contenido.
- [ ] Clic en una notificación de comentario sin leer: se marca como leída y lleva al video, que baja hasta ese comentario.
- [ ] **Marcar todas como leídas** en el menú: la insignia desaparece.
- [ ] Con Luis, comenta un video de María. En la ventana de María, recarga la página: la insignia sube en 1.

## 3. Listado de videos (`/videos`)

- [ ] Buscar por título, filtrar por categoría y cambiar el orden con el botón **Filtrar**.
- [ ] Ordenar por **Más vistos**, **Menos vistos** y **Más antiguos**: el orden cambia y el texto dice "Mostrando 1–N de M videos".
- [ ] Con más de 12 videos (crea algunos con el API o Postman): aparecen las páginas; al pasar a la página 2 se conservan búsqueda, categoría y orden.
- [ ] `/videos?page=abc&sort=xyz`: se ve la página 1 normal, sin error.
- [ ] Búsqueda sin resultados: mensaje "No se encontraron videos" y enlace para ver todos.
- [ ] El nombre del autor en cada tarjeta lleva a su perfil público.

## 4. Detalle del video (`/videos/:id`)

- [ ] Reproducir el video suma 1 a las vistas en pantalla; pausar y reproducir otra vez no vuelve a sumar. Solo recargar la página, sin reproducir, no suma.
- [ ] Sin sesión: **Me gusta** lleva al login y regresa al video; no hay botones de responder, editar ni eliminar.
- [ ] Con sesión: **Me gusta** del video cambia de estado y de número; recargar la página conserva el estado.
- [ ] **Compartir**: copia el enlace (aviso "Enlace copiado").
- [ ] Publicar un comentario vacío: error bajo el campo. Publicar uno válido: aparece en la lista y el total sube.
- [ ] Responder un comentario: la respuesta aparece debajo de él. Las respuestas no tienen botón **Responder**.
- [ ] **Me gusta** en un comentario y quitarlo; ordenar por **Más gustados**.
- [ ] Editar un comentario propio: aparece "(editado)". **Cancelar** cierra el formulario sin cambios.
- [ ] Eliminar un comentario con respuestas: la confirmación dice cuántas respuestas se van; al confirmar desaparecen todas.
- [ ] Escribir `<b>hola</b>` en un comentario: se ve el texto tal cual, sin negritas.
- [ ] Con María en un video de Luis: no ve **Editar** ni **Eliminar** del video, ni en los comentarios de otros.
- [ ] Con el autor del video: **Editar** abre el formulario con los datos actuales y guardar recarga la página con los cambios. **Eliminar** pide confirmación y regresa al listado.
- [ ] Con el admin en un video ajeno: puede editar y eliminar el video y eliminar cualquier comentario, pero no editar comentarios ajenos.

## 5. Mi perfil (`/profile`)

- [ ] Con `sin_verificar@videohub.com`: aviso amarillo; **Reenviar correo** muestra el aviso y llega el correo. Abrir el enlace del correo en ese mismo navegador lleva a `/profile` con "Correo verificado" y el aviso amarillo desaparece.
- [ ] **Editar perfil** con un usuario ya ocupado (`luis_hernandez`): el error aparece en el campo.
- [ ] Cambiar la descripción y la URL de la foto: la página se recarga con los datos nuevos (también en el navbar).
- [ ] Cambiar el correo: avisa que se envió el enlace al correo nuevo y, al recargar, vuelve a aparecer el aviso de verificación.
- [ ] **Cambiar contraseña** con la actual incorrecta: error en ese campo. Con confirmación distinta: error sin enviar nada. Correcta: aviso; cerrar sesión y entrar con la nueva.
- [ ] Con una cuenta creada con Google: el botón dice **Crear contraseña** y no pide la actual.
- [ ] **Mis videos → Eliminar**: confirmación con el título; la tarjeta desaparece y los contadores bajan. **Editar** abre el formulario del video en su página.
- [ ] **Subir** sin elegir el archivo del video: aviso y no se crea nada.
- [ ] **Subir** con `docs/archivos-prueba/video.mp4` y `miniatura.png`: lleva al detalle, el video se reproduce y la tarjeta muestra la miniatura. En el bucket de R2 aparecen `videos/<uuid>.mp4` y `thumbnails/<uuid>.png`.
- [ ] **Subir** con `ejecutable-renombrado.png` como video: muestra "Tipo de archivo no permitido" y el video no queda creado (no aparece en Mis videos).
- [ ] **Subir** con visibilidad **Privado**: la tarjeta dice "Privado". Sin sesión o con otro usuario no aparece en el listado; abrir su URL sin sesión lleva al login y con otro usuario da 404.
- [ ] Pestaña **Notificaciones**: marcar una con el punto azul y marcar todas; la insignia del navbar y el contador de la pestaña bajan.
- [ ] **Eliminar cuenta** (usa una cuenta creada para la prueba): pide confirmación, cierra la sesión y vuelve al inicio.
- [ ] Con el admin del seed, **Eliminar cuenta**: muestra que creó categorías (409) y no la elimina.

- [ ] En el detalle de un video propio **Editar**: reemplazar la miniatura y cambiar a público; al guardar se ve la miniatura nueva y desaparece la etiqueta "Privado".

## 6. Perfil público (`/users/:id`)

- [ ] Desde una tarjeta o un comentario, abrir el perfil de otro usuario: nombre, descripción, totales y sus videos; **no** aparece su correo.
- [ ] Abrir tu propio perfil público: redirige a `/profile`.
- [ ] Un id inexistente (`/users/000000000000000000000000`): página 404.

## 7. Panel de administración (`/admin`)

- [ ] Con María, `/admin` responde 403; sin sesión, lleva al login y regresa al panel.
- [ ] Filtrar por **Solo administradores**; con más de 10 usuarios, la paginación conserva el filtro.
- [ ] Tu fila no tiene acciones. **Hacer admin** a un usuario: la fila cambia sin recargar. Ese usuario, al recargar, ve el panel en su menú.
- [ ] **Eliminar** a un usuario con videos: pide confirmación y, al recargar, las métricas bajan.
- [ ] Crear una categoría con un nombre repetido: error en el campo. Crear una nueva, editarla (el nombre cambia también en sus videos) y eliminarla.
- [ ] Eliminar una categoría con videos: el aviso muestra el 409 del API y la categoría se queda.

## 8. Accesibilidad básica (en cualquier pantalla)

- [ ] Los formularios se pueden llenar y enviar solo con teclado (`Tab` y `Enter`).
- [ ] Con zoom al 200% o en un celular, nada se encima ni se sale de la pantalla.
