'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft, Building2, Copy, Check, Coins, Users, Activity,
  FileText, ShieldCheck, AlertTriangle, CreditCard,
} from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';

interface Company {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  pincode: string | null;
  currency: string | null;
  gstNumber: string | null;
  gstStatus: string | null;
  taxId: string | null;
  companyType: string | null;
  createdAt: string;
  onboardingStatus: string;
  onboardingSubmittedAt: string | null;
  onboardingReviewedAt: string | null;
  onboardingRejectionReason: string | null;
  aLaCarteEnabled: boolean;
  enabledVerticals: string[];
  subscriptionStatus: string;
  subscriptionEndsAt: string | null;
  autoBlog: number;
  invoiceGen: number;
  crmAccess: number;
  inventoryMgmt: number;
  hrPayroll: number;
  emailMarketing: number;
  aiAssistant: number;
  websiteGen: number;
  creditBalance: { balance: number; updatedAt: string } | null;
  creditTransactions: Array<{
    id: string; type: string; amount: number; balanceAfter: number;
    description: string | null; createdAt: string;
  }>;
  creditPurchases: Array<{
    id: string; orderId: string; paymentId: string | null; credits: number;
    amountMinor: number; currency: string; status: string; paidAt: string | null; createdAt: string;
  }>;
  workspaceSubscriptions: Array<{
    id: string; verticalKey: string; label: string; seats: number; priceMinor: number;
    currency: string; billingCycle: string; status: string; currentPeriodEnd: string | null;
    orderId: string | null; paymentId: string | null;
  }>;
  toolSubscriptions: Array<{
    id: string; capabilityKey: string; label: string; edition: number; priceMinor: number;
    currency: string; billingCycle: string; status: string; currentPeriodEnd: string | null;
    orderId: string | null; paymentId: string | null;
  }>;
  subscriptions: Array<{
    id: string; plan: string | null; planName: string | null; amount: number | null;
    currency: string; billingCycle: string | null; status: string;
    currentPeriodEnd: string | null; paymentId: string | null;
  }>;
  users: Array<{
    id: string; name: string; email: string; role: string; isAdmin: boolean;
    emailVerifiedAt: string | null; createdAt: string;
  }>;
  documents: Array<{
    id: string; name: string; type: string | null; category: string | null;
    verificationStatus: string | null; createdAt: string;
  }>;
  _count: Record<string, number>;
}

function money(minor: number, currency: string): string {
  const cur = currency?.toUpperCase() === 'USD' ? 'USD' : 'INR';
  return new Intl.NumberFormat(cur === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency', currency: cur, maximumFractionDigits: 0,
  }).format(minor / 100);
}

function date(iso: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function Copyable({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch { /* clipboard blocked */ }
  };
  return (
    <button onClick={copy} title={value} className="flex items-center gap-2 font-mono text-xs text-[hsl(var(--muted-foreground))] hover:text-white">
      <span>{value}</span>
      {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
    </button>
  );
}

function Pill({ text, tone }: { text: string; tone: 'good' | 'warn' | 'bad' | 'muted' }) {
  const map = {
    good: 'bg-emerald-900/30 text-emerald-400',
    warn: 'bg-amber-900/30 text-amber-400',
    bad: 'bg-[#241a1a] text-red-400/80',
    muted: 'bg-[#1e1e28] text-[hsl(var(--muted-foreground))]',
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full ${map[tone]}`}>{text}</span>;
}

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="bg-[#12121a] border border-[#2a2a35] rounded-xl overflow-hidden mb-6">
      <div className="px-5 py-3 border-b border-[#2a2a35]">
        <h2 className="text-sm font-semibold text-white uppercase tracking-wider">{title}</h2>
        {hint && <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))] mb-1">{label}</p>
      <p className="text-sm text-white break-words">{value || '-'}</p>
    </div>
  );
}

const USAGE_LABELS: Record<string, string> = {
  invoices: 'Invoices', contacts: 'Contacts', leads: 'Leads', customers: 'Customers',
  deals: 'Deals', products: 'Products', projects: 'Projects', tasks: 'Tasks',
  employees: 'Employees', quotes: 'Quotes', expenses: 'Expenses',
  paymentLinks: 'Payment links', toolRuns: 'AI tool runs',
};

export default function CompanyDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params?.id as string;

  const [company, setCompany] = useState<Company | null>(null);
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
      if (!session.user) { router.push('/login'); return; }
      setUser(session.user);

      const res = await fetch(`/api/admin/companies/${id}`);
      if (res.status === 401 || res.status === 403) { router.push('/login'); return; }
      if (res.status === 404) { setError('No company with that ID.'); return; }
      if (!res.ok) { setError('Could not load this company.'); return; }
      const json = await res.json();
      setCompany(json.company);
    } catch {
      setError('Could not reach the server.');
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => { if (id) load(); }, [id, load]);

  const activeSubs = company
    ? company.workspaceSubscriptions.filter((s) => s.status === 'active').length +
      company.toolSubscriptions.filter((s) => s.status === 'active').length
    : 0;

  return (
    <div className="min-h-screen bg-[#0a0a0f]">
      <Sidebar user={user} pendingCount={0} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:ml-64">
        <TopBar user={user} title="Company" subtitle="Platform" onMenuToggle={() => setSidebarOpen(true)} />
        <main className="p-6 max-w-[1500px]">
          <Link href="/dashboard/companies" className="inline-flex items-center gap-2 text-xs text-[hsl(var(--muted-foreground))] hover:text-white mb-5">
            <ArrowLeft className="w-3.5 h-3.5" /> All companies
          </Link>

          {loading && (
            <div className="flex items-center justify-center py-24">
              <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-purple-500" />
            </div>
          )}

          {!loading && error && (
            <div className="bg-[#12121a] border border-red-900/40 rounded-xl p-6">
              <p className="text-sm text-red-400">{error}</p>
              <button onClick={load} className="mt-4 px-4 py-2 bg-purple-600 rounded-lg text-sm text-white">Try again</button>
            </div>
          )}

          {!loading && company && (
            <>
              {/* Identity header */}
              <div className="mb-6">
                <div className="flex items-start gap-4 flex-wrap">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center flex-shrink-0">
                    <Building2 className="w-6 h-6 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h1 className="text-3xl font-bold text-white leading-tight">{company.name}</h1>
                    <div className="mt-1.5"><Copyable value={company.id} /></div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill
                      text={company.onboardingStatus}
                      tone={company.onboardingStatus === 'approved' ? 'good' : company.onboardingStatus === 'rejected' ? 'bad' : 'warn'}
                    />
                    <Pill
                      text={company.aLaCarteEnabled ? 'pays per workspace' : 'legacy: all open'}
                      tone={company.aLaCarteEnabled ? 'muted' : 'warn'}
                    />
                    <Pill
                      text={`${activeSubs} active`}
                      tone={activeSubs > 0 ? 'good' : 'bad'}
                    />
                  </div>
                </div>
              </div>

              {/* Top strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div className="bg-[#12121a] border border-[#2a2a35] rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Coins className="w-4 h-4 text-purple-400" />
                    <p className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">Credits</p>
                  </div>
                  <p className="text-xl font-bold text-white">{company.creditBalance?.balance ?? 0}</p>
                </div>
                <div className="bg-[#12121a] border border-[#2a2a35] rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <p className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">Subscriptions</p>
                  </div>
                  <p className="text-xl font-bold text-white">{activeSubs}</p>
                </div>
                <div className="bg-[#12121a] border border-[#2a2a35] rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Users className="w-4 h-4 text-blue-400" />
                    <p className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">Users</p>
                  </div>
                  <p className="text-xl font-bold text-white">{company._count.users ?? company.users.length}</p>
                </div>
                <div className="bg-[#12121a] border border-[#2a2a35] rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Activity className="w-4 h-4 text-amber-400" />
                    <p className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">AI tool runs</p>
                  </div>
                  <p className="text-xl font-bold text-white">{company._count.toolRuns ?? 0}</p>
                </div>
              </div>

              {company.onboardingStatus === 'rejected' && company.onboardingRejectionReason && (
                <div className="mb-6 border border-red-900/40 bg-red-950/20 rounded-xl p-4">
                  <p className="text-sm text-red-300 font-medium flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" /> Rejected
                  </p>
                  <p className="text-xs text-red-200/80 mt-1">{company.onboardingRejectionReason}</p>
                </div>
              )}

              {/* Profile */}
              <Card title="Profile">
                <div className="p-5 grid grid-cols-2 lg:grid-cols-4 gap-5">
                  <Field label="Email" value={company.email} />
                  <Field label="Phone" value={company.phone} />
                  <Field label="Website" value={company.website} />
                  <Field label="Type" value={company.companyType} />
                  <Field label="GSTIN" value={company.gstNumber} />
                  <Field label="GST status" value={company.gstStatus} />
                  <Field label="PAN / tax ID" value={company.taxId} />
                  <Field label="Currency" value={company.currency} />
                  <Field label="City" value={company.city} />
                  <Field label="State" value={company.state} />
                  <Field label="Country" value={company.country} />
                  <Field label="Registered" value={date(company.createdAt)} />
                  <Field label="Docs submitted" value={date(company.onboardingSubmittedAt)} />
                  <Field label="Reviewed" value={date(company.onboardingReviewedAt)} />
                </div>
              </Card>

              {/* Entitlements */}
              <Card
                title="What they can open"
                hint="A-la-carte companies only see the workspaces they rent. Legacy companies see everything."
              >
                <div className="p-5">
                  <p className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))] mb-2">Rented workspaces</p>
                  {company.enabledVerticals.length === 0 ? (
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">
                      {company.aLaCarteEnabled
                        ? 'Nothing rented - every workspace is locked.'
                        : 'Empty means everything is open for this legacy account.'}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {company.enabledVerticals.map((v) => (
                        <span key={v} className="px-2.5 py-1 rounded-lg bg-purple-600/15 border border-purple-600/30 text-xs text-purple-300 font-mono">
                          {v}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))] mt-5 mb-2">
                    Legacy per-app levels (0 locked, 1 basic, 2 subscribed, 3 premium)
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {([
                      ['Auto blog', company.autoBlog], ['Invoice gen', company.invoiceGen],
                      ['CRM', company.crmAccess], ['Inventory', company.inventoryMgmt],
                      ['HR & payroll', company.hrPayroll], ['Email marketing', company.emailMarketing],
                      ['AI assistant', company.aiAssistant], ['Website gen', company.websiteGen],
                    ] as const).map(([label, level]) => (
                      <div key={label} className="flex items-center justify-between bg-[#16161f] rounded-lg px-3 py-2">
                        <span className="text-xs text-[hsl(var(--muted-foreground))]">{label}</span>
                        <span className={`text-xs font-mono ${level > 0 ? 'text-emerald-400' : 'text-[#4a4a5a]'}`}>{level}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>

              {/* Subscriptions */}
              <Card title="Subscriptions" hint="Four identifiers per row: plan key, our row ID, gateway order, gateway payment.">
                {company.workspaceSubscriptions.length + company.toolSubscriptions.length + company.subscriptions.length === 0 ? (
                  <p className="p-5 text-sm text-[hsl(var(--muted-foreground))]">Never subscribed to anything.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm min-w-[900px]">
                      <thead>
                        <tr className="border-b border-[#2a2a35] text-left text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                          <th className="py-2.5 px-4 font-semibold">Kind</th>
                          <th className="py-2.5 px-4 font-semibold">Plan</th>
                          <th className="py-2.5 px-4 font-semibold">ID</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                          <th className="py-2.5 px-4 font-semibold">Status</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Ends</th>
                          <th className="py-2.5 px-4 font-semibold">Order</th>
                          <th className="py-2.5 px-4 font-semibold">Payment</th>
                        </tr>
                      </thead>
                      <tbody>
                        {company.workspaceSubscriptions.map((s) => (
                          <tr key={s.id} className="border-b border-[#1e1e28]">
                            <td className="py-2.5 px-4 text-xs uppercase text-[hsl(var(--muted-foreground))]">workspace</td>
                            <td className="py-2.5 px-4"><span className="text-white">{s.label}</span><span className="block font-mono text-xs text-purple-400">{s.verticalKey}</span></td>
                            <td className="py-2.5 px-4 font-mono text-xs text-[hsl(var(--muted-foreground))]">{s.id.slice(0, 8)}</td>
                            <td className="py-2.5 px-4 text-right text-white whitespace-nowrap">{money(s.priceMinor, s.currency)}</td>
                            <td className="py-2.5 px-4"><Pill text={s.status} tone={s.status === 'active' ? 'good' : 'muted'} /></td>
                            <td className="py-2.5 px-4 text-right text-[hsl(var(--muted-foreground))] whitespace-nowrap">{date(s.currentPeriodEnd)}</td>
                            <td className="py-2.5 px-4 font-mono text-xs text-[hsl(var(--muted-foreground))]">{s.orderId ? s.orderId.slice(0, 10) : '-'}</td>
                            <td className="py-2.5 px-4 font-mono text-xs text-[hsl(var(--muted-foreground))]">{s.paymentId ? s.paymentId.slice(0, 10) : '-'}</td>
                          </tr>
                        ))}
                        {company.toolSubscriptions.map((s) => (
                          <tr key={s.id} className="border-b border-[#1e1e28]">
                            <td className="py-2.5 px-4 text-xs uppercase text-[hsl(var(--muted-foreground))]">tool</td>
                            <td className="py-2.5 px-4"><span className="text-white">{s.label}</span><span className="block font-mono text-xs text-purple-400">{s.capabilityKey}</span></td>
                            <td className="py-2.5 px-4 font-mono text-xs text-[hsl(var(--muted-foreground))]">{s.id.slice(0, 8)}</td>
                            <td className="py-2.5 px-4 text-right text-white whitespace-nowrap">{money(s.priceMinor, s.currency)}</td>
                            <td className="py-2.5 px-4"><Pill text={s.status} tone={s.status === 'active' ? 'good' : 'muted'} /></td>
                            <td className="py-2.5 px-4 text-right text-[hsl(var(--muted-foreground))] whitespace-nowrap">{date(s.currentPeriodEnd)}</td>
                            <td className="py-2.5 px-4 font-mono text-xs text-[hsl(var(--muted-foreground))]">{s.orderId ? s.orderId.slice(0, 10) : '-'}</td>
                            <td className="py-2.5 px-4 font-mono text-xs text-[hsl(var(--muted-foreground))]">{s.paymentId ? s.paymentId.slice(0, 10) : '-'}</td>
                          </tr>
                        ))}
                        {company.subscriptions.map((s) => (
                          <tr key={s.id} className="border-b border-[#1e1e28]">
                            <td className="py-2.5 px-4 text-xs uppercase text-[hsl(var(--muted-foreground))]">legacy plan</td>
                            <td className="py-2.5 px-4"><span className="text-white">{s.planName ?? s.plan ?? 'Plan'}</span><span className="block font-mono text-xs text-purple-400">{s.plan ?? '-'}</span></td>
                            <td className="py-2.5 px-4 font-mono text-xs text-[hsl(var(--muted-foreground))]">{s.id.slice(0, 8)}</td>
                            <td className="py-2.5 px-4 text-right text-white whitespace-nowrap">{money(Math.round((s.amount ?? 0) * 100), s.currency)}</td>
                            <td className="py-2.5 px-4"><Pill text={s.status} tone={s.status === 'active' ? 'good' : 'muted'} /></td>
                            <td className="py-2.5 px-4 text-right text-[hsl(var(--muted-foreground))] whitespace-nowrap">{date(s.currentPeriodEnd)}</td>
                            <td className="py-2.5 px-4 text-xs text-[#4a4a5a]">-</td>
                            <td className="py-2.5 px-4 font-mono text-xs text-[hsl(var(--muted-foreground))]">{s.paymentId ? s.paymentId.slice(0, 10) : '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              {/* Credits */}
              <Card title="Credits" hint="Prepaid work. The ledger is append-only, so the balance can always be replayed.">
                <div className="p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Coins className="w-4 h-4 text-purple-400" />
                      <span className="text-sm text-white">Balance</span>
                    </div>
                    <span className="text-2xl font-bold text-white">{company.creditBalance?.balance ?? 0}</span>
                  </div>

                  {company.creditPurchases.length > 0 && (
                    <>
                      <p className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))] mb-2">Top-ups</p>
                      <div className="space-y-1.5 mb-5">
                        {company.creditPurchases.map((p) => (
                          <div key={p.id} className="flex items-center justify-between bg-[#16161f] rounded-lg px-3 py-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <CreditCard className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))] flex-shrink-0" />
                              <span className="text-xs text-white">{p.credits.toLocaleString('en-IN')} credits</span>
                              <span className="text-xs text-[hsl(var(--muted-foreground))]">{money(p.amountMinor, p.currency)}</span>
                            </div>
                            <div className="flex items-center gap-3 flex-shrink-0">
                              <span className="font-mono text-[10px] text-[hsl(var(--muted-foreground))]" title={p.orderId}>{p.orderId.slice(0, 12)}</span>
                              <Pill text={p.status} tone={p.status === 'paid' ? 'good' : 'muted'} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  <p className="text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))] mb-2">Recent ledger</p>
                  {company.creditTransactions.length === 0 ? (
                    <p className="text-sm text-[hsl(var(--muted-foreground))]">No credit movements yet.</p>
                  ) : (
                    <div className="max-h-64 overflow-y-auto divide-y divide-[#1e1e28]">
                      {company.creditTransactions.map((t) => (
                        <div key={t.id} className="flex items-center justify-between py-2">
                          <div className="min-w-0">
                            <p className="text-xs text-white truncate">{t.description ?? t.type}</p>
                            <p className="text-[10px] text-[hsl(var(--muted-foreground))]">{date(t.createdAt)}</p>
                          </div>
                          <div className="flex items-center gap-4 flex-shrink-0">
                            <span className={`text-xs font-mono ${t.amount >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                              {t.amount >= 0 ? '+' : ''}{t.amount}
                            </span>
                            <span className="text-[10px] text-[hsl(var(--muted-foreground))] w-16 text-right">→ {t.balanceAfter}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>

              {/* Users */}
              <Card title="Users" hint="People who log in. None of them is billed - the company is.">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#2a2a35] text-left text-xs uppercase tracking-wider text-[hsl(var(--muted-foreground))]">
                      <th className="py-2.5 px-5 font-semibold">Name</th>
                      <th className="py-2.5 px-5 font-semibold">Email</th>
                      <th className="py-2.5 px-5 font-semibold">Role</th>
                      <th className="py-2.5 px-5 font-semibold">Verified</th>
                      <th className="py-2.5 px-5 font-semibold text-right">Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {company.users.length === 0 && (
                      <tr><td colSpan={5} className="py-4 px-5 text-sm text-[hsl(var(--muted-foreground))]">No users.</td></tr>
                    )}
                    {company.users.map((u) => (
                      <tr key={u.id} className="border-b border-[#1e1e28] last:border-0">
                        <td className="py-2.5 px-5 text-white">{u.name}</td>
                        <td className="py-2.5 px-5 text-[hsl(var(--muted-foreground))]">{u.email}</td>
                        <td className="py-2.5 px-5 text-xs uppercase text-[hsl(var(--muted-foreground))]">{u.role}</td>
                        <td className="py-2.5 px-5">
                          <Pill text={u.emailVerifiedAt ? 'yes' : 'no'} tone={u.emailVerifiedAt ? 'good' : 'warn'} />
                        </td>
                        <td className="py-2.5 px-5 text-right text-[hsl(var(--muted-foreground))]">{date(u.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>

              {/* Usage */}
              <Card title="Usage" hint="What they actually do inside the product. Zero here plus an active subscription means churn risk.">
                <div className="p-5 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                  {Object.entries(USAGE_LABELS).map(([key, label]) => (
                    <div key={key} className="bg-[#16161f] rounded-lg px-3 py-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-[hsl(var(--muted-foreground))]">{label}</p>
                      <p className={`text-lg font-bold ${(company._count[key] ?? 0) > 0 ? 'text-white' : 'text-[#4a4a5a]'}`}>
                        {company._count[key] ?? 0}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Documents */}
              <Card title="Onboarding documents" hint="What was uploaded to get approved.">
                {company.documents.length === 0 ? (
                  <p className="p-5 text-sm text-[hsl(var(--muted-foreground))]">No documents uploaded.</p>
                ) : (
                  <div className="divide-y divide-[#1e1e28]">
                    {company.documents.map((d) => (
                      <div key={d.id} className="flex items-center justify-between px-5 py-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-4 h-4 text-[hsl(var(--muted-foreground))] flex-shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm text-white truncate">{d.name}</p>
                            <p className="text-[10px] text-[hsl(var(--muted-foreground))]">
                              {d.category ?? d.type ?? 'uncategorised'} · {date(d.createdAt)}
                            </p>
                          </div>
                        </div>
                        <Pill
                          text={d.verificationStatus ?? 'pending'}
                          tone={d.verificationStatus === 'approved' ? 'good' : d.verificationStatus === 'rejected' ? 'bad' : 'warn'}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
