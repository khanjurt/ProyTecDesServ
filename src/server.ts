import "dotenv/config";
import http from "node:http";
import mongoose from "mongoose";
import { logger } from "./config/logger.js";
import { initSocketServer } from "./config/socket.js";
import app from "./app.js";
import { erroresDeConfiguracion } from "./config/env.js";

const port = process.env.PORT || 3000;
const mongoUri = process.env.MONGODB_URI as string; // validada abajo con erroresDeConfiguracion()

// Errores que escaparon a todos los manejadores, estos se registran como fatal y el proceso termina
process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "Promesa rechazada sin manejar");
  process.exit(1);
});
process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Excepción no controlada");
  process.exit(1);
});

// Configuracion validada al iniciar: si falta una variable obligatoria el servidor no arranca
// El log dice cual falta, pero nunca da su valor
const errores = erroresDeConfiguracion();
if (errores.length > 0) {
  logger.fatal({ errores }, "Configuracion incompleta: revisa las variables de entorno (ver .env.example y README)");
  process.exit(1);
}

async function start() {
  try {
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
      `VideoHub escuchando en el puerto ${port} (API en /api, Socket.IO activo)`
    );
  });
}

start();
