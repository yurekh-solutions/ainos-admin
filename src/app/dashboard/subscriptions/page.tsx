'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, Copy, Check, Filter, RefreshCw } from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';

interface Row {
  id: string;
  kind: 'workspace' | 'tool' | 'plan';
  companyId: string;
  companyName: string;
  planKey: string;
  planLabel: string;
  seats: number | null;
  priceMinor: number;
  currency: 'INR' | 'USD';
  billingCycle: string;
  status: string;
  currentPeriodEnd: string | null;
  orderId: string | null;
  paymentId: string | null;
}

interface Payload {
  rows: Row[];
  counts: { total: number; active: number; workspace: number; tool: number; plan: number };
}

const KINDS: Array<'all' | 'workspace' | 'tool' | 'plan'> = ['all', 'workspace', 'tool', 'plan'];

function money(minor: number, currency: 'INR' | 'USD'): string {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

function date(iso: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
  });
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

/** A UUID is unreadable at full length and un-useful truncated without a way to
 *  copy it, so every identifier is short, monospace, and click-to-copy. */
function IdCell({ value, label }: { value: string | null; label: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="text-xs text-[hsl(var(--muted-foreground))]">-</span>;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* clipboard blocked - the full value is still in the title tooltip */
    }
  };

  return (
    <button
      onClick={copy}
      title={`${label}: ${value}`}
      className="group flex items-center gap-1.5 font-mono text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
    >
      <span>{value.slice(0, 8)}</span>
      {copied ? (
        <Check className="w-3 h-3 text-emerald-700" />
      ) : (
        <Copy className="w-3 h-3 opacity-0 group-hover:opacity-100" />
      )}
    </button>
  );
}

export default function SubscriptionsPage() {
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<'all' | 'workspace' | 'tool' | 'plan'>('all');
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

      const res = await fetch('/api/admin/subscriptions');
      if (res.status === 401 || res.status === 403) {
        router.push('/login');
        return;
      }
      if (!res.ok) {
        setError('Could not load subscriptions.');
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

  const rows = useMemo(() => {
    if (!data) return [];
    const needle = query.trim().toLowerCase();
    return data.rows.filter((row) => {
      if (kind !== 'all' && row.kind !== kind) return false;
      if (!needle) return true;
      return (
        row.companyName.toLowerCase().includes(needle) ||
        row.planKey.toLowerCase().includes(needle) ||
        row.planLabel.toLowerCase().includes(needle) ||
        row.id.toLowerCase().includes(needle) ||
        (row.orderId ?? '').toLowerCase().includes(needle) ||
        (row.paymentId ?? '').toLowerCase().includes(needle)
      );
    });
  }, [data, query, kind]);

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
          title="Subscriptions"
          subtitle="Platform"
          onMenuToggle={() => setSidebarOpen(true)}
        />
        <main className="p-4 sm:p-6 max-w-[1700px]">
          <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-violet-600 uppercase tracking-wider mb-2">
                Plan, subscription, order, payment
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-[hsl(var(--foreground))] mb-2">Subscriptions</h1>
              <p className="text-sm text-[hsl(var(--muted-foreground))] max-w-2xl">
                Every row from all three ledgers. The plan key is what the product gates on, the
                subscription ID is our record, and the order and payment IDs are the only values a
                payment gateway will recognise.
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

          <div className="flex flex-wrap items-center gap-3 mb-4">
            <div className="relative flex-1 min-w-0 sm:min-w-[240px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search company, plan key, or any ID"
                className="w-full pl-10 pr-3 py-2 bg-white border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-[#5b21b6]/40 focus:border-[#5b21b6]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Filter className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
              {KINDS.map((k) => (
                <button
                  key={k}
                  onClick={() => setKind(k)}
                  className={`px-3 py-1.5 text-xs rounded-lg border capitalize ${
                    kind === k
                      ? 'bg-violet-100 border-violet-200 text-violet-600'
                      : 'bg-white border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          {data && (
            <p className="text-xs text-[hsl(var(--muted-foreground))] mb-3">
              {data.counts.total} rows · {data.counts.active} active · {data.counts.workspace}{' '}
              workspace · {data.counts.tool} tool · {data.counts.plan} legacy plan
            </p>
          )}

          {error && (
            <div className="bg-white border border-red-200 rounded-xl p-4 mb-4">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          <div className="bg-white border border-[hsl(var(--border))] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[1150px]">
                <thead>
                  <tr className="border-b border-[hsl(var(--border))] text-left text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                    <th className="py-3 px-4 font-semibold">Company</th>
                    <th className="py-3 px-4 font-semibold">Kind</th>
                    <th className="py-3 px-4 font-semibold">Plan</th>
                    <th className="py-3 px-4 font-semibold">Subscription ID</th>
                    <th className="py-3 px-4 font-semibold text-right">Seats</th>
                    <th className="py-3 px-4 font-semibold text-right">Amount</th>
                    <th className="py-3 px-4 font-semibold">Cycle</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Ends</th>
                    <th className="py-3 px-4 font-semibold">Order ID</th>
                    <th className="py-3 px-4 font-semibold">Payment ID</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && rows.length === 0 && (
                    <tr>
                      <td colSpan={11} className="py-10 text-center text-sm text-[hsl(var(--muted-foreground))]">
                        Loading...
                      </td>
                    </tr>
                  )}
                  {!loading && rows.length === 0 && (
                    <tr>
                      <td colSpan={11} className="py-10 text-center text-sm text-[hsl(var(--muted-foreground))]">
                        No subscriptions match. Nothing has been sold yet, or the filter is too narrow.
                      </td>
                    </tr>
                  )}
                  {rows.map((row) => (
                    <tr key={`${row.kind}-${row.id}`} className="border-b border-[hsl(var(--muted))] last:border-0 hover:bg-[hsl(var(--secondary))]">
                      <td className="py-3 px-4">
                        <Link
                          href={`/dashboard/companies/${row.companyId}`}
                          className="text-[hsl(var(--foreground))] hover:text-violet-600"
                        >
                          {row.companyName}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                        {row.kind}
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-[hsl(var(--foreground))]">{row.planLabel}</span>
                        <span className="block font-mono text-xs text-violet-600">{row.planKey}</span>
                      </td>
                      <td className="py-3 px-4">
                        <IdCell value={row.id} label="Subscription ID" />
                      </td>
                      <td className="py-3 px-4 text-right text-[hsl(var(--muted-foreground))]">
                        {row.seats ?? '-'}
                      </td>
                      <td className="py-3 px-4 text-right text-[hsl(var(--foreground))] whitespace-nowrap">
                        {money(row.priceMinor, row.currency)}
                      </td>
                      <td className="py-3 px-4 text-[hsl(var(--muted-foreground))]">{row.billingCycle}</td>
                      <td className="py-3 px-4">
                        <StatusPill status={row.status} />
                      </td>
                      <td className="py-3 px-4 text-right text-[hsl(var(--muted-foreground))] whitespace-nowrap">
                        {date(row.currentPeriodEnd)}
                      </td>
                      <td className="py-3 px-4">
                        <IdCell value={row.orderId} label="Gateway order ID" />
                      </td>
                      <td className="py-3 px-4">
                        <IdCell value={row.paymentId} label="Gateway payment ID" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="text-xs text-[hsl(var(--muted-foreground))] mt-4">
            Legacy plan rows have no gateway order ID - that ledger predates the order-first flow,
            so only the payment reference exists. It is shown as a dash rather than guessed.
          </p>
        </main>
      </div>
    </div>
  );
}
