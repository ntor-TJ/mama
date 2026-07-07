'use client';

import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useApi } from '@/lib/useApi';

interface RuntimeConfig {
  shareChallengeRequiredCount: number;
  shareChallengeCreditHours: number;
  verifiedReferralBonusHours: number;
  shareCooldownSeconds: number;
  earningsRequired: boolean;
  regionPrecision: string;
  riderDashboardAnalyticsVisibility: string;
  flags: {
    notificationParserEnabled: boolean;
    screenshotUploadEnabled: boolean;
    socialPostProofRequired: boolean;
  };
}

export default function ConfigPage() {
  const { data, reload } = useApi<RuntimeConfig>('/admin/config');
  const [key, setKey] = useState('shareChallengeRequiredCount');
  const [value, setValue] = useState('5');
  const [msg, setMsg] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    let parsed: unknown = value;
    try {
      parsed = JSON.parse(value);
    } catch {
      /* keep as string */
    }
    try {
      await api.put('/admin/config', { key, value: parsed });
      setMsg(`Saved ${key} (versioned + audited).`);
      reload();
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : 'Save failed');
    }
  }

  return (
    <>
      <div className="topbar"><h1 className="h1">Configuration</h1></div>
      <p className="muted">
        Changes are versioned and audit-logged. Optional-signal flags default OFF and require
        compliance sign-off before enabling.
      </p>

      {data && (
        <div className="panel" style={{ marginBottom: 18 }}>
          <div className="section-title" style={{ marginTop: 0 }}>Current values</div>
          <table>
            <tbody>
              <tr><td>Share challenge required</td><td>{data.shareChallengeRequiredCount}</td></tr>
              <tr><td>Share credit hours</td><td>{data.shareChallengeCreditHours}</td></tr>
              <tr><td>Verified referral bonus hours</td><td>{data.verifiedReferralBonusHours}</td></tr>
              <tr><td>Share cooldown (s)</td><td>{data.shareCooldownSeconds}</td></tr>
              <tr><td>Earnings required</td><td>{String(data.earningsRequired)}</td></tr>
              <tr><td>Region precision</td><td>{data.regionPrecision}</td></tr>
              <tr><td>Rider dashboard analytics</td><td>{data.riderDashboardAnalyticsVisibility}</td></tr>
              <tr><td>Notification parser</td><td><Flag on={data.flags.notificationParserEnabled} /></td></tr>
              <tr><td>Screenshot upload</td><td><Flag on={data.flags.screenshotUploadEnabled} /></td></tr>
              <tr><td>Social post proof required</td><td><Flag on={data.flags.socialPostProofRequired} /></td></tr>
            </tbody>
          </table>
        </div>
      )}

      <div className="panel" style={{ maxWidth: 520 }}>
        <div className="section-title" style={{ marginTop: 0 }}>Update a key</div>
        <form onSubmit={save}>
          <div className="field">
            <label>Key</label>
            <input value={key} onChange={(e) => setKey(e.target.value)} />
          </div>
          <div className="field">
            <label>Value (JSON — number, boolean, string, or object)</label>
            <input value={value} onChange={(e) => setValue(e.target.value)} />
          </div>
          <button className="btn">Save</button>
        </form>
        {msg && <div className="muted" style={{ marginTop: 10 }}>{msg}</div>}
      </div>
    </>
  );
}

function Flag({ on }: { on: boolean }) {
  return <span className={`badge ${on ? 'bad' : 'ok'}`}>{on ? 'ENABLED' : 'off'}</span>;
}
