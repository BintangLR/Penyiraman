import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const app = express();
const port = Number(process.env.PORT || 3000);

app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 5,
  enableKeepAlive: true
});

async function ensureSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sensor_readings (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      device_id VARCHAR(64) NOT NULL,
      soil_moisture DECIMAL(5,2) NULL,
      water_flow DECIMAL(10,3) NULL,
      flow_unit VARCHAR(32) NOT NULL DEFAULT 'liter_per_minute',
      recorded_at DATETIME NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_device_time (device_id, recorded_at)
    )
  `);
}

function validNumber(value, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database: 'connected' });
  } catch {
    res.status(503).json({ ok: false, database: 'unavailable' });
  }
});

app.post('/api/sensor-data', async (req, res) => {
  const configuredKey = process.env.IOT_API_KEY;
  if (!configuredKey) {
    return res.status(503).json({ ok: false, error: 'IOT_API_KEY is not configured' });
  }
  if (req.get('X-API-Key') !== configuredKey) {
    return res.status(401).json({ ok: false, error: 'Invalid API key' });
  }

  const { device_id, soil_moisture, water_flow, flow_unit = 'liter_per_minute', recorded_at } = req.body || {};
  if (!device_id || typeof device_id !== 'string' || device_id.length > 64) {
    return res.status(400).json({ ok: false, error: 'device_id is required' });
  }
  const moisture = validNumber(soil_moisture, 0, 100);
  const flow = validNumber(water_flow, 0);
  if (moisture === null || flow === null) {
    return res.status(400).json({ ok: false, error: 'soil_moisture must be 0-100 and water_flow must be non-negative' });
  }

  const timestamp = recorded_at ? new Date(recorded_at) : new Date();
  if (Number.isNaN(timestamp.getTime())) {
    return res.status(400).json({ ok: false, error: 'recorded_at is invalid' });
  }

  try {
    await pool.execute(
      `INSERT INTO sensor_readings (device_id, soil_moisture, water_flow, flow_unit, recorded_at)
       VALUES (?, ?, ?, ?, ?)`,
      [device_id, moisture, flow, String(flow_unit).slice(0, 32), timestamp]
    );
    return res.status(201).json({ ok: true, message: 'Sensor data stored' });
  } catch {
    return res.status(500).json({ ok: false, error: 'Could not store sensor data' });
  }
});

app.use(express.static(distDir));
app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));

ensureSchema()
  .then(() => app.listen(port, () => console.log(`Server listening on ${port}`)))
  .catch((error) => {
    console.error('Database initialization failed:', error.message);
    process.exit(1);
  });
