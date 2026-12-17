import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { HISTORY_SUMMARY } from '../../data/historyData';

/** 4 summary card ringkasan riwayat */
export function HistorySummary() {
  return (
    <div className="hist-summary-grid">
      {HISTORY_SUMMARY.map(item => (
        <div key={item.id} className="hist-summary-card">
          <div className="hist-summary-icon">{item.icon}</div>
          <div className="hist-summary-body">
            <div className="hist-summary-value">{item.value}</div>
            <div className="hist-summary-label">{item.label}</div>
            <div className="hist-summary-change">
              <span className={item.up ? 'kpi-change-up' : 'kpi-change-down'}>
                {item.up 
                  ? <TrendingUp size={10} strokeWidth={2} /> 
                  : <TrendingDown size={10} strokeWidth={2} />
                } {item.change}
              </span>
              <span className="kpi-sub">{item.sub}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
