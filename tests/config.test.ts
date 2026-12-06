import { erroresDeConfiguracion } from "../src/config/env";

const BASE = { MONGODB_URI: "mongodb://127.0.0.1:27017/videohub", JWT_SECRET: "secreto-de-desarrollo" };

describe("Validacion de la configuracion al iniciar", () => {
  test("en desarrollo basta con MONGODB_URI y JWT_SECRET", () => {
    expect(erroresDeConfiguracion({ ...BASE })).toEqual([]);
  });

  test("dice que variable falta, sin mostrar valores", () => {
    expect(erroresDeConfiguracion({ MONGODB_URI: BASE.MONGODB_URI })).toEqual(["Falta la variable JWT_SECRET"]);
  });

  test("una variable vacia cuenta como faltante", () => {
    expect(erroresDeConfiguracion({ ...BASE, JWT_SECRET: "  " })).toContain("Falta la variable JWT_SECRET");
  });

  test("en produccion exige los servicios externos", () => {
    const errores = erroresDeConfiguracion({ ...BASE, NODE_ENV: "production" });
    expect(errores).toContain("Falta la variable S3_BUCKET");
    expect(errores).toContain("Falta la variable SMTP_PASS");
    expect(errores).toContain("Falta la variable GROQ_API_KEY");
    expect(errores).toContain("Falta la variable GOOGLE_CALLBACK_URL");
  });

  test("en produccion el secreto del JWT debe ser largo", () => {
    expect(erroresDeConfiguracion({ ...BASE, NODE_ENV: "production" })).toContain(
      "JWT_SECRET debe tener al menos 32 caracteres en producción"
    );
  });
});
