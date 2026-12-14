import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

/**
 * Revenue summary for the whole platform.
 *
 * Two deliberate decisions:
 *
 * 1. Money is summed in MINOR units (paise / cents) and never converted between
 *    currencies. Indian workspace prices are rupee price points and the rest of
 *    the world is charged dollar price points chosen per market - there is no
 *    exchange rate in this system, so adding the two together would invent one.
 *    The client renders each bucket in its own currency.
 *
 * 2. Legacy `Subscription` rows are counted separately from the a-la-carte
 *    ledger. Both can describe the same customer, so folding them into one MRR
 *    figure would double count. The a-la-carte rows are what the entitlement
 *    engine reads, so they are the number that means something.
 */

const ANNUAL_MONTHS_CHARGED = 10;

interface Money {
  INR: number;
  USD: number;
}

const money = (): Money => ({ INR: 0, USD: 0 });

function bucketOf(currency: string | null | undefined): 'INR' | 'USD' {
  return (currency || 'INR').toUpperCase() === 'USD' ? 'USD' : 'INR';
}

/** A price normalised to one month, in minor units. Annual = 10 months charged. */
function monthlyMinor(priceMinor: number, cycle: string | null | undefined): number {
  if (priceMinor <= 0) return 0;
  return cycle === 'annual'
    ? Math.round(priceMinor / ANNUAL_MONTHS_CHARGED)
    : priceMinor;
}

export async function GET(req: NextRequest) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;

    const now = new Date();
    const weekAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [workspaceSubs, toolSubs, purchases, legacyPlans, creditSum, approvedCompanies] =
      await Promise.all([
        prisma.workspaceSubscription.findMany({
          select: {
            id: true,
            verticalKey: true,
            label: true,
            seats: true,
            status: true,
            priceMinor: true,
            currency: true,
            billingCycle: true,
            currentPeriodEnd: true,
            orderId: true,
            paymentId: true,
            company: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.toolSubscription.findMany({
          select: {
            id: true,
            capabilityKey: true,
            label: true,
            edition: true,
            status: true,
            priceMinor: true,
            currency: true,
            billingCycle: true,
            currentPeriodEnd: true,
            company: { select: { id: true, name: true } },
          },
        }),
        prisma.creditPurchase.findMany({
          select: {
            id: true,
            credits: true,
            amountMinor: true,
            currency: true,
            status: true,
            paidAt: true,
            createdAt: true,
            company: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.subscription.findMany({
          select: {
            id: true,
            plan: true,
            planName: true,
            status: true,
            amount: true,
            currency: true,
            currentPeriodEnd: true,
            company: { select: { id: true, name: true } },
          },
        }),
        prisma.creditBalance.aggregate({ _sum: { balance: true } }),
        prisma.company.findMany({
          where: { onboardingStatus: 'approved' },
          select: {
            id: true,
            name: true,
            createdAt: true,
            aLaCarteEnabled: true,
            workspaceSubscriptions: { select: { status: true } },
            toolSubscriptions: { select: { status: true } },
          },
        }),
      ]);

    // ---- Recurring revenue, by workspace ----
    const mrr = money();
    const breakdown = new Map<
      string,
      { verticalKey: string; label: string; subs: number; seats: number; mrr: Money }
    >();
    let activeWorkspaces = 0;

    for (const sub of workspaceSubs) {
      if (sub.status !== 'active') continue;
      activeWorkspaces += 1;

      const cur = bucketOf(sub.currency);
      const perMonth = monthlyMinor(sub.priceMinor, sub.billingCycle);
      mrr[cur] += perMonth;

      const row =
        breakdown.get(sub.verticalKey) ??
        { verticalKey: sub.verticalKey, label: sub.label, subs: 0, seats: 0, mrr: money() };
      row.subs += 1;
      row.seats += sub.seats ?? 1;
      row.mrr[cur] += perMonth;
      breakdown.set(sub.verticalKey, row);
    }

    // ---- Per-tool subscriptions feed the same MRR ----
    let activeTools = 0;
    for (const tool of toolSubs) {
      if (tool.status !== 'active') continue;
      activeTools += 1;
      mrr[bucketOf(tool.currency)] += monthlyMinor(tool.priceMinor, tool.billingCycle);
    }

    // ---- Cash actually collected from credit top-ups ----
    const collectedAllTime = money();
    const collectedThisMonth = money();
    let purchasesPaid = 0;

    for (const buy of purchases) {
      if (buy.status !== 'paid') continue;
      purchasesPaid += 1;
      const cur = bucketOf(buy.currency);
      collectedAllTime[cur] += buy.amountMinor;
      const when = buy.paidAt ?? buy.createdAt;
      if (when >= monthStart) collectedThisMonth[cur] += buy.amountMinor;
    }

    // A purchase row exists before payment, so an abandoned checkout is a
    // pending row and must not be counted as revenue.
    const pendingPurchases = purchases.length - purchasesPaid;

    // ---- Renewals in the next 7 days ----
    const renewals = [
      ...workspaceSubs
        .filter(
          (s) =>
            s.status === 'active' &&
            s.currentPeriodEnd !== null &&
            s.currentPeriodEnd <= weekAhead,
        )
        .map((s) => ({
          kind: 'workspace' as const,
          companyId: s.company.id,
          companyName: s.company.name,
          label: s.label,
          subscriptionId: s.id,
          periodEnd: s.currentPeriodEnd!.toISOString(),
          currency: bucketOf(s.currency),
          priceMinor: s.priceMinor,
        })),
      ...toolSubs
        .filter(
          (s) =>
            s.status === 'active' &&
            s.currentPeriodEnd !== null &&
            s.currentPeriodEnd <= weekAhead,
        )
        .map((s) => ({
          kind: 'tool' as const,
          companyId: s.company.id,
          companyName: s.company.name,
          label: s.label,
          subscriptionId: s.id,
          periodEnd: s.currentPeriodEnd!.toISOString(),
          currency: bucketOf(s.currency),
          priceMinor: s.priceMinor,
        })),
    ].sort((a, b) => a.periodEnd.localeCompare(b.periodEnd));

    // Expired-but-still-marked-active rows are the quiet failure: the customer
    // keeps access and stops paying. Surface them rather than hiding them.
    const lapsed = [
      ...workspaceSubs.filter(
        (s) => s.status === 'active' && s.currentPeriodEnd !== null && s.currentPeriodEnd < now,
      ),
      ...toolSubs.filter(
        (s) => s.status === 'active' && s.currentPeriodEnd !== null && s.currentPeriodEnd < now,
      ),
    ].length;

    // ---- Approved but never paid: the real sales list ----
    const unpaid = approvedCompanies
      .filter(
        (c) =>
          !c.workspaceSubscriptions.some((s) => s.status === 'active') &&
          !c.toolSubscriptions.some((s) => s.status === 'active'),
      )
      .map((c) => ({
        companyId: c.id,
        companyName: c.name,
        approvedSince: c.createdAt.toISOString(),
        aLaCarteEnabled: c.aLaCarteEnabled,
      }));

    return NextResponse.json({
      generatedAt: now.toISOString(),
      mrr,
      collected: { thisMonth: collectedThisMonth, allTime: collectedAllTime },
      counts: {
        approvedCompanies: approvedCompanies.length,
        activeWorkspaces,
        activeTools,
        activeLegacyPlans: legacyPlans.filter((s) => s.status === 'active').length,
        purchasesPaid,
        pendingPurchases,
        lapsed,
      },
      creditsOutstanding: creditSum._sum.balance ?? 0,
      workspaceBreakdown: [...breakdown.values()].sort((a, b) => b.subs - a.subs),
      renewals,
      unpaid,
      recentPurchases: purchases.slice(0, 10).map((p) => ({
        id: p.id,
        companyId: p.company.id,
        companyName: p.company.name,
        credits: p.credits,
        amountMinor: p.amountMinor,
        currency: bucketOf(p.currency),
        status: p.status,
        paidAt: p.paidAt ? p.paidAt.toISOString() : null,
      })),
    });
  } catch (error) {
    console.error('Failed to build revenue summary:', error);
    return NextResponse.json({ error: 'Failed to build revenue summary' }, { status: 500 });
  }
}
