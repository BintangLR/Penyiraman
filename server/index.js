import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const app = express();
const port = Number(process.env.PORT || 3000);
const distDir = path.join(rootDir, 'dist');
const appKey = () => process.env.IOT_API_KEY;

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

const defaultSolenoids = () => JSON.stringify(Array(9).fill(false));

async function ensureSchema() {
  await pool.query(`CREATE TABLE IF NOT EXISTS sensor_readings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    device_id VARCHAR(64) NOT NULL,
    soil_moisture DECIMAL(5,2) NULL,
    water_flow DECIMAL(10,3) NULL,
    flow_unit VARCHAR(32) NOT NULL DEFAULT 'liter_per_minute',
    recorded_at DATETIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_device_time (device_id, recorded_at)
  )`);

  await pool.query(`CREATE TABLE IF NOT EXISTS soil_readings (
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
  )`);

  await pool.query(`CREATE TABLE IF NOT EXISTS control_settings (
    device_id VARCHAR(64) PRIMARY KEY,
    manual_mode BOOLEAN NOT NULL DEFAULT FALSE,
    solenoid_before_pump_seconds INT UNSIGNED NOT NULL DEFAULT 8,
    pump_runtime_seconds INT UNSIGNED NOT NULL DEFAULT 300,
    watering_command VARCHAR(16) NOT NULL DEFAULT 'idle',
    manual_pump BOOLEAN NOT NULL DEFAULT FALSE,
    manual_solenoids JSON NOT NULL,
    automatic_solenoids JSON NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`);

  await pool.query(
    `INSERT IGNORE INTO control_settings
     (device_id, manual_solenoids, automatic_solenoids)
     VALUES ('esp32-flow-001', ?, ?)`,
    [defaultSolenoids(), defaultSolenoids()]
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
  if (!appKey()) {
    res.status(503).json({ ok: false, error: 'IOT_API_KEY is not configured' });
    return false;
  }
  if (req.get('X-API-Key') !== appKey()) {
    res.status(401).json({ ok: false, error: 'Invalid API key' });
    return false;
  }
  return true;
}

function boolArray(value) {
  return Array.isArray(value) && value.length === 9 && value.every(item => typeof item === 'boolean');
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database: 'connected' });
  } catch {
    res.status(503).json({ ok: false, database: 'unavailable' });
  }
});

// ESP32 membaca konfigurasi yang terakhir disimpan website.
app.get('/api/control-state', async (req, res) => {
  if (!checkApiKey(req, res)) return;
  const deviceId = String(req.query.device_id || '');
  if (!deviceId || deviceId.length > 64) return res.status(400).json({ ok: false, error: 'device_id is required' });

  try {
    await pool.execute(
      `INSERT IGNORE INTO control_settings (device_id, manual_solenoids, automatic_solenoids) VALUES (?, ?, ?)`,
      [deviceId, defaultSolenoids(), defaultSolenoids()]
    );
    const [rows] = await pool.execute('SELECT * FROM control_settings WHERE device_id = ?', [deviceId]);
    const row = rows[0];
    res.json({
      ok: true,
      device_id: row.device_id,
      manual_mode: Boolean(row.manual_mode),
      solenoid_before_pump_seconds: row.solenoid_before_pump_seconds,
      pump_runtime_seconds: row.pump_runtime_seconds,
      watering_command: row.watering_command,
      manual_pump: Boolean(row.manual_pump),
      manual_solenoids: JSON.parse(row.manual_solenoids),
      automatic_solenoids: JSON.parse(row.automatic_solenoids)
    });
  } catch (error) {
    console.error('Control read failed:', error.message);
    res.status(500).json({ ok: false, error: 'Could not read control state' });
  }
});

// Website menyimpan konfigurasi dan perintah kontrol di database.
app.post('/api/control-state', async (req, res) => {
  if (!checkApiKey(req, res)) return;
  const body = req.body || {};
  const deviceId = String(body.device_id || '');
  const beforePump = validNumber(body.solenoid_before_pump_seconds, 0, 86400);
  const pumpRuntime = validNumber(body.pump_runtime_seconds, 1, 86400);
  const command = ['idle', 'start', 'stop'].includes(body.watering_command) ? body.watering_command : null;

  if (!deviceId || deviceId.length > 64 || beforePump === null || pumpRuntime === null || command === null ||
      typeof body.manual_mode !== 'boolean' || typeof body.manual_pump !== 'boolean' ||
      !boolArray(body.manual_solenoids) || !boolArray(body.automatic_solenoids)) {
    return res.status(400).json({ ok: false, error: 'Invalid control configuration' });
  }

  try {
    await pool.execute(
      `INSERT INTO control_settings
       (device_id, manual_mode, solenoid_before_pump_seconds, pump_runtime_seconds, watering_command, manual_pump, manual_solenoids, automatic_solenoids)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
       manual_mode=VALUES(manual_mode), solenoid_before_pump_seconds=VALUES(solenoid_before_pump_seconds),
       pump_runtime_seconds=VALUES(pump_runtime_seconds), watering_command=VALUES(watering_command),
       manual_pump=VALUES(manual_pump), manual_solenoids=VALUES(manual_solenoids), automatic_solenoids=VALUES(automatic_solenoids)`,
      [deviceId, body.manual_mode, beforePump, pumpRuntime, command, body.manual_pump,
       JSON.stringify(body.manual_solenoids), JSON.stringify(body.automatic_solenoids)]
    );
    res.status(201).json({ ok: true, message: 'Control configuration saved' });
  } catch (error) {
    console.error('Control write failed:', error.message);
    res.status(500).json({ ok: false, error: 'Could not save control state' });
  }
});

// ESP32 memanggil ini setelah menjalankan start/stop agar perintah sekali jalan tidak diulang.
app.post('/api/control-ack', async (req, res) => {
  if (!checkApiKey(req, res)) return;
  const deviceId = String(req.body?.device_id || '');
  if (!deviceId) return res.status(400).json({ ok: false, error: 'device_id is required' });
  try {
    await pool.execute(`UPDATE control_settings SET watering_command='idle' WHERE device_id=?`, [deviceId]);
    res.json({ ok: true });
  } catch (error) {
    console.error('Control acknowledgement failed:', error.message);
    res.status(500).json({ ok: false, error: 'Could not acknowledge command' });
  }
});

app.post('/api/soil-readings', async (req, res) => {
  if (!checkApiKey(req, res)) return;
  const { device_id, readings, recorded_at } = req.body || {};
  if (typeof device_id !== 'string' || device_id.length < 1 || device_id.length > 64 || !Array.isArray(readings) || readings.length < 1 || readings.length > 9) {
    return res.status(400).json({ ok: false, error: 'Invalid soil readings request' });
  }
  const batchTime = parseTimestamp(recorded_at);
  if (!batchTime) return res.status(400).json({ ok: false, error: 'recorded_at is invalid' });
  const keys = new Set();
  const rows = [];
  for (const item of readings) {
    const lahan = Number(item?.lahan_id);
    const sensor = Number(item?.sensor_no);
    const raw = validNumber(item?.soil_moisture_raw, 0, 4095);
    const percent = validNumber(item?.soil_moisture_percent, 0, 100);
    const time = parseTimestamp(item?.recorded_at || batchTime);
    const key = `${lahan}:${sensor}`;
    if (!Number.isInteger(lahan) || lahan < 1 || lahan > 9 || !Number.isInteger(sensor) || sensor < 1 || sensor > 3 || raw === null || !Number.isInteger(raw) || percent === null || !time || keys.has(key)) {
      return res.status(400).json({ ok: false, error: 'Invalid soil reading' });
    }
    keys.add(key);
    rows.push([device_id, lahan, sensor, raw, percent, percent, time]);
  }
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query(`INSERT INTO soil_readings (device_id,lahan_id,sensor_no,soil_moisture_raw,soil_moisture_percent,soil_moisture,recorded_at) VALUES ?`, [rows]);
    await connection.commit();
    res.status(201).json({ ok: true, stored: rows.length, message: 'Soil readings stored' });
  } catch (error) {
    await connection.rollback();
    console.error('Soil insert failed:', error.message);
    res.status(500).json({ ok: false, error: 'Could not store soil readings' });
  } finally {
    connection.release();
  }
});

app.post('/api/sensor-data', async (req, res) => {
  if (!checkApiKey(req, res)) return;
  const { device_id, soil_moisture, water_flow, flow_unit = 'liter_per_minute', recorded_at } = req.body || {};
  const moisture = soil_moisture == null ? null : validNumber(soil_moisture, 0, 100);
  const flow = water_flow == null ? null : validNumber(water_flow, 0, Number.MAX_SAFE_INTEGER);
  const time = parseTimestamp(recorded_at);
  if (typeof device_id !== 'string' || !device_id || moisture === null && flow === null || !time) {
    return res.status(400).json({ ok: false, error: 'Invalid sensor data' });
  }
  try {
    await pool.execute(`INSERT INTO sensor_readings (device_id,soil_moisture,water_flow,flow_unit,recorded_at) VALUES (?,?,?,?,?)`, [device_id, moisture, flow, String(flow_unit).slice(0, 32), time]);
    res.status(201).json({ ok: true, message: 'Sensor data stored' });
  } catch (error) {
    console.error('Sensor insert failed:', error.message);
    res.status(500).json({ ok: false, error: 'Could not store sensor data' });
  }
});

app.use(express.static(distDir));
app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));

ensureSchema()
  .then(() => app.listen(port, () => console.log(`Server listening on ${port}`)))
  .catch(error => { console.error('Database initialization failed:', error.message); process.exit(1); });
