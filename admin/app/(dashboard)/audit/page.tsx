'use client';

import { useState } from 'react';
import { api, ApiError } from '@/lib/api';

interface AuditRow {
  id: string;
  actorType: string;
  actorId: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  createdAt: string;
}
interface Page {
  items: AuditRow[];
  total: number;
}

export default function AuditPage() {
  const [action, setAction] = useState('');
  const [targetId, setTargetId] = useState('');
  const [data, setData] = useState<Page | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function search(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    const params = new URLSearchParams();
    if (action) params.set('action', action);
    if (targetId) params.set('targetId', targetId);
    try {
      setData(await api.get<Page>(`/admin/audit-logs?${params.toString()}`));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Search failed');
    }
  }

  return (
    <>
      <div className="topbar"><h1 className="h1">Audit Logs</h1></div>
      <form className="row" onSubmit={search} style={{ marginBottom: 18 }}>
        <div style={{ width: 220 }}>
          <label>Action contains</label>
          <input value={action} onChange={(e) => setAction(e.target.value)} placeholder="entitlement / export / rider_view" />
        </div>
        <div style={{ width: 220 }}>
          <label>Target id</label>
          <input value={targetId} onChange={(e) => setTargetId(e.target.value)} />
        </div>
        <button className="btn">Search</button>
      </form>
      {error && <div className="error">{error}</div>}
      {data && (
        <div className="panel">
          <div className="muted" style={{ marginBottom: 10 }}>{data.total} entries</div>
          <table>
            <thead>
              <tr><th>Time</th><th>Actor</th><th>Action</th><th>Target</th></tr>
            </thead>
            <tbody>
              {data.items.map((a) => (
                <tr key={a.id}>
                  <td>{new Date(a.createdAt).toLocaleString()}</td>
                  <td>{a.actorType}{a.actorId ? ` · ${a.actorId.slice(0, 8)}` : ''}</td>
                  <td>{a.action}</td>
                  <td>{a.targetType ?? '—'}{a.targetId ? ` · ${a.targetId.slice(0, 8)}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
