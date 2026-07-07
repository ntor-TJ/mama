'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { clearSession, getRole, getToken } from '@/lib/api';

const NAV = [
  { href: '/overview', label: 'Overview', min: 'data_analyst' },
  { href: '/analytics', label: 'Analytics', min: 'data_analyst' },
  { href: '/riders', label: 'Riders', min: 'support' },
  { href: '/consent', label: 'Consent & Privacy', min: 'ops_admin' },
  { href: '/fraud', label: 'Fraud Queue', min: 'ops_admin' },
  { href: '/exports', label: 'Exports', min: 'data_analyst' },
  { href: '/audit', label: 'Audit Logs', min: 'super_admin' },
  { href: '/config', label: 'Configuration', min: 'super_admin' },
];

const RANK: Record<string, number> = {
  support: 1,
  data_analyst: 2,
  growth_admin: 3,
  ops_admin: 4,
  super_admin: 5,
};

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    setRole(getRole());
  }, [router]);

  function logout() {
    clearSession();
    router.replace('/login');
  }

  const visible = NAV.filter((n) => !role || (RANK[role] ?? 0) >= (RANK[n.min] ?? 99));

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          Mama <span>Admin</span>
        </div>
        {visible.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`navlink ${pathname.startsWith(n.href) ? 'active' : ''}`}
          >
            {n.label}
          </Link>
        ))}
        <div style={{ flex: 1 }} />
        <div className="muted" style={{ fontSize: 12, padding: '0 12px' }}>
          Role: {role ?? '—'}
        </div>
        <button className="btn secondary" onClick={logout} style={{ marginTop: 8 }}>
          Sign out
        </button>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
