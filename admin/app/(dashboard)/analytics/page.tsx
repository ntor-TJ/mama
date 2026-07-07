'use client';

import { useState } from 'react';
import { useApi } from '@/lib/useApi';

type Tab = 'platform' | 'region' | 'earnings' | 'referral' | 'data-quality';
const TABS: { key: Tab; label: string; path: string }[] = [
  { key: 'platform', label: 'Platform', path: '/admin/analytics/platform' },
  { key: 'region', label: 'Region', path: '/admin/analytics/region' },
  { key: 'earnings', label: 'Earnings', path: '/admin/analytics/earnings' },
  { key: 'referral', label: 'Referral funnel', path: '/admin/analytics/referral' },
  { key: 'data-quality', label: 'Data quality', path: '/admin/analytics/data-quality' },
];

export default function AnalyticsPage() {
  const [tab, setTab] = useState<Tab>('platform');
  const active = TABS.find((t) => t.key === tab)!;
  const { data, error, loading } = useApi<unknown>(active.path, [tab]);

  return (
    <>
      <div className="topbar">
        <h1 className="h1">Analytics</h1>
      </div>
      <div className="row" style={{ marginBottom: 18 }}>
        {TABS.map((t) => (
          <button
            key={t.key}
            className={`btn ${tab === t.key ? '' : 'secondary'}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && <div className="muted">Loading…</div>}
      {error && <div className="error">{error}</div>}
      {data != null && (
        <div className="panel">
          <AnalyticsTable tab={tab} data={data} />
        </div>
      )}
    </>
  );
}

function AnalyticsTable({ tab, data }: { tab: Tab; data: unknown }) {
  if (tab === 'platform' && Array.isArray(data)) {
    return (
      <table>
        <thead>
          <tr>
            <th>Platform</th>
            <th>Rides</th>
            <th>Earnings (₹)</th>
            <th>Avg/ride (₹)</th>
          </tr>
        </thead>
        <tbody>
          {data.map((r: { platform: string; rides: number; earnings: number; avgEarningPerRide: number }) => (
            <tr key={r.platform}>
              <td style={{ textTransform: 'capitalize' }}>{r.platform}</td>
              <td>{r.rides}</td>
              <td>{r.earnings.toLocaleString('en-IN')}</td>
              <td>{r.avgEarningPerRide}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  if (tab === 'region' && Array.isArray(data)) {
    return (
      <table>
        <thead>
          <tr>
            <th>City</th>
            <th>Zone</th>
            <th>Rides</th>
            <th>Riders</th>
          </tr>
        </thead>
        <tbody>
          {data.map((r: { city: string; zone: string; rides: number; riders: number }, i: number) => (
            <tr key={i}>
              <td>{r.city ?? '—'}</td>
              <td>{r.zone ?? '—'}</td>
              <td>{r.rides}</td>
              <td>{r.riders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  // earnings / referral / data-quality — render as key/value
  return (
    <pre style={{ margin: 0, whiteSpace: 'pre-wrap', color: 'var(--text)' }}>
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}
