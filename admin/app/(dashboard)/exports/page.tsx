'use client';

import { useState } from 'react';
import { api, ApiError } from '@/lib/api';

const REPORTS = ['riders', 'earnings', 'referral_funnel', 'consent', 'audit'];

interface ExportJob {
  id: string;
  report: string;
  status: string;
  rowCount: number | null;
  fileKey: string | null;
}

export default function ExportsPage() {
  const [report, setReport] = useState('riders');
  const [reason, setReason] = useState('');
  const [job, setJob] = useState<ExportJob | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await api.post<{ jobId: string; status: string }>('/admin/exports', {
        report,
        filters: {},
        reason,
      });
      // poll once for readiness (MVP processes synchronously)
      await new Promise((r) => setTimeout(r, 400));
      setJob(await api.get<ExportJob>(`/admin/exports/${created.jobId}`));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Export failed');
    }
  }

  async function refresh() {
    if (!job) return;
    setJob(await api.get<ExportJob>(`/admin/exports/${job.id}`));
  }

  return (
    <>
      <div className="topbar"><h1 className="h1">Exports</h1></div>
      <div className="panel" style={{ maxWidth: 560 }}>
        <p className="muted" style={{ marginTop: 0 }}>
          Exports are async, role-gated, and watermarked with your admin id, timestamp, filters,
          and row count. Every request is audit-logged.
        </p>
        <form onSubmit={create}>
          <div className="field">
            <label>Report</label>
            <select value={report} onChange={(e) => setReport(e.target.value)}>
              {REPORTS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Purpose / reason (required, watermarked)</label>
            <input value={reason} onChange={(e) => setReason(e.target.value)} required />
          </div>
          <button className="btn" disabled={!reason}>Create export</button>
        </form>
        {error && <div className="error">{error}</div>}
        {job && (
          <div style={{ marginTop: 18 }}>
            <div className="row" style={{ alignItems: 'center' }}>
              <span className={`badge ${job.status === 'ready' ? 'ok' : 'warn'}`}>{job.status}</span>
              <span className="muted">rows: {job.rowCount ?? '…'}</span>
              <button className="btn secondary" onClick={refresh}>Refresh</button>
            </div>
            {job.fileKey && <div className="muted" style={{ marginTop: 8 }}>File: {job.fileKey}</div>}
          </div>
        )}
      </div>
    </>
  );
}
