'use client';

import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/useApi';

interface Signal {
  id: string;
  riderId: string | null;
  signalType: string;
  severity: string;
  reviewStatus: string;
  createdAt: string;
}
interface Page {
  items: Signal[];
  total: number;
}

const OUTCOMES = ['false_positive', 'restrict_account', 'hold_credit', 'release_credit'];

export default function FraudPage() {
  const { data, reload } = useApi<Page>('/admin/fraud-signals?status=open');
  const [msg, setMsg] = useState<string | null>(null);

  async function review(id: string, outcome: string) {
    try {
      await api.patch(`/admin/fraud-signals/${id}`, { outcome });
      setMsg(`Reviewed → ${outcome}`);
      reload();
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : 'Failed');
    }
  }

  return (
    <>
      <div className="topbar"><h1 className="h1">Fraud &amp; Data-Quality Queue</h1></div>
      {msg && <div className="muted" style={{ marginBottom: 12 }}>{msg}</div>}
      <div className="panel">
        <table>
          <thead>
            <tr><th>Type</th><th>Severity</th><th>Rider</th><th>Raised</th><th>Resolve</th></tr>
          </thead>
          <tbody>
            {data?.items.map((s) => (
              <tr key={s.id}>
                <td>{s.signalType}</td>
                <td>
                  <span className={`badge ${s.severity === 'high' ? 'bad' : s.severity === 'medium' ? 'warn' : 'ok'}`}>
                    {s.severity}
                  </span>
                </td>
                <td>{s.riderId ? s.riderId.slice(0, 10) + '…' : '—'}</td>
                <td>{new Date(s.createdAt).toLocaleString()}</td>
                <td>
                  <select
                    defaultValue=""
                    onChange={(e) => e.target.value && review(s.id, e.target.value)}
                    style={{ width: 170 }}
                  >
                    <option value="" disabled>Choose outcome…</option>
                    {OUTCOMES.map((o) => (
                      <option key={o} value={o}>{o.replace('_', ' ')}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
            {data && data.items.length === 0 && (
              <tr><td colSpan={5} className="muted">No open signals 🎉</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
