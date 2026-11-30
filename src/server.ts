import "dotenv/config";
import http from "node:http";
import mongoose from "mongoose";
import { logger } from "./config/logger.js";
import { initSocketServer } from "./config/socket.js";
import app from "./app.js";

const port = process.env.PORT || 3000;
const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/videohub";

// Errores que escaparon a todos los manejadores, estos se registran como fatal y el proceso termina
process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "Promesa rechazada sin manejar");
  process.exit(1);
});
process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Excepción no controlada");
  process.exit(1);
});

// Validación de variables críticas: Si falta JWT_SECRET el servidor no arranca
if (!process.env.JWT_SECRET) {
  logger.fatal(
    "La variable de entorno JWT_SECRET no está definida. Copia .env.example a .env y define un secreto seguro para JWT."
  );
  process.exit(1);
}

async function start() {
  try {
    if (!mongoUri) {
      throw new Error("La variable de entorno MONGODB_URI no está definida (copia .env.example a .env)");
    }
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });

    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  
    logger.info({ db: mongoose.connection.name }, "Conexión a MongoDB establecida");
  } catch (error) {
    logger.fatal(
      { err: error },
      "No fue posible conectar con MongoDB. Verifica MONGODB_URI en tu .env y que la base de datos esté levantada (ver README)."
    );
    process.exit(1);
  }

  // Servidor HTTP explícito compartido entre Express y Socket.IO en el mismo puerto
  const server = http.createServer(app);
  initSocketServer(server);
  server.listen(port, () => {
    logger.info(
      { port: Number(port), env: process.env.NODE_ENV || "development", logLevel: logger.level },
      `VideoHub disponible en http://localhost:${port} (API en /api, Socket.IO activo)`
    );
  });
}

start();
