import React from 'react';
import { PasswordField } from './PasswordField';
import { Map, Sprout, Sliders, Droplets, Settings, Radio, User, Shield, ChevronRight, Check } from 'lucide-react';

const ZONE_MENU = [
  { icon: Map,      label: 'Data Zona Lahan',   sub: 'Kelola 9 zona lahan' },
  { icon: Sprout,   label: 'Jenis Tanaman',     sub: 'Atur jenis tanaman dan parameter' },
  { icon: Sliders,  label: 'Ambang Kelembapan', sub: 'Atur batas kelembapan setiap tanaman' },
];
const SENSOR_MENU = [
  { icon: Droplets, label: 'Sensor Kelembapan', sub: 'Status dan konfigurasi sensor' },
  { icon: Settings, label: 'Kontrol Pompa',     sub: 'Pengaturan pompa air' },
  { icon: Radio,    label: 'Perangkat IoT',     sub: 'Kelola koneksi ESP32 dan perangkat' },
];
const USER_MENU = [
  { icon: User,   label: 'Akun Pengguna', sub: 'Tambah, edit, dan hapus pengguna' },
  { icon: Shield, label: 'Hak Akses',     sub: 'Atur peran dan izin pengguna' },
];

function SettingsMenuList({ items, prefix }) {
  return (
    <div className="set-menu-list">
      {items.map((item, i) => {
        const Icon = item.icon;
        return (
          <button key={i} id={`${prefix}-${i}`} className="set-menu-item" type="button">
            <span className="set-menu-icon">
              <Icon size={16} strokeWidth={1.8} />
            </span>
            <div className="set-menu-body">
              <div className="set-menu-label">{item.label}</div>
              <div className="set-menu-sub">{item.sub}</div>
            </div>
            <span className="set-menu-arrow">
              <ChevronRight size={15} strokeWidth={1.8} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Card Kelola Akun (edit nama/email/password) */
export function AccountSettings({ account, onChange, onSave, saved }) {
  return (
    <div className="set-card">
      <div className="set-card-header">
        <h3 className="set-card-title">Kelola Akun</h3>
        <p className="set-card-sub">Ubah informasi akun administrator.</p>
      </div>

      <div className="set-avatar-row">
        <div className="set-avatar">
          {account.name ? account.name.slice(0, 2).toUpperCase() : 'MS'}
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 13, color: '#17372b' }}>
            {account.name || 'Michael Sonda'}
          </div>
          <div style={{ fontSize: 10, color: '#779185' }}>Administrator</div>
        </div>
      </div>

      <div className="set-field-group">
        <label className="set-field-label" htmlFor="set-acc-name">Nama Admin</label>
        <input id="set-acc-name" className="set-input" type="text"
          value={account.name} onChange={e => onChange('name', e.target.value)} />
      </div>

      <div className="set-field-group">
        <label className="set-field-label" htmlFor="set-acc-email">Email</label>
        <input id="set-acc-email" className="set-input" type="email"
          value={account.email} onChange={e => onChange('email', e.target.value)} />
      </div>

      <PasswordField id="set-acc-pw" label="Password"
        value={account.password}
        onChange={v => onChange('password', v)} />

      <button className="set-save-btn" onClick={onSave} type="button" id="btn-save-account">
        {saved
          ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Check size={16} strokeWidth={2.5} /> Tersimpan
            </span>
          : 'Simpan Perubahan'
        }
      </button>
    </div>
  );
}

/** Card Kelola Zona dan Tanaman */
export function ZoneSettings() {
  return (
    <div className="set-card">
      <div className="set-card-header">
        <h3 className="set-card-title">Kelola Zona dan Tanaman</h3>
        <p className="set-card-sub">Atur informasi zona lahan dan jenis tanaman.</p>
      </div>
      <SettingsMenuList items={ZONE_MENU} prefix="zone-menu" />
    </div>
  );
}

/** Card Sensor & Perangkat */
export function SensorSettings() {
  return (
    <div className="set-card">
      <div className="set-card-header">
        <h3 className="set-card-title">Pengaturan Sensor & Perangkat</h3>
        <p className="set-card-sub">Kelola perangkat dan sensor yang terhubung.</p>
      </div>
      <SettingsMenuList items={SENSOR_MENU} prefix="sensor-menu" />
    </div>
  );
}

/** Card Manajemen Pengguna */
export function UserSettings() {
  return (
    <div className="set-card">
      <div className="set-card-header">
        <h3 className="set-card-title">Manajemen Pengguna</h3>
        <p className="set-card-sub">Kelola akun pengguna dan hak akses.</p>
      </div>
      <SettingsMenuList items={USER_MENU} prefix="user-menu" />
    </div>
  );
}
