import dotenv from "dotenv";
import mongoose from 'mongoose';
import app from './app.js';

dotenv.config({ quiet: true});

const port = process.env.PORT || 3000;
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/videohub';

async function start() {
  // Si no hay conexión a la base de datos se muestra un mensaje claro y se termina el proceso
  try {
    if (!mongoUri) {
      throw new Error("La variable de entorno MONGODB_URI no está definida (copia .env.example a .env)");
    }
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });

    // Espera a que existan los índices únicos: de ellos depende que los duplicados respondan 409
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    console.log("Conexión a MongoDB establecida");
  } catch (error) {
    console.error("\nNo fue posible conectar con MongoDB.");
    console.error(`  Motivo: ${error instanceof Error ? error.message : error}`);
    console.error("  Verifica MONGODB_URI en tu .env y que la base de datos esté levantada (ver README).\n");
    process.exit(1);
  }

  app.listen(port, () => {
    console.log(`VideoHub disponible en http://localhost:${port}`);
    console.log(`API REST en http://localhost:${port}/api`);
  });
}

start();