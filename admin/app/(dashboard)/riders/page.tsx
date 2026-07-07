'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api, ApiError } from '@/lib/api';

interface RiderRow {
  id: string;
  name: string | null;
  city: string | null;
  status: string;
  referralCode: string | null;
  mobileVerifiedAt: string | null;
  emailVerifiedAt: string | null;
  createdAt: string;
}
interface Page {
  items: RiderRow[];
  total: number;
  page: number;
  totalPages: number;
}

export default function RidersPage() {
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [status, setStatus] = useState('');
  const [data, setData] = useState<Page | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function search(e?: React.FormEvent) {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (city) params.set('city', city);
    if (status) params.set('status', status);
    try {
      setData(await api.get<Page>(`/admin/riders?${params.toString()}`));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="topbar">
        <h1 className="h1">Riders</h1>
      </div>
      <form className="row" onSubmit={search} style={{ marginBottom: 18 }}>
        <div style={{ minWidth: 220 }}>
          <label>Search (id / mobile / email / referral code)</label>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="+9198… / rider@… / MAMA1001" />
        </div>
        <div style={{ width: 160 }}>
          <label>City</label>
          <input value={city} onChange={(e) => setCity(e.target.value)} />
        </div>
        <div style={{ width: 160 }}>
          <label>Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Any</option>
            <option value="pending">Pending</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="deletion_requested">Deletion requested</option>
          </select>
        </div>
        <button className="btn" disabled={loading}>
          {loading ? 'Searching…' : 'Search'}
        </button>
      </form>

      {error && <div className="error">{error}</div>}

      {data && (
        <div className="panel">
          <div className="muted" style={{ marginBottom: 10 }}>
            {data.total} rider(s)
          </div>
          <table>
            <thead>
              <tr>
                <th>Rider</th>
                <th>City</th>
                <th>Status</th>
                <th>Verified</th>
                <th>Referral</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/riders/${r.id}`}>{r.name ?? r.id.slice(0, 8)}</Link>
                  </td>
                  <td>{r.city ?? '—'}</td>
                  <td>{r.status}</td>
                  <td>
                    {r.mobileVerifiedAt ? '📱' : '·'} {r.emailVerifiedAt ? '✉️' : '·'}
                  </td>
                  <td>{r.referralCode ?? '—'}</td>
                  <td>{new Date(r.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
