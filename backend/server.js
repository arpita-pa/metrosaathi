import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import missedStopRoutes from './routes/missedStopRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const HOST = '0.0.0.0';
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';

// Preserve local Vite dev CORS while allowing same-origin requests in Cloud Run
const allowedOrigins = [FRONTEND_ORIGIN, 'http://localhost:5173', 'http://127.0.0.1:5173'];
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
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

// Return JSON 404 for unknown API paths before SPA fallback
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Serve built React frontend in production (Docker ./public or local ../frontend/dist)
const dockerDistDir = path.join(__dirname, 'public');
const localDistDir = path.resolve(__dirname, '../frontend/dist');
const frontendDistDir = fs.existsSync(dockerDistDir)
  ? dockerDistDir
  : fs.existsSync(localDistDir)
  ? localDistDir
  : null;

if (frontendDistDir) {
  app.use(express.static(frontendDistDir));

  // React SPA routing fallback
  app.get('*', (_req, res) => {
    res.sendFile(path.join(frontendDistDir, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    error: err.message || 'Internal server error',
  });
});

app.listen(PORT, HOST, () => {
  console.log(`MetroSaathi server listening on http://${HOST}:${PORT}`);
});
