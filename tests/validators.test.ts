import { createVideoBody, videoFileParams } from "../src/validators/video.validators";
import { registerBody } from "../src/validators/user.validators";
import { REGLAS_ARCHIVO } from "../src/config/files";

const ID = "665f1b2c9d3e4a5b6c7d8e9f";

describe("Validacion de videos", () => {
  test("acepta un video sin URL externa (el archivo se sube despues)", () => {
    const resultado = createVideoBody.safeParse({ title: "Mi video", categoryId: ID });
    expect(resultado.success).toBe(true);
  });

  test("rechaza un video sin titulo", () => {
    expect(createVideoBody.safeParse({ categoryId: ID }).success).toBe(false);
  });

  test("rechaza una visibilidad que no existe", () => {
    expect(createVideoBody.safeParse({ title: "t", categoryId: ID, visibility: "oculto" }).success).toBe(false);
  });

  test("rechaza campos que no estan en el modelo", () => {
    expect(createVideoBody.safeParse({ title: "t", categoryId: ID, views: 1000 }).success).toBe(false);
  });

  test("el tipo de archivo solo puede ser video o thumbnail", () => {
    expect(videoFileParams.safeParse({ id: ID, tipo: "thumbnail" }).success).toBe(true);
    expect(videoFileParams.safeParse({ id: ID, tipo: "audio" }).success).toBe(false);
    expect(videoFileParams.safeParse({ id: "123", tipo: "video" }).success).toBe(false);
  });
});

describe("Validacion del registro", () => {
  test("acepta datos validos y normaliza el correo", () => {
    const resultado = registerBody.safeParse({ username: "maria", email: "  MARIA@VideoHub.com ", password: "Usuario123!" });
    expect(resultado.success).toBe(true);
    if (resultado.success) expect(resultado.data.email).toBe("maria@videohub.com");
  });

  test("rechaza una contraseña de menos de 8 caracteres", () => {
    expect(registerBody.safeParse({ username: "maria", email: "maria@videohub.com", password: "123" }).success).toBe(false);
  });

  test("no deja que el usuario elija su rol al registrarse", () => {
    const resultado = registerBody.safeParse({ username: "maria", email: "maria@videohub.com", password: "Usuario123!", role: "admin" });
    expect(resultado.success).toBe(false);
  });
});

describe("Limites de archivos", () => {
  test("la miniatura acepta solo imagenes y el video solo mp4/webm", () => {
    expect(REGLAS_ARCHIVO.thumbnail.tipos).toEqual(["image/jpeg", "image/png", "image/webp"]);
    expect(REGLAS_ARCHIVO.video.tipos).toEqual(["video/mp4", "video/webm"]);
  });
});
