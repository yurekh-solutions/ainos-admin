'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import SuiteIcon from '@/components/SuiteIcon';

interface Money {
  INR: number;
  USD: number;
}

interface Holder {
  companyId: string;
  companyName: string;
  status: string;
  seats: number;
  billingCycle: string;
  currency: string;
  chargedMinor: number;
  monthlyMinor: number;
  periodEnd: string | null;
  startedAt: string | null;
}

interface PageRow {
  label: string;
  href: string;
  tier: string;
  active: number;
  pending: number;
  mrr: Money;
}

interface SuiteDetail {
  key: string;
  title: string;
  shortTitle: string;
  tagline: string;
  priceInr: number;
  priceUsd: number;
  pageCount: number;
  companies: number;
  openToCompanies: number;
  active: number;
  pending: number;
  cancelled: number;
  seats: number;
  mrr: Money;
  renewalsSoon: number;
  holders: Holder[];
  pages: PageRow[];
}

function money(minor: number, currency: 'INR' | 'USD'): string {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

function date(iso: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
}

function StatusPill({ status }: { status: string }) {
  const tone =
    status === 'active'
      ? 'bg-emerald-50 text-emerald-700'
      : status === 'pending'
        ? 'bg-amber-50 text-amber-600'
        : status === 'cancelled' || status === 'expired'
          ? 'bg-[#fef2f2] text-red-600'
          : 'bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]';
  return <span className={`text-xs px-2 py-0.5 rounded-full ${tone}`}>{status}</span>;
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="bg-white border border-[hsl(var(--border))] rounded-xl p-4">
      <p className="text-xs text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-1">{label}</p>
      <div className="text-xl font-semibold text-[hsl(var(--foreground))]">{value}</div>
    </div>
  );
}

export default function SuiteDetailPage() {
  const router = useRouter();
  const params = useParams<{ key: string }>();
  const key = params?.key ?? '';

  const [suite, setSuite] = useState<SuiteDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sessionRes = await fetch('/api/session');
      const session = await sessionRes.json();
      if (!session.user) {
        router.push('/login');
        return;
      }
      setUser(session.user);

      // One endpoint serves all twelve suites; the payload is a few hundred rows
      // at most, so filtering here avoids a second route reading the same tables.
      const res = await fetch('/api/admin/suites');
      if (res.status === 401 || res.status === 403) {
        router.push('/login');
        return;
      }
      if (!res.ok) {
        setError('Could not load this suite.');
        return;
      }
      const payload = await res.json();
      const match = (payload.suites ?? []).find((s: SuiteDetail) => s.key === key);
      if (!match) {
        setError(`No suite named "${key}" in the catalogue.`);
        return;
      }
      setSuite(match);
    } catch {
      setError('Could not reach the server.');
    } finally {
      setLoading(false);
    }
  }, [router, key]);

  useEffect(() => {
    load();
  }, [load]);

  const corePages = suite?.pages.filter(p => p.tier !== 'advanced') ?? [];
  const advancedPages = suite?.pages.filter(p => p.tier === 'advanced') ?? [];

  const renderPages = (rows: PageRow[]) => (
    <div className="bg-white border border-[hsl(var(--border))] rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]">
        <thead>
          <tr className="border-b border-[hsl(var(--border))] text-left text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
            <th className="py-3 px-4 font-semibold">Page</th>
            <th className="py-3 px-4 font-semibold">Route</th>
            <th className="py-3 px-4 font-semibold text-right">Sold</th>
            <th className="py-3 px-4 font-semibold text-right">Awaiting payment</th>
            <th className="py-3 px-4 font-semibold text-right">Monthly</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.href} className="border-b border-[hsl(var(--muted))] last:border-0 hover:bg-[hsl(var(--secondary))]">
              <td className="py-3 px-4 text-[hsl(var(--foreground))]">{row.label}</td>
              <td className="py-3 px-4 font-mono text-xs text-violet-600">{row.href}</td>
              <td className="py-3 px-4 text-right text-[hsl(var(--foreground))]">{row.active}</td>
              <td className="py-3 px-4 text-right text-[hsl(var(--muted-foreground))]">
                {row.pending || '-'}
              </td>
              <td className="py-3 px-4 text-right whitespace-nowrap">
                {row.mrr.INR || row.mrr.USD ? (
                  <span className="text-[hsl(var(--foreground))]">
                    {row.mrr.INR > 0 && money(row.mrr.INR, 'INR')}
                    {row.mrr.INR > 0 && row.mrr.USD > 0 && ' + '}
                    {row.mrr.USD > 0 && money(row.mrr.USD, 'USD')}
                  </span>
                ) : (
                  <span className="text-[hsl(var(--muted-foreground))]">-</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[hsl(var(--background))]">
      <Sidebar
        user={user}
        pendingCount={0}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <div className="lg:ml-64">
        <TopBar
          user={user}
          title={suite?.shortTitle ?? 'Suite'}
          subtitle="Suites"
          onMenuToggle={() => setSidebarOpen(true)}
        />
        <main className="p-4 sm:p-6 max-w-[1700px]">
          <Link
            href="/dashboard/suites"
            className="inline-flex items-center gap-2 text-sm text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            All suites
          </Link>

          {error && (
            <div className="bg-white border border-red-200 rounded-xl p-4 mb-4">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          {loading && !suite && (
            <div className="bg-white border border-[hsl(var(--border))] rounded-xl p-10 text-center text-sm text-[hsl(var(--muted-foreground))]">
              Loading...
            </div>
          )}

          {suite && (
            <>
              <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
                <div className="flex items-start gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-[hsl(var(--secondary))] border border-[hsl(var(--border))] flex items-center justify-center shrink-0">
                    <SuiteIcon suiteKey={suite.key} className="w-6 h-6 text-violet-600" />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-2xl sm:text-3xl font-bold text-[hsl(var(--foreground))] mb-1 break-words">{suite.title}</h1>
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">{suite.tagline}</p>
                  </div>
                </div>
                <button
                  onClick={load}
                  className="btn btn-secondary"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-8">
                <Stat label="Companies" value={suite.companies} />
                <Stat label="Active" value={suite.active} />
                <Stat label="Seats" value={suite.seats} />
                <Stat label="Awaiting payment" value={suite.pending} />
                <Stat label="Cancelled / expired" value={suite.cancelled} />
                <Stat
                  label="Renew in 7 days"
                  value={suite.renewalsSoon}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-8">
                <div className="bg-white border border-[hsl(var(--border))] rounded-xl p-4">
                  <p className="text-xs text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-1">
                    Monthly from active plans
                  </p>
                  <p className="text-xl font-semibold text-[hsl(var(--foreground))]">
                    {suite.mrr.INR > 0 && money(suite.mrr.INR, 'INR')}
                    {suite.mrr.INR > 0 && suite.mrr.USD > 0 && '  +  '}
                    {suite.mrr.USD > 0 && money(suite.mrr.USD, 'USD')}
                    {!suite.mrr.INR && !suite.mrr.USD && (
                      <span className="text-sm font-normal text-[hsl(var(--muted-foreground))]">Nothing billed</span>
                    )}
                  </p>
                  <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                    Rupees and dollars are listed apart and never added - no exchange rate exists in
                    this system.
                  </p>
                </div>
                <div className="bg-white border border-[hsl(var(--border))] rounded-xl p-4">
                  <p className="text-xs text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-1">
                    Catalogue list price
                  </p>
                  <p className="text-xl font-semibold text-[hsl(var(--foreground))]">
                    {money(suite.priceInr, 'INR')} / {money(suite.priceUsd, 'USD')} per seat, monthly
                  </p>
                  <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                    {suite.openToCompanies} of the companies on the platform can open this suite today.
                  </p>
                </div>
              </div>

              <h2 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-3">Companies on this suite</h2>
              <div className="bg-white border border-[hsl(var(--border))] rounded-xl overflow-hidden mb-8">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[860px]">
                    <thead>
                      <tr className="border-b border-[hsl(var(--border))] text-left text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                        <th className="py-3 px-4 font-semibold">Company</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold text-right">Seats</th>
                        <th className="py-3 px-4 font-semibold text-right">Charged</th>
                        <th className="py-3 px-4 font-semibold text-right">Monthly</th>
                        <th className="py-3 px-4 font-semibold">Cycle</th>
                        <th className="py-3 px-4 font-semibold text-right">Renews / ended</th>
                      </tr>
                    </thead>
                    <tbody>
                      {suite.holders.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-sm text-[hsl(var(--muted-foreground))]">
                            Nobody has bought this suite yet.
                          </td>
                        </tr>
                      )}
                      {suite.holders.map(h => (
                        <tr
                          key={`${h.companyId}-${h.status}`}
                          className="border-b border-[hsl(var(--muted))] last:border-0 hover:bg-[hsl(var(--secondary))]"
                        >
                          <td className="py-3 px-4">
                            <Link
                              href={`/dashboard/companies/${h.companyId}`}
                              className="text-[hsl(var(--foreground))] hover:text-violet-600"
                            >
                              {h.companyName}
                            </Link>
                          </td>
                          <td className="py-3 px-4">
                            <StatusPill status={h.status} />
                          </td>
                          <td className="py-3 px-4 text-right text-[hsl(var(--muted-foreground))]">
                            {h.seats}
                          </td>
                          <td className="py-3 px-4 text-right text-[hsl(var(--foreground))] whitespace-nowrap">
                            {money(h.chargedMinor, h.currency === 'USD' ? 'USD' : 'INR')}
                          </td>
                          <td className="py-3 px-4 text-right text-[hsl(var(--muted-foreground))] whitespace-nowrap">
                            {h.monthlyMinor
                              ? money(h.monthlyMinor, h.currency === 'USD' ? 'USD' : 'INR')
                              : '-'}
                          </td>
                          <td className="py-3 px-4 text-[hsl(var(--muted-foreground))]">
                            {h.billingCycle}
                          </td>
                          <td className="py-3 px-4 text-right text-[hsl(var(--muted-foreground))] whitespace-nowrap">
                            {date(h.periodEnd)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <h2 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-3">
                Pages inside {suite.shortTitle}
              </h2>
              <p className="text-xs text-[hsl(var(--muted-foreground))] mb-3">
                &ldquo;Sold&rdquo; is the number of companies that bought this page on its own,
                separately from the whole suite. A zero means nobody bought that page alone - most
                customers unlock a suite as a whole, which leaves every page inside it open.
              </p>
              {renderPages(corePages)}

              {advancedPages.length > 0 && (
                <>
                  <h3 className="text-sm font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider my-3">
                    Advanced
                  </h3>
                  {renderPages(advancedPages)}
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
