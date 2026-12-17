import React from 'react';
import { AppInformation } from '../components/settings/AppInformation';
import { SystemSettings } from '../components/settings/SystemSettings';
import { WateringSettings } from '../components/settings/WateringSettings';
import { NotificationSettings } from '../components/settings/NotificationSettings';
import { DataSettings } from '../components/settings/DataSettings';
import { AccountSettings, ZoneSettings, SensorSettings, UserSettings } from '../components/settings/AccountSettings';
import { ConfirmDialog } from '../components/schedule/ConfirmDialog';

// Default state (strukturnya siap untuk Firebase)
const DEFAULT_ACCOUNT = {
  name: 'Michael Sonda', email: 'admin@irigasicerdas.id', password: '••••••••••••',
};
const DEFAULT_SYSTEM = {
  language: 'Bahasa Indonesia', timezone: 'WITA (UTC+8)', theme: 'Terang', autoRefresh: '5 menit',
};
const DEFAULT_WATERING = {
  defaultDuration: '10 menit', flowRate: '1.2 Liter/menit', moistureMin: 30, moistureOptimal: 70,
};
const DEFAULT_NOTIFS = {
  lowMoisture: true, wateringDone: true, deviceOffline: true, highWater: true, skipSched: true,
};

const TABS = [
  { key: 'umum',    label: 'Umum' },
  { key: 'zona',    label: 'Zona & Tanaman' },
  { key: 'sensor',  label: 'Sensor & Perangkat' },
  { key: 'notif',   label: 'Notifikasi' },
  { key: 'sistem',  label: 'Sistem' },
  { key: 'pengguna',label: 'Pengguna' },
];

/**
 * Halaman Pengaturan — layout 3-kolom seperti reference image dengan tab navigasi.
 */
export function SettingsPage() {
  const [activeTab, setActiveTab] = React.useState('umum');

  // State tiap section
  const [account,  setAccount]  = React.useState(DEFAULT_ACCOUNT);
  const [system,   setSystem]   = React.useState(DEFAULT_SYSTEM);
  const [watering, setWatering] = React.useState(DEFAULT_WATERING);
  const [notifs,   setNotifs]   = React.useState(DEFAULT_NOTIFS);

  // Saved feedback
  const [savedAcc,  setSavedAcc]  = React.useState(false);
  const [savedSys,  setSavedSys]  = React.useState(false);
  const [savedWat,  setSavedWat]  = React.useState(false);

  // Confirm reset dialog
  const [resetOpen, setResetOpen] = React.useState(false);
  const [exportDone, setExportDone] = React.useState(false);

  // ── Handlers ───────────────────────────────────────────────────────────────
  function handleAccountChange(key, val) { setAccount(a => ({ ...a, [key]: val })); }
  function handleSystemChange(key, val)  { setSystem(s => ({ ...s, [key]: val })); }
  function handleWateringChange(key, val){ setWatering(w => ({ ...w, [key]: val })); }
  function handleNotifChange(key, val)   { setNotifs(n => ({ ...n, [key]: val })); }

  function flashSave(setter) {
    setter(true);
    setTimeout(() => setter(false), 2000);
  }

  function handleDataAction(key) {
    if (key === 'reset') { setResetOpen(true); return; }
    if (key === 'export') {
      // Buat CSV dummy dan download
      const csv = 'Zona,Tanaman,Kelembapan,Status\n'
        + 'Zona 1,Kopi,62,Normal\nZona 2,Cabai,55,Normal\nZona 3,Tomat,58,Normal';
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'data_irigasi.csv'; a.click();
      URL.revokeObjectURL(url);
      setExportDone(true); setTimeout(() => setExportDone(false), 2500);
      return;
    }
    if (key === 'import') {
      // Trigger file input
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.csv,.json';
      inp.click();
    }
  }

  function handleReset() {
    setAccount(DEFAULT_ACCOUNT);
    setSystem(DEFAULT_SYSTEM);
    setWatering(DEFAULT_WATERING);
    setNotifs(DEFAULT_NOTIFS);
    setResetOpen(false);
  }

  // ── Tab content renderer ───────────────────────────────────────────────────
  function renderTabContent() {
    if (activeTab === 'zona') return (
      <div className="set-single-col">
        <ZoneSettings />
      </div>
    );
    if (activeTab === 'sensor') return (
      <div className="set-single-col">
        <SensorSettings />
      </div>
    );
    if (activeTab === 'notif') return (
      <div className="set-single-col">
        <NotificationSettings notifs={notifs} onChange={handleNotifChange} />
      </div>
    );
    if (activeTab === 'sistem') return (
      <div className="set-single-col">
        <SystemSettings settings={system} onChange={handleSystemChange}
          onSave={() => flashSave(setSavedSys)} saved={savedSys} />
      </div>
    );
    if (activeTab === 'pengguna') return (
      <div className="set-single-col">
        <AccountSettings account={account} onChange={handleAccountChange}
          onSave={() => flashSave(setSavedAcc)} saved={savedAcc} />
        <UserSettings />
      </div>
    );

    // Default: Umum — 3-column layout matching reference image
    return (
      <div className="set-three-col">
        {/* Col 1 */}
        <div className="set-col">
          <AppInformation />
          <ZoneSettings />
          <UserSettings />
        </div>

        {/* Col 2 */}
        <div className="set-col">
          <SystemSettings settings={system} onChange={handleSystemChange}
            onSave={() => flashSave(setSavedSys)} saved={savedSys} />
          <SensorSettings />
          <DataSettings onAction={handleDataAction} />
        </div>

        {/* Col 3 */}
        <div className="set-col">
          <WateringSettings settings={watering} onChange={handleWateringChange}
            onSave={() => flashSave(setSavedWat)} saved={savedWat} />
          <NotificationSettings notifs={notifs} onChange={handleNotifChange} />
        </div>
      </div>
    );
  }

  return (
    <section className="content">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div style={{ marginBottom: 16 }}>
        <div className="eyebrow">KONFIGURASI SISTEM</div>
        <h1>Pengaturan</h1>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: '#779185' }}>
          Kelola akun, konfigurasi dasar sistem, dan preferensi aplikasi.
        </p>
      </div>

      {/* ── Tabs ────────────────────────────────────────────────────────── */}
      <div className="set-tab-bar">
        {TABS.map(t => (
          <button
            key={t.key}
            id={`set-tab-${t.key}`}
            className={activeTab === t.key ? 'set-tab active' : 'set-tab'}
            onClick={() => setActiveTab(t.key)}
            type="button"
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Content ─────────────────────────────────────────────────────── */}
      <div style={{ marginTop: 20 }}>
        {renderTabContent()}
      </div>

      {/* ── Confirm reset modal ─────────────────────────────────────────── */}
      <ConfirmDialog
        open={resetOpen}
        title="Reset ke Pengaturan Awal?"
        message="Semua konfigurasi akan dikembalikan ke pengaturan default. Tindakan ini tidak dapat dibatalkan."
        onConfirm={handleReset}
        onCancel={() => setResetOpen(false)}
      />
    </section>
  );
}
