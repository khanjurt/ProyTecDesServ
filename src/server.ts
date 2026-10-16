import mongoose from 'mongoose';
import app from './app.js';

const port = process.env.PORT || 3000;
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/torneo';

mongoose
    .connect(mongoUri)
    .then(() => {
        app.listen(port, () => {
            console.log(`API disponible en http://localhost:${port}`);
        });
    })
    .catch((error: unknown) => {
        console.error('No fue posible conectar con MongoDB:', error);
        process.exit(1);
    });
