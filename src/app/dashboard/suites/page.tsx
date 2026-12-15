'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { RefreshCw, ArrowRight, AlertTriangle } from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import SuiteIcon from '@/components/SuiteIcon';

interface Money {
  INR: number;
  USD: number;
}

interface SuiteRow {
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
}

interface Payload {
  generatedAt: string;
  totals: { companies: number; activeWorkspaceSubs: number; toolSubs: number };
  suites: SuiteRow[];
  unattributed: {
    workspaceKeys: Array<{ key: string; count: number }>;
    toolHrefs: Array<{ href: string; count: number }>;
  };
}

/** Minor units to a rounded display amount in its own currency. */
function money(minor: number, currency: 'INR' | 'USD'): string {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

/**
 * Rupee and dollar earnings are always printed side by side and never added.
 * There is no exchange rate anywhere in this system - Indian customers are
 * charged rupee price points and everyone else dollar price points chosen for
 * their market - so a single "total" figure would be a fabricated number.
 */
function MrrPair({ mrr }: { mrr: Money }) {
  if (!mrr.INR && !mrr.USD) {
    return <span className="text-xs text-[hsl(var(--muted-foreground))]">Nothing billed</span>;
  }
  return (
    <span className="flex items-center gap-2 text-sm text-[hsl(var(--foreground))] whitespace-nowrap">
      {mrr.INR > 0 && <span>{money(mrr.INR, 'INR')}</span>}
      {mrr.USD > 0 && <span>{money(mrr.USD, 'USD')}</span>}
    </span>
  );
}

export default function SuitesPage() {
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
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

      const res = await fetch('/api/admin/suites');
      if (res.status === 401 || res.status === 403) {
        router.push('/login');
        return;
      }
      if (!res.ok) {
        setError('Could not load suites.');
        return;
      }
      setData(await res.json());
    } catch {
      setError('Could not reach the server.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  const suites = data?.suites ?? [];
  const sold = suites.filter(s => s.active > 0).length;
  const strays =
    (data?.unattributed.workspaceKeys.length ?? 0) + (data?.unattributed.toolHrefs.length ?? 0);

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
          title="Suites"
          subtitle="Platform"
          onMenuToggle={() => setSidebarOpen(true)}
        />
        <main className="p-4 sm:p-6 max-w-[1700px]">
          <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-violet-600 uppercase tracking-wider mb-2">
                Suite, then the pages inside it
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-[hsl(var(--foreground))] mb-2">Suites</h1>
              <p className="text-sm text-[hsl(var(--muted-foreground))] max-w-2xl">
                The same twelve workspaces your customers see, with who bought each one, how many
                seats, and what it earns. Open a suite to see the pages inside it.
              </p>
            </div>
            <button
              onClick={load}
              className="btn btn-secondary"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {data && (
            <p className="text-xs text-[hsl(var(--muted-foreground))] mb-4">
              {data.suites.length} suites · {sold} with a paid plan ·{' '}
              {data.totals.activeWorkspaceSubs} active workspace subscriptions ·{' '}
              {data.totals.companies} companies
            </p>
          )}

          {strays > 0 && (
            <div className="bg-white border border-amber-200 rounded-xl p-4 mb-4">
              <p className="text-sm text-amber-600 flex items-center gap-2 mb-1">
                <AlertTriangle className="w-4 h-4" />
                {strays} value{strays === 1 ? '' : 's'} in the database match no known suite
              </p>
              <p className="text-xs text-[hsl(var(--muted-foreground))]">
                {[
                  ...data!.unattributed.workspaceKeys.map(x => `workspace "${x.key}" (${x.count})`),
                  ...data!.unattributed.toolHrefs.map(x => `page "${x.href}" (${x.count})`),
                ].join(', ')}
              </p>
              <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                These are left out of the cards below rather than guessed into the nearest suite.
              </p>
            </div>
          )}

          {error && (
            <div className="bg-white border border-red-200 rounded-xl p-4 mb-4">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          {loading && !data && (
            <div className="bg-white border border-[hsl(var(--border))] rounded-xl p-10 text-center text-sm text-[hsl(var(--muted-foreground))]">
              Loading...
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {suites.map(suite => (
              <Link
                key={suite.key}
                href={`/dashboard/suites/${suite.key}`}
                className="bg-white border border-[hsl(var(--border))] rounded-xl p-5 hover:border-violet-200 transition-colors group"
              >
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-[hsl(var(--secondary))] border border-[hsl(var(--border))] flex items-center justify-center shrink-0">
                    <SuiteIcon suiteKey={suite.key} className="w-5 h-5 text-violet-600" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-[hsl(var(--foreground))] truncate">{suite.title}</h2>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">
                      {suite.tagline}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mb-4">
                  <div>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Companies</p>
                    <p className="text-lg font-semibold text-[hsl(var(--foreground))]">{suite.companies}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Active</p>
                    <p className="text-lg font-semibold text-[hsl(var(--foreground))]">{suite.active}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] uppercase tracking-wider">Seats</p>
                    <p className="text-lg font-semibold text-[hsl(var(--foreground))]">{suite.seats}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-end justify-between gap-3 pt-3 border-t border-[hsl(var(--muted))]">
                  <div className="min-w-0">
                    <p className="text-xs text-[hsl(var(--muted-foreground))] mb-0.5">Monthly, from paid plans</p>
                    <MrrPair mrr={suite.mrr} />
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs text-[hsl(var(--muted-foreground))]">List price</p>
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">
                      {money(suite.priceInr, 'INR')}/seat
                    </p>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-2 mt-4 pt-3 border-t border-[hsl(var(--muted))]">
                  <p className="text-xs text-[hsl(var(--muted-foreground))]">
                    {suite.pageCount} pages
                    {suite.pending > 0 && ` · ${suite.pending} awaiting payment`}
                    {suite.renewalsSoon > 0 && ` · ${suite.renewalsSoon} renew this week`}
                  </p>
                  <ArrowRight className="w-4 h-4 text-[hsl(var(--muted-foreground))] group-hover:text-violet-600 transition-colors" />
                </div>
              </Link>
            ))}
          </div>

          {!loading && suites.length === 0 && (
            <div className="bg-white border border-[hsl(var(--border))] rounded-xl p-10 text-center text-sm text-[hsl(var(--muted-foreground))]">
              No suites returned.
            </div>
          )}

          <p className="text-xs text-[hsl(var(--muted-foreground))] mt-6 max-w-3xl">
            &ldquo;Companies&rdquo; counts companies that have ever bought the suite; &ldquo;Active&rdquo;
            counts those whose payment is live right now. Cancelled and expired rows stay visible on
            the suite page so a drop-off is never hidden by a total.
          </p>
        </main>
      </div>
    </div>
  );
}
