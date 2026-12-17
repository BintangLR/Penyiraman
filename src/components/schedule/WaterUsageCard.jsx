import React from 'react';
import { WATER_USAGE_TODAY, TOTAL_USED_TODAY, TOTAL_ESTIMATED } from '../../data/scheduleData';

/** Card penggunaan air hari ini — sidebar kanan */
export function WaterUsageCard() {
  const pct = Math.round((TOTAL_USED_TODAY / TOTAL_ESTIMATED) * 100);

  return (
    <div className="graph-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
        <h2 className="graph-card-title">Penggunaan Air Hari Ini</h2>
        <span className="period-badge">Hari ini</span>
      </div>

      {/* Big number */}
      <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-.05em', color: '#17372b', marginBottom: 2 }}>
        {TOTAL_USED_TODAY} <span style={{ fontSize: 14, fontWeight: 600, color: '#779185' }}>Liter</span>
      </div>
      <div style={{ fontSize: 10, color: '#779185', marginBottom: 10 }}>
        dari estimasi {TOTAL_ESTIMATED} Liter
      </div>

      {/* Progress bar */}
      <div className="water-progress-bg">
        <div className="water-progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <div style={{ fontSize: 10, color: '#11855f', fontWeight: 800, textAlign: 'right', marginTop: 4, marginBottom: 14 }}>
        {pct}%
      </div>

      {/* Per-zone list */}
      <div className="water-zone-list">
        {WATER_USAGE_TODAY.map(z => (
          <div key={z.zoneId} className="water-zone-row">
            <span className="water-zone-dot" style={{ background: z.color }} />
            <span className="water-zone-name">{z.zoneName}</span>
            <span className="water-zone-val">{z.used} L</span>
          </div>
        ))}
      </div>
    </div>
  );
}
