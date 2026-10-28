import path from "path";
import express from 'express';
import cors from "cors";
import { engine } from "express-handlebars";
import apiRoutes from './routes/index.js';
import viewRoutes from './routes/views.routes';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';

const app = express();

const rootDir = path.resolve(__dirname, "..");

app.engine(
  "handlebars",
  engine({
    helpers: {
      fecha: (value: unknown) => {
        const date = value instanceof Date ? value : new Date(String(value));

        if (Number.isNaN(date.getTime())) {
          return "Fecha no disponible";
        }

        return new Intl.DateTimeFormat("es-MX", {
          dateStyle: "medium",
        }).format(date);
      },
      igual: (a: unknown, b: unknown) => String(a) === String(b),
    },
  }),
);
app.set("view engine", "handlebars");
app.set("views", path.join(rootDir, "views"));

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(rootDir, "public")));

app.use("/api", apiRoutes);
app.use("/", viewRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
