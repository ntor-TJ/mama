'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { api, ApiError, hasRole } from '@/lib/api';
import { useApi } from '@/lib/useApi';

interface RiderDetail {
  riderId: string;
  name: string | null;
  city: string | null;
  status: string;
  referralCode: string | null;
  verification: { mobileVerified: boolean; emailVerified: boolean; joinedAt: string };
  entitlement: { active: boolean; status: string; activeUntil: string | null };
  entitlementLedger: { id: string; source: string; status: string; startAt: string; endAt: string; reason: string | null }[];
  rideCount: number;
  platformUsage: { platform: string; rides: number }[];
  earnings: { total: number; records: number };
  consentVersions: { termsVersion: string; privacyVersion: string; acceptedAt: string; categories: string[] }[];
  referralActivity: { refereeId: string | null; status: string }[];
}

export default function RiderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useApi<RiderDetail>(`/admin/riders/${id}`);
  const [msg, setMsg] = useState<string | null>(null);

  async function entitlementAction(action: string) {
    const reason = window.prompt(`Reason for "${action}" (required):`);
    if (!reason) return;
    const hoursStr = action === 'grant' || action === 'extend' ? window.prompt('Hours:', '24') : '0';
    try {
      await api.post(`/admin/riders/${id}/entitlement`, { action, hours: Number(hoursStr), reason });
      setMsg(`Entitlement ${action} done.`);
      reload();
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : 'Action failed');
    }
  }

  async function supportReset(target: string) {
    if (!window.confirm(`Reset ${target} for this rider?`)) return;
    try {
      await api.post(`/admin/riders/${id}/support-reset`, { target });
      setMsg(`Reset ${target} done.`);
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : 'Reset failed');
    }
  }

  if (loading) return <div className="muted">Loading…</div>;
  if (error) return <div className="error">{error}</div>;
  if (!data) return null;

  return (
    <>
      <div className="topbar">
        <h1 className="h1">{data.name ?? 'Rider'}</h1>
        <span className={`badge ${data.entitlement.active ? 'ok' : 'warn'}`}>
          {data.entitlement.status}
        </span>
      </div>
      {msg && <div className="muted" style={{ marginBottom: 12 }}>{msg}</div>}

      <div className="grid cards">
        <div className="card"><div className="label">Ride count</div><div className="value">{data.rideCount}</div></div>
        <div className="card"><div className="label">Earnings (₹)</div><div className="value">{data.earnings.total.toLocaleString('en-IN')}</div></div>
        <div className="card"><div className="label">Mobile</div><div className="value">{data.verification.mobileVerified ? '✓' : '—'}</div></div>
        <div className="card"><div className="label">Email</div><div className="value">{data.verification.emailVerified ? '✓' : '—'}</div></div>
        <div className="card"><div className="label">Referral code</div><div className="value" style={{ fontSize: 18 }}>{data.referralCode ?? '—'}</div></div>
      </div>

      {hasRole('ops_admin') && (
        <>
          <div className="section-title">Entitlement management</div>
          <div className="row">
            <button className="btn" onClick={() => entitlementAction('grant')}>Grant</button>
            <button className="btn secondary" onClick={() => entitlementAction('extend')}>Extend</button>
            <button className="btn secondary" onClick={() => entitlementAction('freeze')}>Freeze</button>
            <button className="btn danger" onClick={() => entitlementAction('revoke')}>Revoke</button>
          </div>
        </>
      )}

      <div className="section-title">Support tools</div>
      <div className="row">
        <button className="btn secondary" onClick={() => supportReset('app_lock')}>Reset app lock</button>
        <button className="btn secondary" onClick={() => supportReset('otp_state')}>Reset OTP state</button>
      </div>

      <div className="section-title">Entitlement ledger</div>
      <div className="panel">
        <table>
          <thead><tr><th>Source</th><th>Status</th><th>Start</th><th>End</th><th>Reason</th></tr></thead>
          <tbody>
            {data.entitlementLedger.map((e) => (
              <tr key={e.id}>
                <td>{e.source}</td><td>{e.status}</td>
                <td>{new Date(e.startAt).toLocaleString()}</td>
                <td>{new Date(e.endAt).toLocaleString()}</td>
                <td>{e.reason ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="section-title">Consent history</div>
      <div className="panel">
        <table>
          <thead><tr><th>Terms</th><th>Privacy</th><th>Accepted</th><th>Categories</th></tr></thead>
          <tbody>
            {data.consentVersions.map((c, i) => (
              <tr key={i}>
                <td>{c.termsVersion}</td><td>{c.privacyVersion}</td>
                <td>{new Date(c.acceptedAt).toLocaleString()}</td>
                <td className="muted">{c.categories.join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
