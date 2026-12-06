import { puedeVerVideo } from "../src/middleware/ownership.middleware";
import { filtroVisibles } from "../src/services/video.service";

const AUTOR = "665f1b2c9d3e4a5b6c7d8e90";
const OTRO = "665f1b2c9d3e4a5b6c7d8e91";
const privado = { visibility: "private", author: { userId: AUTOR } };
const publico = { visibility: "public", author: { userId: AUTOR } };

describe("Quien puede ver un video", () => {
  test("un video publico lo ve cualquiera, incluso sin sesion", () => {
    expect(puedeVerVideo(publico, null)).toBe(true);
    expect(puedeVerVideo(publico, { _id: OTRO, role: "user" })).toBe(true);
  });

  test("un video privado no lo ve nadie sin sesion", () => {
    expect(puedeVerVideo(privado, null)).toBe(false);
  });

  test("un video privado no lo ve otro usuario", () => {
    expect(puedeVerVideo(privado, { _id: OTRO, role: "user" })).toBe(false);
  });

  test("un video privado lo ven su autor y un admin", () => {
    expect(puedeVerVideo(privado, { _id: AUTOR, role: "user" })).toBe(true);
    expect(puedeVerVideo(privado, { _id: OTRO, role: "admin" })).toBe(true);
  });
});

describe("Filtro de videos en los listados", () => {
  test("sin sesion solo trae los publicos", () => {
    expect(filtroVisibles(undefined)).toEqual({ visibility: { $ne: "private" } });
  });

  test("un usuario ve los publicos y los suyos", () => {
    expect(filtroVisibles({ _id: AUTOR, role: "user" })).toEqual({
      $or: [{ visibility: { $ne: "private" } }, { "author.userId": AUTOR }],
    });
  });

  test("un admin ve todos", () => {
    expect(filtroVisibles({ _id: OTRO, role: "admin" })).toEqual({});
  });
});
