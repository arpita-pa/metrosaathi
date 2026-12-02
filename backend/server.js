import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import missedStopRoutes from './routes/missedStopRoutes.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';

app.use(
  cors({
    origin: [FRONTEND_ORIGIN, 'http://127.0.0.1:5173'],
  })
);
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'MetroSaathi Missed Stop Recovery API',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

// Feature-scoped route mount so it can easily be imported into the main MetroSaathi repo
app.use('/api/missed-stop', missedStopRoutes);

app.use((err, _req, res, _next) => {
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    error: err.message || 'Internal server error',
  });
});

app.listen(PORT, () => {
  console.log(`MetroSaathi backend running on http://localhost:${PORT}`);
});
