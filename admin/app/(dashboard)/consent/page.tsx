'use client';

import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { useState } from 'react';

interface ConsentDash {
  consentVersions: { termsVersion: string; privacyVersion: string; accepted: number }[];
  permissionAdoption: { category: string; status: string; count: number }[];
  pendingDeletionRequests: number;
  totalExports: number;
}
interface DeletionPage {
  items: { id: string; riderId: string; status: string; requestedAt: string }[];
  total: number;
}

export default function ConsentPage() {
  const { data } = useApi<ConsentDash>('/admin/consent');
  const { data: deletions, reload } = useApi<DeletionPage>('/admin/deletion-requests');
  const [msg, setMsg] = useState<string | null>(null);

  async function resolve(id: string, status: string) {
    try {
      await api.patch(`/admin/deletion-requests/${id}`, { status });
      setMsg(`Marked ${status}.`);
      reload();
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : 'Failed');
    }
  }

  return (
    <>
      <div className="topbar"><h1 className="h1">Consent &amp; Privacy</h1></div>
      {msg && <div className="muted" style={{ marginBottom: 12 }}>{msg}</div>}

      {data && (
        <div className="grid cards">
          <div className="card"><div className="label">Pending deletions</div><div className="value">{data.pendingDeletionRequests}</div></div>
          <div className="card"><div className="label">Total exports</div><div className="value">{data.totalExports}</div></div>
        </div>
      )}

      <div className="section-title">Consent version adoption</div>
      <div className="panel">
        <table>
          <thead><tr><th>Terms</th><th>Privacy</th><th>Accepted</th></tr></thead>
          <tbody>
            {data?.consentVersions.map((v, i) => (
              <tr key={i}><td>{v.termsVersion}</td><td>{v.privacyVersion}</td><td>{v.accepted}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="section-title">Permission adoption by category</div>
      <div className="panel">
        <table>
          <thead><tr><th>Category</th><th>Status</th><th>Count</th></tr></thead>
          <tbody>
            {data?.permissionAdoption.map((p, i) => (
              <tr key={i}><td>{p.category}</td><td>{p.status}</td><td>{p.count}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="section-title">Deletion requests</div>
      <div className="panel">
        <table>
          <thead><tr><th>Rider</th><th>Status</th><th>Requested</th><th>Action</th></tr></thead>
          <tbody>
            {deletions?.items.map((d) => (
              <tr key={d.id}>
                <td>{d.riderId.slice(0, 10)}…</td>
                <td>{d.status}</td>
                <td>{new Date(d.requestedAt).toLocaleString()}</td>
                <td>
                  <button className="btn secondary" onClick={() => resolve(d.id, 'in_progress')}>Start</button>{' '}
                  <button className="btn" onClick={() => resolve(d.id, 'completed')}>Complete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
