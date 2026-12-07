import fs from "node:fs";
import path from "node:path";
import { detectarTipo } from "../src/utils/file-type";

// Archivos de prueba que también usa la colección de Postman
const archivo = (nombre: string) => fs.readFileSync(path.join(__dirname, "..", "docs", "archivos-prueba", nombre));

describe("detectarTipo (validacion por magic bytes)", () => {
  test("reconoce un PNG real", () => {
    expect(detectarTipo(archivo("miniatura.png"))).toEqual({ mime: "image/png", ext: "png" });
  });

  test("reconoce un MP4 real", () => {
    expect(detectarTipo(archivo("video.mp4"))).toEqual({ mime: "video/mp4", ext: "mp4" });
  });

  test("reconoce un JPEG por su firma FF D8 FF", () => {
    expect(detectarTipo(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]))?.mime).toBe("image/jpeg");
  });

  test("reconoce un WEBP (RIFF....WEBP)", () => {
    const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")]);
    expect(detectarTipo(webp)?.mime).toBe("image/webp");
  });

  test("rechaza un .exe renombrado a .png", () => {
    expect(detectarTipo(archivo("ejecutable-renombrado.png"))).toBeNull();
  });

  test("rechaza un archivo de texto", () => {
    expect(detectarTipo(archivo("documento.txt"))).toBeNull();
  });

  test("no truena con un archivo vacio", () => {
    expect(detectarTipo(Buffer.alloc(0))).toBeNull();
  });
});
