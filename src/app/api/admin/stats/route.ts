import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

// All scalar counts in one round trip. Aiven sits far from the serverless
// region, and a dozen separate count queries chained together made the
// dashboard take 10+ seconds to appear.
type AggregateRow = {
  totalCompanies: number;
  pendingApprovals: number;
  approvedCompanies: number;
  rejectedCompanies: number;
  totalUsers: number;
  totalDocuments: number;
  prevMonthCompanies: number;
  prevMonthPending: number;
  prevMonthApproved: number;
  prevMonthUsers: number;
  thisMonthCompanies: number;
  thisMonthPending: number;
  thisMonthApproved: number;
  thisMonthUsers: number;
};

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

    // Current, previous-month and this-month stats in a single statement.
    const [agg] = await prisma.$queryRaw<AggregateRow[]>`
      SELECT
        (SELECT count(*) FROM companies)::int AS "totalCompanies",
        (SELECT count(*) FROM companies WHERE onboarding_status IN ('pending','docs_submitted','under_review'))::int AS "pendingApprovals",
        (SELECT count(*) FROM companies WHERE onboarding_status = 'approved')::int AS "approvedCompanies",
        (SELECT count(*) FROM companies WHERE onboarding_status = 'rejected')::int AS "rejectedCompanies",
        (SELECT count(*) FROM users)::int AS "totalUsers",
        (SELECT count(*) FROM documents)::int AS "totalDocuments",
        (SELECT count(*) FROM companies WHERE created_at BETWEEN ${lastMonthStart} AND ${lastMonthEnd})::int AS "prevMonthCompanies",
        (SELECT count(*) FROM companies WHERE onboarding_status IN ('pending','docs_submitted','under_review') AND created_at BETWEEN ${lastMonthStart} AND ${lastMonthEnd})::int AS "prevMonthPending",
        (SELECT count(*) FROM companies WHERE onboarding_status = 'approved' AND created_at BETWEEN ${lastMonthStart} AND ${lastMonthEnd})::int AS "prevMonthApproved",
        (SELECT count(*) FROM users WHERE created_at BETWEEN ${lastMonthStart} AND ${lastMonthEnd})::int AS "prevMonthUsers",
        (SELECT count(*) FROM companies WHERE created_at >= ${thisMonthStart})::int AS "thisMonthCompanies",
        (SELECT count(*) FROM companies WHERE onboarding_status IN ('pending','docs_submitted','under_review') AND created_at >= ${thisMonthStart})::int AS "thisMonthPending",
        (SELECT count(*) FROM companies WHERE onboarding_status = 'approved' AND created_at >= ${thisMonthStart})::int AS "thisMonthApproved",
        (SELECT count(*) FROM users WHERE created_at >= ${thisMonthStart})::int AS "thisMonthUsers"
    `;

    const {
      totalCompanies,
      pendingApprovals,
      approvedCompanies,
      rejectedCompanies,
      totalUsers,
      totalDocuments,
      prevMonthCompanies,
      prevMonthPending,
      prevMonthApproved,
      prevMonthUsers,
      thisMonthCompanies,
      thisMonthPending,
      thisMonthApproved,
      thisMonthUsers,
    } = agg;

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

    // Timestamp series: companies created since the earlier of the two
    // windows, users created in the last 30 days, and companies reviewed in
    // the last 30 days. Each series is counted from its own column rather
    // than extrapolated from the company series.
    const earliestWindow = thirtyDaysAgo < lastMonthStart ? thirtyDaysAgo : lastMonthStart;
    const [companyDates, userDates, seriesApproved] = await prisma.$transaction([
      prisma.company.findMany({
        where: { createdAt: { gte: earliestWindow } },
        select: { createdAt: true },
      }),
      prisma.user.findMany({
        where: { createdAt: { gte: thirtyDaysAgo } },
        select: { createdAt: true },
      }),
      prisma.company.findMany({
        where: { onboardingReviewedAt: { gte: thirtyDaysAgo } },
        select: { onboardingReviewedAt: true },
      }),
    ]);

    // Last 30 days by day
    const recentCompanyDates = companyDates
      .map((c) => c.createdAt)
      .filter((d) => d >= thirtyDaysAgo);
    const chartData = seriesFor(recentCompanyDates);

    // Last month by day
    const lastMonthDailyData: Record<string, number> = {};
    const daysInLastMonth = lastMonthEnd.getDate();
    for (let i = 1; i <= daysInLastMonth; i++) {
      const date = new Date(lastMonthStart.getFullYear(), lastMonthStart.getMonth(), i);
      const dateStr = date.toISOString().split('T')[0];
      lastMonthDailyData[dateStr] = 0;
    }
    for (const c of companyDates) {
      if (c.createdAt < lastMonthStart || c.createdAt > lastMonthEnd) continue;
      const dateStr = c.createdAt.toISOString().split('T')[0];
      if (lastMonthDailyData[dateStr] !== undefined) {
        lastMonthDailyData[dateStr]++;
      }
    }
    const lastMonthChartData = Object.values(lastMonthDailyData);

    const userSeries = seriesFor(userDates.map((u) => u.createdAt));
    const approvedSeries = seriesFor(seriesApproved.map((c) => c.onboardingReviewedAt));

    // Recent activity
    const [recentComps, recentUsers, recentDocs] = await prisma.$transaction([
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
