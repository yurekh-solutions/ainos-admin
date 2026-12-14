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
  const [user, setUser] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const response = await fetch('/api/session');
      const data = await response.json();
      
      if (!data.user) {
        router.push('/login');
        return;
      }
      
      setUser(data.user);
      fetchDashboardData();
    } catch {
      router.push('/login');
    }
  };

  const fetchDashboardData = async () => {
    try {
      const [statsRes, companiesRes] = await Promise.all([
        fetch('/api/admin/stats'),
        fetch('/api/admin/companies?limit=10'),
      ]);

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }

      if (companiesRes.ok) {
        const companiesData = await companiesRes.json();
        setCompanies(companiesData.companies || []);
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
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
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500"></div>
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
    <div className="min-h-screen bg-[#0a0a0f]">
      <Sidebar user={user} pendingCount={stats?.pendingApprovals || 0} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      <div className="lg:ml-64">
        <TopBar user={user} title="Overview" subtitle="Workspace" onMenuToggle={() => setSidebarOpen(true)} pendingCount={stats?.pendingApprovals ?? 0} />
        
        <main className="p-6 max-w-[1600px]">
          {/* Header Section */}
          <div className="mb-8">
            <p className="text-xs font-semibold text-purple-400 uppercase tracking-wider mb-2">
              Your Business, In Focus
            </p>
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-3xl font-bold text-white mb-2">
                  {greeting}, {user?.name || 'Admin'}.
                </h1>
                <p className="text-[hsl(var(--muted-foreground))]">
                  Here's what's moving your business forward today.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={handleExportReport} className="flex items-center gap-2 px-4 py-2 bg-[#1a1a24] border border-[#2a2a35] rounded-lg text-sm text-white hover:bg-[#2a2a35] transition-colors">
                  <Download className="w-4 h-4" />
                  Export report
                </button>
                <button onClick={() => router.push('/dashboard/companies')} className="flex items-center gap-2 px-4 py-2 bg-purple-600 rounded-lg text-sm text-white hover:bg-purple-700 transition-colors">
                  <Plus className="w-4 h-4" />
                  View Companies
                </button>
              </div>
            </div>
          </div>

          {/* Business Overview Section */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                <h2 className="text-sm font-semibold text-white uppercase tracking-wider">
                  Business Overview
                </h2>
              </div>
              {/* Was a button with no handler. The chart beside it always covers
                  the last 30 days, so this now states that instead of implying a
                  picker that does not exist. */}
              <div className="flex items-center gap-2 px-4 py-2 bg-[#1a1a24] border border-[#2a2a35] rounded-lg text-sm text-[hsl(var(--muted-foreground))]">
                <Calendar className="w-4 h-4" />
                Last 30 days
              </div>
            </div>

            {/* Stats Grid */}
            {stats && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <StatCard
                  label="Total Companies"
                  value={stats.totalCompanies}
                  change={stats.changes.companies}
                  icon={<Building2 className="w-6 h-6 text-blue-400" />}
                  sparklineData={stats.chartData.slice(-7)}
                />
                {/* Pending has no historical series: it is a current state, so any
                    trend line drawn for it would be invented. No sparkline shown. */}
                <StatCard
                  label="Pending Approvals"
                  value={stats.pendingApprovals}
                  change={stats.changes.pending}
                  icon={<FileText className="w-6 h-6 text-amber-400" />}
                />
                <StatCard
                  label="Approved"
                  value={stats.approvedCompanies}
                  change={stats.changes.approved}
                  icon={<TrendingUp className="w-6 h-6 text-green-400" />}
                  sparklineData={stats.approvedSeries.slice(-7)}
                />
                <StatCard
                  label="Total Users"
                  value={stats.totalUsers}
                  change={stats.changes.users}
                  icon={<Users className="w-6 h-6 text-purple-400" />}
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