import { Router } from "express";
import mongoose from "mongoose";

// Health checks, estos los usa Render como Health Check Path
//  - GET /health/live:  200 si el proceso esta vivo.
// - GET /health/ready: 200 si ademas MongoDB responde, 503 si no lo hace.

const router = Router();

router.get("/live", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

router.get("/ready", async (_req, res) => {
  const db = mongoose.connection.db;
  if (mongoose.connection.readyState !== 1 || !db) {
    res.status(503).json({ status: "unavailable", database: "down" });
    return;
  }
  try {
    // El ping confirma que la base de datos responde de verdad, este no requiere permisos de administrador
    await db.command({ ping: 1 });
    res.status(200).json({ status: "ok", database: "up" });
  } catch {
    res.status(503).json({ status: "unavailable", database: "down" });
  }
});

export default router;
