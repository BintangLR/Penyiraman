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
app.use(express.json({ limit: '64kb' }));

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

async function addColumnIfMissing(sql) {
  try {
    await pool.query(sql);
  } catch (error) {
    if (error.code !== 'ER_DUP_FIELDNAME') throw error;
  }
}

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

  await pool.query(`
    CREATE TABLE IF NOT EXISTS soil_readings (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      device_id VARCHAR(64) NOT NULL,
      lahan_id TINYINT UNSIGNED NOT NULL,
      sensor_no TINYINT UNSIGNED NOT NULL,
      soil_moisture_raw SMALLINT UNSIGNED NULL,
      soil_moisture_percent DECIMAL(5,2) NULL,
      soil_moisture DECIMAL(5,2) NULL,
      recorded_at DATETIME NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_soil_reading (device_id, lahan_id, sensor_no, recorded_at),
      INDEX idx_lahan_time (lahan_id, recorded_at),
      INDEX idx_device_time (device_id, recorded_at)
    )
  `);

  // Migrate an existing soil_readings table without deleting its data.
  await addColumnIfMissing(
    'ALTER TABLE soil_readings ADD COLUMN soil_moisture_raw SMALLINT UNSIGNED NULL AFTER sensor_no'
  );
  await addColumnIfMissing(
    'ALTER TABLE soil_readings ADD COLUMN soil_moisture_percent DECIMAL(5,2) NULL AFTER soil_moisture_raw'
  );
}

function validNumber(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

function parseTimestamp(value) {
  const timestamp = value ? new Date(value) : new Date();
  return Number.isNaN(timestamp.getTime()) ? null : timestamp;
}

function checkApiKey(req, res) {
  const configuredKey = process.env.IOT_API_KEY;
  if (!configuredKey) {
    res.status(503).json({ ok: false, error: 'IOT_API_KEY is not configured' });
    return false;
  }
  if (req.get('X-API-Key') !== configuredKey) {
    res.status(401).json({ ok: false, error: 'Invalid API key' });
    return false;
  }
  return true;
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database: 'connected' });
  } catch {
    res.status(503).json({ ok: false, database: 'unavailable' });
  }
});

// One request can contain up to 9 readings from one ESP32.
// The complete system supports 27 sensors: 9 fields x 3 sensors.
app.post('/api/soil-readings', async (req, res) => {
  if (!checkApiKey(req, res)) return;

  const { device_id, readings, recorded_at } = req.body || {};
  if (typeof device_id !== 'string' || device_id.length < 1 || device_id.length > 64) {
    return res.status(400).json({ ok: false, error: 'device_id is required' });
  }
  if (!Array.isArray(readings) || readings.length < 1 || readings.length > 9) {
    return res.status(400).json({ ok: false, error: 'readings must contain 1 to 9 items' });
  }

  const batchTimestamp = parseTimestamp(recorded_at);
  if (!batchTimestamp) {
    return res.status(400).json({ ok: false, error: 'recorded_at is invalid' });
  }

  const keys = new Set();
  const rows = [];
  for (const reading of readings) {
    const lahanId = Number(reading?.lahan_id);
    const sensorNo = Number(reading?.sensor_no);
    const raw = validNumber(reading?.soil_moisture_raw, 0, 4095);
    const percent = validNumber(reading?.soil_moisture_percent, 0, 100);
    const timestamp = parseTimestamp(reading?.recorded_at || batchTimestamp);
    const key = `${lahanId}:${sensorNo}`;

    if (!Number.isInteger(lahanId) || lahanId < 1 || lahanId > 9 ||
        !Number.isInteger(sensorNo) || sensorNo < 1 || sensorNo > 3 ||
        raw === null || !Number.isInteger(raw) || percent === null ||
        !timestamp || keys.has(key)) {
      return res.status(400).json({
        ok: false,
        error: 'Each reading needs unique lahan_id 1-9, sensor_no 1-3, soil_moisture_raw 0-4095, soil_moisture_percent 0-100, and a valid time'
      });
    }

    keys.add(key);
    rows.push([device_id, lahanId, sensorNo, raw, percent, percent, timestamp]);
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query(
      `INSERT INTO soil_readings
       (device_id, lahan_id, sensor_no, soil_moisture_raw, soil_moisture_percent, soil_moisture, recorded_at)
       VALUES ?`,
      [rows]
    );
    await connection.commit();
    return res.status(201).json({ ok: true, stored: rows.length, message: 'Soil readings stored' });
  } catch (error) {
    await connection.rollback();
    console.error('Soil readings insert failed:', error.message);
    return res.status(500).json({ ok: false, error: 'Could not store soil readings' });
  } finally {
    connection.release();
  }
});

// Backward-compatible endpoint for the separate water-flow ESP32.
app.post('/api/sensor-data', async (req, res) => {
  if (!checkApiKey(req, res)) return;

  const { device_id, soil_moisture, water_flow, flow_unit = 'liter_per_minute', recorded_at } = req.body || {};
  if (typeof device_id !== 'string' || device_id.length < 1 || device_id.length > 64) {
    return res.status(400).json({ ok: false, error: 'device_id is required' });
  }
  const moisture = soil_moisture == null ? null : validNumber(soil_moisture, 0, 100);
  const flow = water_flow == null ? null : validNumber(water_flow, 0, Number.MAX_SAFE_INTEGER);
  if (moisture === null && flow === null) {
    return res.status(400).json({ ok: false, error: 'Provide soil_moisture or water_flow' });
  }
  const timestamp = parseTimestamp(recorded_at);
  if (!timestamp) return res.status(400).json({ ok: false, error: 'recorded_at is invalid' });

  try {
    await pool.execute(
      `INSERT INTO sensor_readings
       (device_id, soil_moisture, water_flow, flow_unit, recorded_at)
       VALUES (?, ?, ?, ?, ?)`,
      [device_id, moisture, flow, String(flow_unit).slice(0, 32), timestamp]
    );
    return res.status(201).json({ ok: true, message: 'Sensor data stored' });
  } catch (error) {
    console.error('Sensor data insert failed:', error.message);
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
