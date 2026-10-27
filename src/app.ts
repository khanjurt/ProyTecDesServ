import path from "path";
import express from 'express';
import routes from './routes/index.js';
import { errorHandler } from './middleware/error.middleware.js';

const app = express();

app.use(express.json());
app.use(routes);
app.use((_req, res) => {
    res.status(404).json({ error: 'La ruta solicitada no existe.' });
});
app.use(errorHandler);

export default app;
