'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, setSession, ApiError } from '@/lib/api';

interface LoginResp {
  mfaRequired?: boolean;
  challengeToken?: string;
  accessToken?: string;
  role?: string;
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('admin@mama.local');
  const [password, setPassword] = useState('');
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.post<LoginResp>('/admin/auth/login', { email, password });
      if (res.mfaRequired && res.challengeToken) {
        setChallenge(res.challengeToken);
      } else if (res.accessToken) {
        setSession(res.accessToken, res.role ?? 'support');
        router.replace('/overview');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  async function submitOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.post<LoginResp>('/admin/auth/verify-otp', {
        challengeToken: challenge,
        code,
      });
      if (res.accessToken) {
        setSession(res.accessToken, res.role ?? 'support');
        router.replace('/overview');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="brand">
          Mama <span>Admin</span>
        </div>
        {!challenge ? (
          <form onSubmit={submitLogin}>
            <div className="field">
              <label>Email</label>
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required />
            </div>
            <div className="field">
              <label>Password</label>
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required />
            </div>
            <button className="btn" style={{ width: '100%' }} disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        ) : (
          <form onSubmit={submitOtp}>
            <p className="muted" style={{ marginTop: 0 }}>
              Enter the 6-digit code from your authenticator app.
            </p>
            <div className="field">
              <label>MFA code</label>
              <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" required />
            </div>
            <button className="btn" style={{ width: '100%' }} disabled={busy}>
              {busy ? 'Verifying…' : 'Verify'}
            </button>
          </form>
        )}
        {error && <div className="error">{error}</div>}
      </div>
    </div>
  );
}
