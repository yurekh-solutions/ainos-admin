'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  IndianRupee, TrendingUp, Coins, AlertTriangle,
  Repeat, Building2, ArrowUpRight, Receipt,
} from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';

interface Money {
  INR: number;
  USD: number;
}

interface RevenueData {
  generatedAt: string;
  mrr: Money;
  collected: { thisMonth: Money; allTime: Money };
  counts: {
    approvedCompanies: number;
    activeWorkspaces: number;
    activeTools: number;
    activeLegacyPlans: number;
    purchasesPaid: number;
    pendingPurchases: number;
    lapsed: number;
  };
  creditsOutstanding: number;
  workspaceBreakdown: Array<{
    verticalKey: string;
    label: string;
    subs: number;
    seats: number;
    mrr: Money;
  }>;
  renewals: Array<{
    kind: 'workspace' | 'tool';
    companyId: string;
    companyName: string;
    label: string;
    subscriptionId: string;
    periodEnd: string;
    currency: 'INR' | 'USD';
    priceMinor: number;
  }>;
  unpaid: Array<{
    companyId: string;
    companyName: string;
    approvedSince: string;
    aLaCarteEnabled: boolean;
  }>;
  recentPurchases: Array<{
    id: string;
    companyId: string;
    companyName: string;
    credits: number;
    amountMinor: number;
    currency: 'INR' | 'USD';
    status: string;
    paidAt: string | null;
  }>;
}

/**
 * Amounts arrive in minor units (paise / cents) and are never converted between
 * currencies here either - the two buckets are shown side by side because the
 * rupee price points and the dollar price points are set independently.
 */
function formatMoney(amount: Money): string {
  const parts: string[] = [];
  if (amount.INR > 0) parts.push(formatOne(amount.INR, 'INR'));
  if (amount.USD > 0) parts.push(formatOne(amount.USD, 'USD'));
  if (parts.length === 0) return formatOne(0, 'INR');
  return parts.join(' + ');
}

function formatOne(minor: number, currency: 'INR' | 'USD'): string {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
  });
}

function Metric({
  label,
  value,
  sub,
  icon,
  tone = 'default',
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  tone?: 'default' | 'warn';
}) {
  return (
    <div className="bg-[#12121a] border border-[#2a2a35] rounded-xl p-5">
      <div className="flex items-start justify-between mb-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
          {label}
        </p>
        <span className={tone === 'warn' ? 'text-amber-400' : 'text-purple-400'}>{icon}</span>
      </div>
      <p className="text-2xl font-bold text-white leading-tight">{value}</p>
      {sub && (
        <p className={`text-xs mt-1.5 ${tone === 'warn' ? 'text-amber-400/80' : 'text-[hsl(var(--muted-foreground))]'}`}>
          {sub}
        </p>
      )}
    </div>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-8">
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-white uppercase tracking-wider">{title}</h2>
        {hint && <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">{hint}</p>}
      </div>
      <div className="bg-[#12121a] border border-[#2a2a35] rounded-xl overflow-hidden">
        {children}
      </div>
    </section>
  );
}

export default function RevenuePage() {
  const router = useRouter();
  const [data, setData] = useState<RevenueData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const sessionRes = await fetch('/api/session');
      const session = await sessionRes.json();
      if (!session.user) {
        router.push('/login');
        return;
      }
      setUser(session.user);

      const res = await fetch('/api/admin/revenue');
      if (res.status === 401 || res.status === 403) {
        router.push('/login');
        return;
      }
      if (!res.ok) {
        setError('Could not load revenue. The database query failed.');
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

  const body = () => {
    if (loading) {
      return (
        <div className="flex items-center justify-center py-24">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-purple-500" />
            <p className="mt-4 text-sm text-[hsl(var(--muted-foreground))]">Reading the ledger...</p>
          </div>
        </div>
      );
    }

    if (error || !data) {
      return (
        <div className="bg-[#12121a] border border-red-900/40 rounded-xl p-6">
          <p className="text-sm text-red-400">{error ?? 'No data.'}</p>
          <button
            onClick={load}
            className="mt-4 px-4 py-2 bg-purple-600 rounded-lg text-sm text-white hover:bg-purple-700"
          >
            Try again
          </button>
        </div>
      );
    }

    return (
      <>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
          <Metric
            label="Monthly recurring"
            value={formatMoney(data.mrr)}
            sub={`${data.counts.activeWorkspaces} workspace · ${data.counts.activeTools} tool subscriptions`}
            icon={<TrendingUp className="w-5 h-5" />}
          />
          <Metric
            label="Collected this month"
            value={formatMoney(data.collected.thisMonth)}
            sub={`${formatMoney(data.collected.allTime)} since launch`}
            icon={<IndianRupee className="w-5 h-5" />}
          />
          <Metric
            label="Credits outstanding"
            value={data.creditsOutstanding.toLocaleString('en-IN')}
            sub="Owed work you have already been paid for"
            icon={<Coins className="w-5 h-5" />}
          />
          <Metric
            label="Approved, not paying"
            value={String(data.unpaid.length)}
            sub={`of ${data.counts.approvedCompanies} approved companies`}
            icon={<AlertTriangle className="w-5 h-5" />}
            tone={data.unpaid.length > 0 ? 'warn' : 'default'}
          />
        </div>

        {(data.counts.lapsed > 0 || data.counts.pendingPurchases > 0) && (
          <div className="mb-8 border border-amber-900/40 bg-amber-950/20 rounded-xl p-4">
            <p className="text-sm text-amber-300 font-medium">Needs a look</p>
            {data.counts.lapsed > 0 && (
              <p className="text-xs text-amber-200/80 mt-1">
                {data.counts.lapsed} subscription{data.counts.lapsed === 1 ? '' : 's'} still
                marked active whose paid period has passed. Access is open, money is not coming.
              </p>
            )}
            {data.counts.pendingPurchases > 0 && (
              <p className="text-xs text-amber-200/80 mt-1">
                {data.counts.pendingPurchases} credit top-up
                {data.counts.pendingPurchases === 1 ? '' : 's'} created but never paid - abandoned
                checkouts, and deliberately excluded from revenue.
              </p>
            )}
          </div>
        )}

        <Section
          title="Revenue by workspace"
          hint="Only active rows count. Annual plans are normalised to one month (10 months charged, not 12)."
        >
          {data.workspaceBreakdown.length === 0 ? (
            <p className="p-6 text-sm text-[hsl(var(--muted-foreground))]">
              No active workspace subscriptions yet.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#2a2a35] text-left text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                  <th className="py-3 px-5 font-semibold">Workspace</th>
                  <th className="py-3 px-5 font-semibold">Plan key</th>
                  <th className="py-3 px-5 font-semibold text-right">Customers</th>
                  <th className="py-3 px-5 font-semibold text-right">Seats</th>
                  <th className="py-3 px-5 font-semibold text-right">Per month</th>
                </tr>
              </thead>
              <tbody>
                {data.workspaceBreakdown.map((row) => (
                  <tr key={row.verticalKey} className="border-b border-[#1e1e28] last:border-0">
                    <td className="py-3 px-5 text-white">{row.label}</td>
                    <td className="py-3 px-5 font-mono text-xs text-purple-400">{row.verticalKey}</td>
                    <td className="py-3 px-5 text-right text-white">{row.subs}</td>
                    <td className="py-3 px-5 text-right text-[hsl(var(--muted-foreground))]">{row.seats}</td>
                    <td className="py-3 px-5 text-right text-white font-medium">{formatMoney(row.mrr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>

        <Section
          title="Renewals in the next 7 days"
          hint="Paid periods ending soon. These are the customers who lapse silently if nothing renews."
        >
          {data.renewals.length === 0 ? (
            <p className="p-6 text-sm text-[hsl(var(--muted-foreground))]">
              Nothing renews this week.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#2a2a35] text-left text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                  <th className="py-3 px-5 font-semibold">Company</th>
                  <th className="py-3 px-5 font-semibold">What</th>
                  <th className="py-3 px-5 font-semibold">Type</th>
                  <th className="py-3 px-5 font-semibold text-right">Amount</th>
                  <th className="py-3 px-5 font-semibold text-right">Ends</th>
                </tr>
              </thead>
              <tbody>
                {data.renewals.map((row) => (
                  <tr key={row.subscriptionId} className="border-b border-[#1e1e28] last:border-0">
                    <td className="py-3 px-5">
                      <Link
                        href={`/dashboard/companies/${row.companyId}`}
                        className="text-white hover:text-purple-400"
                      >
                        {row.companyName}
                      </Link>
                    </td>
                    <td className="py-3 px-5 text-[hsl(var(--muted-foreground))]">{row.label}</td>
                    <td className="py-3 px-5 text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                      {row.kind}
                    </td>
                    <td className="py-3 px-5 text-right text-white">
                      {formatOne(row.priceMinor, row.currency)}
                    </td>
                    <td className="py-3 px-5 text-right text-amber-400">{formatDate(row.periodEnd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>

        <Section
          title="Approved but never paid"
          hint="Onboarding is complete and nothing is rented. This is the sales list, not a bug."
        >
          {data.unpaid.length === 0 ? (
            <p className="p-6 text-sm text-[hsl(var(--muted-foreground))]">
              Every approved company has at least one active subscription.
            </p>
          ) : (
            <div className="divide-y divide-[#1e1e28]">
              {data.unpaid.map((row) => (
                <div key={row.companyId} className="flex items-center justify-between px-5 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Building2 className="w-4 h-4 text-[hsl(var(--muted-foreground))] flex-shrink-0" />
                    <div className="min-w-0">
                      <Link
                        href={`/dashboard/companies/${row.companyId}`}
                        className="text-sm text-white hover:text-purple-400 truncate block"
                      >
                        {row.companyName}
                      </Link>
                      <p className="text-xs text-[hsl(var(--muted-foreground))]">
                        Approved {formatDate(row.approvedSince)}
                        {row.aLaCarteEnabled ? ' · pays per workspace' : ' · legacy: everything open'}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/dashboard/companies/${row.companyId}`}
                    className="flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 flex-shrink-0"
                  >
                    Open <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section title="Recent credit top-ups" hint="The row is written before payment, so check the status.">
          {data.recentPurchases.length === 0 ? (
            <p className="p-6 text-sm text-[hsl(var(--muted-foreground))]">No credit purchases yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#2a2a35] text-left text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                  <th className="py-3 px-5 font-semibold">Company</th>
                  <th className="py-3 px-5 font-semibold text-right">Credits</th>
                  <th className="py-3 px-5 font-semibold text-right">Amount</th>
                  <th className="py-3 px-5 font-semibold">Status</th>
                  <th className="py-3 px-5 font-semibold text-right">Settled</th>
                </tr>
              </thead>
              <tbody>
                {data.recentPurchases.map((row) => (
                  <tr key={row.id} className="border-b border-[#1e1e28] last:border-0">
                    <td className="py-3 px-5">
                      <Link
                        href={`/dashboard/companies/${row.companyId}`}
                        className="text-white hover:text-purple-400"
                      >
                        {row.companyName}
                      </Link>
                    </td>
                    <td className="py-3 px-5 text-right text-white">
                      {row.credits.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-5 text-right text-white">
                      {formatOne(row.amountMinor, row.currency)}
                    </td>
                    <td className="py-3 px-5">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full ${
                          row.status === 'paid'
                            ? 'bg-emerald-900/30 text-emerald-400'
                            : 'bg-[#1e1e28] text-[hsl(var(--muted-foreground))]'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right text-[hsl(var(--muted-foreground))]">
                      {row.paidAt ? formatDate(row.paidAt) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>

        <p className="text-xs text-[hsl(var(--muted-foreground))] flex items-center gap-2">
          <Receipt className="w-3.5 h-3.5" />
          Read from workspace_subscriptions, tool_subscriptions, credit_purchases and credit_balances.
          Calculated {new Date(data.generatedAt).toLocaleTimeString('en-IN')}.
        </p>
      </>
    );
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f]">
      <Sidebar
        user={user}
        pendingCount={0}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <div className="lg:ml-64">
        <TopBar
          user={user}
          title="Revenue"
          subtitle="Platform"
          onMenuToggle={() => setSidebarOpen(true)}
        />
        <main className="p-6 max-w-[1600px]">
          <div className="mb-8">
            <p className="text-xs font-semibold text-purple-400 uppercase tracking-wider mb-2">
              Who pays, and how much
            </p>
            <h1 className="text-3xl font-bold text-white mb-2">Revenue</h1>
            <p className="text-sm text-[hsl(var(--muted-foreground))] max-w-2xl">
              A company pays for rooms (workspace subscriptions) and for electricity (credits).
              Rupee and dollar amounts are kept apart on purpose - the two price menus are set
              independently, so there is no rate to convert between them.
            </p>
          </div>
          {body()}
        </main>
      </div>
    </div>
  );
}
