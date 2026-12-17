'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2, Users, FileText, TrendingUp,
  Download, Plus, Calendar
} from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import TopBar from '@/components/TopBar';
import StatCard from '@/components/StatCard';
import PerformanceChart from '@/components/PerformanceChart';
import CompaniesTable from '@/components/CompaniesTable';
import ActivityFeed from '@/components/ActivityFeed';

interface DashboardStats {
  totalCompanies: number;
  pendingApprovals: number;
  approvedCompanies: number;
  rejectedCompanies: number;
  totalUsers: number;
  totalDocuments: number;
  changes: {
    companies: number | null;
    pending: number | null;
    approved: number | null;
    users: number | null;
  };
  chartData: number[];
  lastMonthChartData: number[];
  userSeries: number[];
  approvedSeries: number[];
  activities: Array<{
    id: string;
    action: string;
    description: string;
    timestamp: string;
    icon: 'approved' | 'rejected' | 'pending' | 'document';
  }>;
}

export default function DashboardPage() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    loadDashboard();
  }, []);

  // Session, stats and the company table are independent reads. Awaiting the
  // session check first added a full round trip before either data request
  // even started, so the overview sat on its spinner for no reason.
  const loadDashboard = async () => {
    setLoadError(null);
    try {
      const [sessionRes, statsRes, companiesRes] = await Promise.all([
        fetch('/api/session'),
        fetch('/api/admin/stats'),
        fetch('/api/admin/companies?limit=10'),
      ]);

      const session = await sessionRes.json().catch(() => ({}));
      if (!session.user) {
        router.push('/login');
        return;
      }
      setUser(session.user);

      let stats: DashboardStats | null = statsRes.ok ? await statsRes.json() : null;
      let companiesData: { companies?: any[] } | null = companiesRes.ok
        ? await companiesRes.json()
        : null;

      // A cold serverless start can hit a busy database slot and fail once.
      // Retry just the failed reads before showing an error banner.
      if (!stats || !companiesData) {
        await new Promise((r) => setTimeout(r, 1500));
        const [statsRetry, companiesRetry] = await Promise.all([
          stats ? Promise.resolve(null) : fetch('/api/admin/stats'),
          companiesData ? Promise.resolve(null) : fetch('/api/admin/companies?limit=10'),
        ]);
        if (!stats && statsRetry?.ok) stats = await statsRetry.json();
        if (!companiesData && companiesRetry?.ok) companiesData = await companiesRetry.json();
      }

      if (stats) setStats(stats);
      if (companiesData) setCompanies(companiesData.companies || []);

      // A failed read used to leave the widgets empty, which looked like there
      // was no data instead of a server error. Surface it so a refresh retries.
      if (!stats || !companiesData) {
        setLoadError('Some dashboard data failed to load.');
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      setLoadError('Could not reach the server. Check your connection and retry.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/logout', { method: 'POST' });
    router.push('/login');
  };

  const handleExportReport = () => {
    if (!stats) return;
    const rows = [
      ['Metric', 'Value', 'Change vs Last Month'],
      ['Total Companies', stats.totalCompanies, `${stats.changes.companies}%`],
      ['Pending Approvals', stats.pendingApprovals, `${stats.changes.pending}%`],
      ['Approved Companies', stats.approvedCompanies, `${stats.changes.approved}%`],
      ['Total Users', stats.totalUsers, `${stats.changes.users}%`],
      ['Total Documents', stats.totalDocuments, '-'],
    ];
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ainos-report-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[hsl(var(--background))] flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-violet-400"></div>
          <p className="mt-4 text-[hsl(var(--muted-foreground))]">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // Greeting follows the actual clock; it used to say "Good morning" at 9pm.
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="min-h-screen bg-[hsl(var(--background))]">
      <Sidebar user={user} pendingCount={stats?.pendingApprovals || 0} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      <div className="lg:ml-64">
        <TopBar user={user} title="Overview" subtitle="Workspace" onMenuToggle={() => setSidebarOpen(true)} pendingCount={stats?.pendingApprovals ?? 0} />
        
        <main className="p-4 sm:p-6 max-w-[1600px]">
          {/* Header Section */}
          <div className="mb-6 sm:mb-8">
            <p className="text-xs font-semibold text-violet-600 uppercase tracking-wider mb-2">
              Your Business, In Focus
            </p>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-3xl font-bold text-[hsl(var(--foreground))] mb-2 break-words">
                  {greeting}, {user?.name || 'Admin'}.
                </h1>
                <p className="text-sm sm:text-base text-[hsl(var(--muted-foreground))]">
                  Here's what's moving your business forward today.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 lg:shrink-0">
                <button onClick={handleExportReport} className="btn btn-secondary">
                  <Download className="w-4 h-4" />
                  Export report
                </button>
                <button onClick={() => router.push('/dashboard/companies')} className="btn btn-primary">
                  <Plus className="w-4 h-4" />
                  View Companies
                </button>
              </div>
            </div>
          </div>

          {loadError && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <span>{loadError}</span>
              <button
                onClick={() => {
                  setLoading(true);
                  loadDashboard();
                }}
                className="btn btn-secondary"
              >
                Retry
              </button>
            </div>
          )}

          {/* Business Overview Section */}
          <div className="mb-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[#5b21b6]"></div>
                <h2 className="text-sm font-semibold text-[hsl(var(--foreground))] uppercase tracking-wider">
                  Business Overview
                </h2>
              </div>
              {/* Was a button with no handler. The chart beside it always covers
                  the last 30 days, so this now states that instead of implying a
                  picker that does not exist. */}
              <div className="flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 bg-[hsl(var(--secondary))] border border-[hsl(var(--border))] rounded-xl text-xs sm:text-sm text-[hsl(var(--muted-foreground))]">
                <Calendar className="w-4 h-4" />
                Last 30 days
              </div>
            </div>

            {/* Stats Grid */}
            {stats && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-6 sm:mb-8">
                <StatCard
                  label="Total Companies"
                  value={stats.totalCompanies}
                  change={stats.changes.companies}
                  icon={<Building2 className="w-6 h-6 text-blue-700" />}
                  sparklineData={stats.chartData.slice(-7)}
                />
                {/* Pending has no historical series: it is a current state, so any
                    trend line drawn for it would be invented. No sparkline shown. */}
                <StatCard
                  label="Pending Approvals"
                  value={stats.pendingApprovals}
                  change={stats.changes.pending}
                  icon={<FileText className="w-6 h-6 text-amber-600" />}
                />
                <StatCard
                  label="Approved"
                  value={stats.approvedCompanies}
                  change={stats.changes.approved}
                  icon={<TrendingUp className="w-6 h-6 text-green-700" />}
                  sparklineData={stats.approvedSeries.slice(-7)}
                />
                <StatCard
                  label="Total Users"
                  value={stats.totalUsers}
                  change={stats.changes.users}
                  icon={<Users className="w-6 h-6 text-violet-600" />}
                  sparklineData={stats.userSeries.slice(-7)}
                />
              </div>
            )}

            {/* Performance Chart */}
            <div className="mb-8">
              <PerformanceChart data={stats?.chartData ?? []} lastMonthData={stats?.lastMonthChartData ?? []} />
            </div>

            {/* Companies Table + Activity Feed */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <CompaniesTable companies={companies} />
              </div>
              <div>
                <ActivityFeed activities={stats?.activities ?? []} />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}