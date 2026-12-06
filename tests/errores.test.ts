import multer from "multer";
import { AppError, errorHandler } from "../src/middleware/error.middleware";

// Reespuesta falsa de Express guarda el status y el JSON que se envia
function respuesta() {
  const res: any = {};
  res.status = (codigo: number) => {
    res.statusCode = codigo;
    return res;
  };
  res.json = (cuerpo: unknown) => {
    res.body = cuerpo;
    return res;
  };
  return res;
}
const peticion: any = { method: "POST", originalUrl: "/api/videos/1/files/thumbnail", accepts: () => "json" };

describe("Middleware de errores", () => {
  test("un archivo demasiado grande (multer) responde 413 FILE_TOO_LARGE", () => {
    const res = respuesta();
    errorHandler(new multer.MulterError("LIMIT_FILE_SIZE", "file"), peticion, res, () => {});
    expect(res.statusCode).toBe(413);
    expect(res.body.error.code).toBe("FILE_TOO_LARGE");
  });

  test("un campo con otro nombre (multer) responde 400 FILE_REQUIRED", () => {
    const res = respuesta();
    errorHandler(new multer.MulterError("LIMIT_UNEXPECTED_FILE", "foto"), peticion, res, () => {});
    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("FILE_REQUIRED");
  });

  test("un AppError conserva su status, mensaje y code", () => {
    const res = respuesta();
    errorHandler(new AppError(422, "Tipo no permitido", undefined, "INVALID_FILE_TYPE"), peticion, res, () => {});
    expect(res.statusCode).toBe(422);
    expect(res.body.error).toMatchObject({ message: "Tipo no permitido", code: "INVALID_FILE_TYPE" });
  });

  test("un error inesperado responde 500 sin el stack ni el mensaje interno", () => {
    const res = respuesta();
    errorHandler(new Error("detalle interno de la base de datos"), peticion, res, () => {});
    expect(res.statusCode).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain("detalle interno");
    expect(JSON.stringify(res.body)).not.toContain("stack");
  });
});
