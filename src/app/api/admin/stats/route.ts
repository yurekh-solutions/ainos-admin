import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    // Platform-wide counts, company names and user emails. Without this gate
    // the endpoint answered for any anonymous visitor.
    const denied = await requireAdmin(req);
    if (denied) return denied;

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // Current stats
    const [
      totalCompanies,
      pendingApprovals,
      approvedCompanies,
      rejectedCompanies,
      totalUsers,
      totalDocuments,
    ] = await Promise.all([
      prisma.company.count(),
      prisma.company.count({
        where: {
          onboardingStatus: { in: ['pending', 'docs_submitted', 'under_review'] },
        },
      }),
      prisma.company.count({
        where: { onboardingStatus: 'approved' },
      }),
      prisma.company.count({
        where: { onboardingStatus: 'rejected' },
      }),
      prisma.user.count(),
      prisma.document.count(),
    ]);

    // Previous month stats for percentage changes
    const [
      prevMonthCompanies,
      prevMonthPending,
      prevMonthApproved,
      prevMonthUsers,
    ] = await Promise.all([
      prisma.company.count({
        where: { createdAt: { gte: lastMonthStart, lte: lastMonthEnd } },
      }),
      prisma.company.count({
        where: {
          onboardingStatus: { in: ['pending', 'docs_submitted', 'under_review'] },
          createdAt: { gte: lastMonthStart, lte: lastMonthEnd },
        },
      }),
      prisma.company.count({
        where: {
          onboardingStatus: 'approved',
          createdAt: { gte: lastMonthStart, lte: lastMonthEnd },
        },
      }),
      prisma.user.count({
        where: { createdAt: { gte: lastMonthStart, lte: lastMonthEnd } },
      }),
    ]);

    // This month stats
    const [
      thisMonthCompanies,
      thisMonthPending,
      thisMonthApproved,
      thisMonthUsers,
    ] = await Promise.all([
      prisma.company.count({
        where: { createdAt: { gte: thisMonthStart } },
      }),
      prisma.company.count({
        where: {
          onboardingStatus: { in: ['pending', 'docs_submitted', 'under_review'] },
          createdAt: { gte: thisMonthStart },
        },
      }),
      prisma.company.count({
        where: {
          onboardingStatus: 'approved',
          createdAt: { gte: thisMonthStart },
        },
      }),
      prisma.user.count({
        where: { createdAt: { gte: thisMonthStart } },
      }),
    ]);

    // Time-series: fetch all companies in last 30 days and aggregate by day
    const recentCompanies = await prisma.company.findMany({
      where: { createdAt: { gte: thirtyDaysAgo } },
      select: { createdAt: true },
    });

    const dailyData: Record<string, number> = {};
    for (let i = 29; i >= 0; i--) {
      const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dateStr = date.toISOString().split('T')[0];
      dailyData[dateStr] = 0;
    }
    recentCompanies.forEach((c) => {
      const dateStr = c.createdAt.toISOString().split('T')[0];
      if (dailyData[dateStr] !== undefined) {
        dailyData[dateStr]++;
      }
    });
    const chartData = Object.values(dailyData);

    // Last month daily data
    const lastMonthCompanies = await prisma.company.findMany({
      where: { createdAt: { gte: lastMonthStart, lte: lastMonthEnd } },
      select: { createdAt: true },
    });

    const lastMonthDailyData: Record<string, number> = {};
    const daysInLastMonth = lastMonthEnd.getDate();
    for (let i = 1; i <= daysInLastMonth; i++) {
      const date = new Date(lastMonthStart.getFullYear(), lastMonthStart.getMonth(), i);
      const dateStr = date.toISOString().split('T')[0];
      lastMonthDailyData[dateStr] = 0;
    }
    lastMonthCompanies.forEach((c) => {
      const dateStr = c.createdAt.toISOString().split('T')[0];
      if (lastMonthDailyData[dateStr] !== undefined) {
        lastMonthDailyData[dateStr]++;
      }
    });
    const lastMonthChartData = Object.values(lastMonthDailyData);

    // Real per-metric daily series. The overview cards used to redraw the company
    // series multiplied by made-up factors, which plotted trends that were never
    // measured. Each series below is counted from its own timestamp column.
    const seriesFor = (dates: (Date | null)[]) => {
      const byDay: Record<string, number> = {};
      for (let i = 29; i >= 0; i--) {
        const key = new Date(now.getTime() - i * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        byDay[key] = 0;
      }
      for (const d of dates) {
        if (!d) continue;
        const key = d.toISOString().split('T')[0];
        if (byDay[key] !== undefined) byDay[key]++;
      }
      return Object.values(byDay);
    };

    const [seriesUsers, seriesApproved] = await Promise.all([
      prisma.user.findMany({
        where: { createdAt: { gte: thirtyDaysAgo } },
        select: { createdAt: true },
      }),
      prisma.company.findMany({
        where: { onboardingReviewedAt: { gte: thirtyDaysAgo } },
        select: { onboardingReviewedAt: true },
      }),
    ]);
    const userSeries = seriesFor(seriesUsers.map((u) => u.createdAt));
    const approvedSeries = seriesFor(seriesApproved.map((c) => c.onboardingReviewedAt));

    // Recent activity
    const [recentComps, recentUsers, recentDocs] = await Promise.all([
      prisma.company.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, onboardingStatus: true, createdAt: true },
      }),
      prisma.user.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, email: true, createdAt: true },
      }),
      prisma.document.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, category: true, createdAt: true },
      }),
    ]);

    const activities = [
      ...recentComps.map((c) => ({
        id: `company-${c.id}`,
        action: c.onboardingStatus === 'approved' ? 'Company approved' :
                c.onboardingStatus === 'rejected' ? 'Company rejected' :
                'New company registered',
        description: c.name,
        timestamp: c.createdAt.toISOString(),
        icon: c.onboardingStatus === 'approved' ? 'approved' as const :
              c.onboardingStatus === 'rejected' ? 'rejected' as const : 'pending' as const,
      })),
      ...recentUsers.map((u) => ({
        id: `user-${u.id}`,
        action: 'New user registered',
        description: u.name || u.email,
        timestamp: u.createdAt.toISOString(),
        icon: 'pending' as const,
      })),
      ...recentDocs.map((d) => ({
        id: `doc-${d.id}`,
        action: 'Document uploaded',
        description: d.name,
        timestamp: d.createdAt.toISOString(),
        icon: 'document' as const,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10);

    const calcChange = (current: number, previous: number): number | null => {
      // No prior-month baseline means no honest percentage. Returning null makes
      // the card omit the badge rather than invent a "+100%".
      if (previous === 0) return null;
      return Math.round(((current - previous) / previous) * 100 * 10) / 10;
    };

    return NextResponse.json({
      totalCompanies,
      pendingApprovals,
      approvedCompanies,
      rejectedCompanies,
      totalUsers,
      totalDocuments,
      changes: {
        companies: calcChange(thisMonthCompanies, prevMonthCompanies),
        pending: calcChange(thisMonthPending, prevMonthPending),
        approved: calcChange(thisMonthApproved, prevMonthApproved),
        users: calcChange(thisMonthUsers, prevMonthUsers),
      },
      chartData,
      lastMonthChartData,
      userSeries,
      approvedSeries,
      activities,
    });
  } catch (error) {
    console.error('Failed to fetch stats:', error);
    return NextResponse.json(
      { error: 'Failed to fetch stats' },
      { status: 500 }
    );
  }
}
