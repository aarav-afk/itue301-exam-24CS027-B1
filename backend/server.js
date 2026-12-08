import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { connectToDatabase } from './config/database.js';
import authRoutes from './routes/authRoutes.js';
import hubRoutes from './routes/hubRoutes.js';
import parcelRoutes from './routes/parcelRoutes.js';
import requestLogger from './middleware/requestLogger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { registerNotificationListener } from './listeners/notificationListener.js';

const app = express();
const port = Number(process.env.PORT) || 5000;
const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(requestLogger);
app.use(cors({ origin: allowedOrigin }));
app.use(express.json());

app.get('/api/v1/health', (_request, response) => {
  response.json({ success: true, message: 'SwiftParcel API is running.' });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/hubs', hubRoutes);
app.use('/api/v1/parcels', parcelRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  try {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required to start the API.');
    await connectToDatabase();
    registerNotificationListener();
    app.listen(port, () => {
      console.log(`[SERVER] Listening on port ${port}`);
    });
  } catch (error) {
    console.error(`[SERVER] ${error.message}`);
    process.exitCode = 1;
  }
}

startServer();
