'use client';

import { useApi } from '@/lib/useApi';

interface Overview {
  totalRiders: number;
  activeRiders: number;
  completedRides: number;
  totalEarnings: number;
  topPlatform: string | null;
  platformMix: { platform: string; rides: number }[];
  referralUnlocks: number;
  otpIssues: number;
  freshnessAt: string;
}

function Card({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
    </div>
  );
}

export default function OverviewPage() {
  const { data, error, loading } = useApi<Overview>('/admin/dashboard/overview');

  return (
    <>
      <div className="topbar">
        <h1 className="h1">Operational Overview</h1>
        {data && (
          <span className="muted">
            Fresh as of {new Date(data.freshnessAt).toLocaleTimeString()}
          </span>
        )}
      </div>

      {loading && <div className="muted">Loading…</div>}
      {error && <div className="error">{error}</div>}

      {data && (
        <>
          <div className="grid cards">
            <Card label="Total riders" value={data.totalRiders} />
            <Card label="Active riders (30d)" value={data.activeRiders} />
            <Card label="Completed rides" value={data.completedRides} />
            <Card label="Total earnings (₹)" value={data.totalEarnings.toLocaleString('en-IN')} />
            <Card label="Top platform" value={data.topPlatform ?? '—'} />
            <Card label="Referral unlocks" value={data.referralUnlocks} />
            <Card label="OTP issues" value={data.otpIssues} />
          </div>

          <div className="section-title">Platform mix</div>
          <div className="panel">
            <table>
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>Rides</th>
                </tr>
              </thead>
              <tbody>
                {data.platformMix.map((p) => (
                  <tr key={p.platform}>
                    <td style={{ textTransform: 'capitalize' }}>{p.platform}</td>
                    <td>{p.rides}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
