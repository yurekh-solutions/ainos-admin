import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { SUITES, suiteForHref, type Suite } from '@/lib/suites';

/**
 * Per-suite numbers, so the console can be read the way the customer dashboard
 * is: open a suite, see who bought it and what it earns.
 *
 * Money follows the rules already set by /api/admin/revenue:
 *   - summed in MINOR units and never converted between currencies, because
 *     rupee and dollar price points are chosen per market and there is no
 *     exchange rate anywhere in this system.
 *   - only status === 'active' counts toward MRR. A pending row is an unpaid
 *     checkout, not revenue.
 *   - annual plans spread over ANNUAL_MONTHS_CHARGED (10 months billed).
 *
 * Anything in the database that does not match a known suite is returned under
 * `unattributed` instead of being dropped, so a renamed vertical shows up as a
 * gap rather than silently reading as zero.
 */

const ANNUAL_MONTHS_CHARGED = 10;

interface Money {
  INR: number;
  USD: number;
}

const money = (): Money => ({ INR: 0, USD: 0 });
const add = (bucket: Money, currency: 'INR' | 'USD', amount: number) => {
  bucket[currency] += amount;
};

function bucketOf(currency: string | null | undefined): 'INR' | 'USD' {
  return (currency || 'INR').toUpperCase() === 'USD' ? 'USD' : 'INR';
}

/** A price normalised to one month, in minor units. Annual = 10 months charged. */
function monthlyMinor(priceMinor: number, cycle: string | null | undefined): number {
  if (priceMinor <= 0) return 0;
  return cycle === 'annual' ? Math.round(priceMinor / ANNUAL_MONTHS_CHARGED) : priceMinor;
}

interface Holder {
  companyId: string;
  companyName: string;
  status: string;
  seats: number;
  billingCycle: string;
  currency: string;
  /** What the row was actually charged, in minor units. */
  chargedMinor: number;
  /** The same charge spread to one month, which is what MRR adds up. */
  monthlyMinor: number;
  periodEnd: string | null;
  startedAt: string | null;
}

export async function GET(req: NextRequest) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;

    const now = new Date();
    const weekAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const [workspaceSubs, toolSubs, companies] = await Promise.all([
      prisma.workspaceSubscription.findMany({
        select: {
          verticalKey: true,
          status: true,
          seats: true,
          billingCycle: true,
          priceMinor: true,
          currency: true,
          currentPeriodEnd: true,
          startedAt: true,
          company: { select: { id: true, name: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.toolSubscription.findMany({
        select: {
          capabilityKey: true,
          label: true,
          status: true,
          priceMinor: true,
          currency: true,
          billingCycle: true,
          companyId: true,
        },
      }),
      prisma.company.findMany({
        select: {
          id: true,
          name: true,
          onboardingStatus: true,
          enabledVerticals: true,
          aLaCarteEnabled: true,
        },
      }),
    ]);

    const knownKeys = new Set(SUITES.map(s => s.key));

    // ---- Workspace subscriptions grouped by suite ----
    const byKey = new Map<string, Holder[]>();
    const unknownWorkspaceKeys = new Map<string, number>();

    for (const sub of workspaceSubs) {
      const key = sub.verticalKey;
      if (!knownKeys.has(key)) {
        unknownWorkspaceKeys.set(key, (unknownWorkspaceKeys.get(key) ?? 0) + 1);
        continue;
      }
      const holder: Holder = {
        companyId: sub.company.id,
        companyName: sub.company.name,
        status: sub.status,
        seats: sub.seats ?? 1,
        billingCycle: sub.billingCycle,
        currency: (sub.currency || 'INR').toUpperCase(),
        chargedMinor: sub.priceMinor,
        monthlyMinor: monthlyMinor(sub.priceMinor, sub.billingCycle),
        periodEnd: sub.currentPeriodEnd ? sub.currentPeriodEnd.toISOString() : null,
        startedAt: sub.startedAt ? sub.startedAt.toISOString() : null,
      };
      const list = byKey.get(key) ?? [];
      list.push(holder);
      byKey.set(key, list);
    }

    // ---- Per-tool purchases attributed to the suite that owns the page ----
    const toolHrefs = new Map<string, { label: string; active: number; pending: number; mrr: Money }>();
    const unknownToolHrefs = new Map<string, number>();

    for (const tool of toolSubs) {
      const suite = suiteForHref(tool.capabilityKey);
      if (!suite) {
        unknownToolHrefs.set(tool.capabilityKey, (unknownToolHrefs.get(tool.capabilityKey) ?? 0) + 1);
        continue;
      }
      const row =
        toolHrefs.get(`${suite.key}:${tool.capabilityKey}`) ??
        { label: tool.label, active: 0, pending: 0, mrr: money() };
      if (tool.status === 'active') {
        row.active += 1;
        add(row.mrr, bucketOf(tool.currency), monthlyMinor(tool.priceMinor, tool.billingCycle));
      } else if (tool.status === 'pending') {
        row.pending += 1;
      }
      toolHrefs.set(`${suite.key}:${tool.capabilityKey}`, row);
    }

    // ---- Who can open the suite at all ----
    // enabledVerticals is the gate the middleware reads. An empty list means
    // "everything" for a legacy company but "nothing" for a self-serve one, so
    // the two flags have to be read together or the count is wrong.
    const openTo = (suiteKey: string): number => {
      let n = 0;
      for (const c of companies) {
        const listed = c.enabledVerticals.includes(suiteKey);
        const open = c.aLaCarteEnabled ? listed : c.enabledVerticals.length === 0 || listed;
        if (open) n += 1;
      }
      return n;
    };

    const suites = SUITES.map((suite: Suite) => {
      const holders = byKey.get(suite.key) ?? [];
      const mrr = money();
      let seats = 0;
      let active = 0;
      let pending = 0;
      let cancelled = 0;
      let renewalsSoon = 0;

      for (const h of holders) {
        if (h.status === 'active') {
          active += 1;
          seats += h.seats;
          add(mrr, bucketOf(h.currency), h.monthlyMinor);
          if (h.periodEnd && new Date(h.periodEnd) <= weekAhead) renewalsSoon += 1;
        } else if (h.status === 'pending') {
          pending += 1;
        } else {
          cancelled += 1;
        }
      }

      // Only pages that belong to this suite, with their real purchase counts.
      const pages = suite.pages.map(page => {
        const hit = toolHrefs.get(`${suite.key}:${page.href}`);
        return {
          label: page.label,
          href: page.href,
          tier: page.tier ?? 'core',
          active: hit?.active ?? 0,
          pending: hit?.pending ?? 0,
          mrr: hit?.mrr ?? money(),
        };
      });

      const distinctCompanies = new Set(holders.map(h => h.companyId)).size;

      return {
        key: suite.key,
        title: suite.title,
        shortTitle: suite.shortTitle,
        tagline: suite.tagline,
        priceInr: suite.priceInr,
        priceUsd: suite.priceUsd,
        pageCount: suite.pages.length,
        pages,
        holders: holders.slice(0, 50),
        companies: distinctCompanies,
        openToCompanies: openTo(suite.key),
        active,
        pending,
        cancelled,
        seats,
        mrr,
        renewalsSoon,
      };
    });

    // Most-sold first, ties falling back to catalogue order so the list is
    // stable. Deliberately not ranked by money: rupee and dollar MRR cannot be
    // added together without an exchange rate, and this system has none, so any
    // "total earnings" ranking would have to invent one.
    const ranked = [...suites].sort((a, b) => {
      if (b.active !== a.active) return b.active - a.active;
      return SUITES.findIndex(s => s.key === a.key) - SUITES.findIndex(s => s.key === b.key);
    });

    return NextResponse.json({
      success: true,
      generatedAt: now.toISOString(),
      totals: {
        companies: companies.length,
        activeWorkspaceSubs: workspaceSubs.filter(s => s.status === 'active').length,
        toolSubs: toolSubs.length,
      },
      suites: ranked,
      unattributed: {
        workspaceKeys: [...unknownWorkspaceKeys.entries()].map(([key, count]) => ({ key, count })),
        toolHrefs: [...unknownToolHrefs.entries()].map(([href, count]) => ({ href, count })),
      },
    });
  } catch (error) {
    console.error('Suites API error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
