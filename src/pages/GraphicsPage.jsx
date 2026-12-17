import React from 'react';
import { KpiCards } from '../components/graphics/KpiCards';
import { MoistureLineChart, MoistureLegend } from '../components/graphics/MoistureLineChart';
import { WateringCombinedChart } from '../components/graphics/WateringCombinedChart';
import { TemperatureChart } from '../components/graphics/TemperatureChart';
import { ZoneDistributionChart } from '../components/graphics/ZoneDistributionChart';
import { ZoneStatistics } from '../components/graphics/ZoneStatistics';
import { WateringHistoryTable } from '../components/graphics/WateringHistoryTable';
import { GraphicsFilter } from '../components/graphics/GraphicsFilter';
import { ZONES_SUMMARY, PERIOD_OPTIONS, DATA_TYPE_OPTIONS } from '../data/graphData';
import { Calendar, ChevronDown, Download, Check } from 'lucide-react';

// Tab filter zona
const ZONE_TABS = [
  { key: 'all',    label: 'Semua Zona',  count: 9 },
  { key: 'kering', label: 'Zona Kering', count: 2 },
  { key: 'normal', label: 'Zona Normal', count: 5 },
  { key: 'basah',  label: 'Zona Basah',  count: 2 },
];

const ZONE_SELECT_OPTIONS = [
  { value: 'all', label: 'Semua Zona' },
  ...ZONES_SUMMARY.map(z => ({ value: String(z.id), label: `${z.name} – ${z.plant}` })),
];

/**
 * Halaman Grafik Kelembapan — monitoring visual lengkap.
 */
export function GraphicsPage({ onSelectZone, onNavigate }) {
  // Filter state
  const [activeTab,    setActiveTab]    = React.useState('all');
  const [activeZoneSel, setActiveZoneSel] = React.useState('all');
  const [exportNote,   setExportNote]   = React.useState(false);
  const [filterMobile, setFilterMobile] = React.useState(false);

  // Chart filter state
  const [filters, setFilters] = React.useState({
    period:   '7d',
    dataType: 'moisture',
    zone:     'all',
  });
  const [appliedFilters, setAppliedFilters] = React.useState({ ...filters });

  function handleFilterChange(key, val) {
    setFilters(prev => ({ ...prev, [key]: val }));
  }
  function handleApplyFilter() {
    setAppliedFilters({ ...filters });
  }

  // Date range display
  const dateRange = '14 Sep 2025 – 20 Sep 2025';

  // Resolve chart active zone
  const chartActiveZone = appliedFilters.zone;

  // Main chart title based on dataType
  const chartTitle = {
    moisture:    'Grafik Kelembapan Tanah (Semua Zona)',
    temperature: 'Grafik Suhu Tanah',
    watering:    'Grafik Penyiraman',
  }[appliedFilters.dataType];

  const chartSubtitle = {
    moisture:    'Tren kelembapan rata-rata 7 hari terakhir',
    temperature: 'Tren suhu tanah rata-rata',
    watering:    'Jumlah penyiraman dan durasi per hari',
  }[appliedFilters.dataType];

  const periodLabel = PERIOD_OPTIONS.find(p => p.value === appliedFilters.period)?.label || '7 Hari Terakhir';

  return (
    <section className="content">

      {/* ── Page header ─────────────────────────────────────────────────────── */}
      <div className="graph-page-header">
        <div>
          <div className="eyebrow">MONITORING IRIGASI</div>
          <h1>Grafik Kelembapan</h1>
          <p>Pantau tren kelembapan tanah, penyiraman, dan kondisi setiap zona secara real-time.</p>
        </div>
        <div className="graph-header-right">
          {/* Date range */}
          <div className="date-range-btn">
            <span style={{ color: '#779185', display: 'flex', alignItems: 'center' }}><Calendar size={14} strokeWidth={1.8} /></span>
            <span>{dateRange}</span>
            <span style={{ color: '#95a8a0', display: 'flex', alignItems: 'center' }}><ChevronDown size={14} strokeWidth={2} /></span>
          </div>
          {/* Export */}
          <button
            id="btn-export-data"
            className="primary-btn"
            style={{ width: 'auto', padding: '9px 16px', fontSize: 11, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 6 }}
            onClick={() => { setExportNote(true); setTimeout(() => setExportNote(false), 2500); }}
          >
            <Download size={14} strokeWidth={1.8} /> Export Data
          </button>
        </div>
      </div>

      {exportNote && (
        <div className="export-note" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Check size={14} strokeWidth={2} /> Data berhasil diekspor ke file CSV. Periksa folder unduhan Anda.
        </div>
      )}

      {/* ── Zone filter tabs ────────────────────────────────────────────────── */}
      <div className="graph-zone-tabs-wrap">
        <div className="graph-zone-tabs">
          {ZONE_TABS.map(tab => (
            <button
              key={tab.key}
              id={`tab-${tab.key}`}
              className={activeTab === tab.key ? 'filter-chip active' : 'filter-chip'}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
              <span className="filter-chip-count">{tab.count}</span>
            </button>
          ))}
          <div className="zone-tab-divider" />
          {ZONE_SELECT_OPTIONS.slice(1).map(opt => (
            <button
              key={opt.value}
              id={`tab-zone-${opt.value}`}
              className={activeZoneSel === opt.value ? 'zone-tab-pill active' : 'zone-tab-pill'}
              onClick={() => setActiveZoneSel(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── KPI cards ───────────────────────────────────────────────────────── */}
      <KpiCards />

      {/* ── Main content grid ───────────────────────────────────────────────── */}
      <div className="graph-main-grid">

        {/* Left / center column */}
        <div className="graph-left-col">

          {/* Main chart card */}
          <div className="graph-card">
            <div className="graph-card-header">
              <div>
                <h2 className="graph-card-title">{chartTitle}</h2>
                <p className="graph-card-sub">{chartSubtitle}</p>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="period-badge">{periodLabel}</span>
                {appliedFilters.dataType === 'moisture' && (
                  <span className="period-badge" style={{ background: '#e9f7ef', color: '#11855f' }}>
                    Kelembapan Tanah
                  </span>
                )}
              </div>
            </div>

            {/* Chart area */}
            {appliedFilters.dataType === 'moisture' && (
              <>
                <MoistureLineChart activeZones={chartActiveZone} />
                <MoistureLegend activeZones={chartActiveZone} />
              </>
            )}
            {appliedFilters.dataType === 'temperature' && <TemperatureChart />}
            {appliedFilters.dataType === 'watering'    && <WateringCombinedChart />}
          </div>

          {/* Two small charts side by side */}
          <div className="graph-small-grid">
            {/* Penyiraman */}
            <div className="graph-card">
              <div className="graph-card-header">
                <div>
                  <h2 className="graph-card-title">Grafik Penyiraman</h2>
                  <p className="graph-card-sub">Jumlah penyiraman dan durasi per hari</p>
                </div>
                <span className="period-badge">7 Hari Terakhir</span>
              </div>
              <WateringCombinedChart />
            </div>

            {/* Suhu */}
            <div className="graph-card">
              <div className="graph-card-header">
                <div>
                  <h2 className="graph-card-title">Grafik Suhu Tanah</h2>
                  <p className="graph-card-sub">Tren suhu tanah rata-rata</p>
                </div>
                <span className="period-badge">7 Hari Terakhir</span>
              </div>
              <TemperatureChart />
            </div>
          </div>
        </div>

        {/* Right sidebar */}
        <div className="graph-right-col">

          {/* Filter grafik */}
          <GraphicsFilter
            filters={filters}
            onChange={handleFilterChange}
            onApply={handleApplyFilter}
          />

          {/* Statistik zona */}
          <div className="graph-card">
            <div className="graph-card-header" style={{ marginBottom: 12 }}>
              <div>
                <h2 className="graph-card-title">Statistik Zona</h2>
              </div>
              <span className="period-badge" style={{ whiteSpace: 'nowrap' }}>Kelembapan Rata-rata</span>
            </div>
            <ZoneStatistics onSelectZone={onSelectZone} />
          </div>

          {/* Distribusi kondisi zona */}
          <div className="graph-card">
            <h2 className="graph-card-title" style={{ marginBottom: 12 }}>Distribusi Kondisi Zona</h2>
            <ZoneDistributionChart />
          </div>
        </div>
      </div>

      {/* ── Riwayat tabel ───────────────────────────────────────────────────── */}
      <div style={{ marginTop: 20 }}>
        <WateringHistoryTable onViewAll={() => onNavigate && onNavigate('Riwayat')} />
      </div>

    </section>
  );
}
