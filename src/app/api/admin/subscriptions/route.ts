import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

/**
 * Every subscription row on the platform, from all three ledgers, flattened into
 * one list.
 *
 * There really are three shapes of "subscription" in this database and they were
 * written at different times:
 *
 *   workspace - one row per rented vertical (the entitlement engine's unit)
 *   tool      - one row per individually bought capability
 *   plan      - the older plan-bundle record (Starter/Growth/Enterprise)
 *
 * Nothing joins them, so an operator asking "what does this customer pay for"
 * has to look in three places today. Flattening is read-only and loses no
 * detail: `kind` says which ledger a row came from, and the row id is always the
 * real primary key, so it can still be traced back.
 *
 * `planKey` vs `id` matters: the key is stable and human (`crm`, `/invoices`),
 * the id is a UUID. Razorpay support can only use `orderId` / `paymentId`, which
 * is why all four travel together.
 */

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

function currencyOf(value: string | null | undefined): 'INR' | 'USD' {
  return (value || 'INR').toUpperCase() === 'USD' ? 'USD' : 'INR';
}

export async function GET(req: NextRequest) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;

    const [workspaces, tools, plans] = await Promise.all([
      prisma.workspaceSubscription.findMany({
        select: {
          id: true,
          verticalKey: true,
          label: true,
          seats: true,
          priceMinor: true,
          currency: true,
          billingCycle: true,
          status: true,
          currentPeriodEnd: true,
          orderId: true,
          paymentId: true,
          createdAt: true,
          company: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.toolSubscription.findMany({
        select: {
          id: true,
          capabilityKey: true,
          label: true,
          seats: true,
          priceMinor: true,
          currency: true,
          billingCycle: true,
          status: true,
          currentPeriodEnd: true,
          orderId: true,
          paymentId: true,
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
          amount: true,
          currency: true,
          billingCycle: true,
          status: true,
          currentPeriodEnd: true,
          paymentId: true,
          companyId: true,
          createdAt: true,
          company: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const rows: Row[] = [
      ...workspaces.map((s) => ({
        id: s.id,
        kind: 'workspace' as const,
        companyId: s.company.id,
        companyName: s.company.name,
        planKey: s.verticalKey,
        planLabel: s.label,
        seats: s.seats,
        priceMinor: s.priceMinor,
        currency: currencyOf(s.currency),
        billingCycle: s.billingCycle,
        status: s.status,
        currentPeriodEnd: s.currentPeriodEnd?.toISOString() ?? null,
        orderId: s.orderId,
        paymentId: s.paymentId,
      })),
      ...tools.map((s) => ({
        id: s.id,
        kind: 'tool' as const,
        companyId: s.company.id,
        companyName: s.company.name,
        planKey: s.capabilityKey,
        planLabel: s.label,
        seats: s.seats,
        priceMinor: s.priceMinor,
        currency: currencyOf(s.currency),
        billingCycle: s.billingCycle,
        status: s.status,
        currentPeriodEnd: s.currentPeriodEnd?.toISOString() ?? null,
        orderId: s.orderId,
        paymentId: s.paymentId,
      })),
      // The legacy plan record stores a decimal amount, not minor units, and has
      // no order id at all - only the gateway payment reference. Converting to
      // minor units here keeps one shape for the table; the missing order id is
      // shown as a dash rather than invented.
      ...plans.map((s) => ({
        id: s.id,
        kind: 'plan' as const,
        companyId: s.company?.id ?? s.companyId ?? '',
        companyName: s.company?.name ?? '(unassigned)',
        planKey: s.plan ?? '-',
        planLabel: s.planName ?? s.plan ?? 'Plan',
        seats: null,
        priceMinor: Math.round((s.amount ?? 0) * 100),
        currency: currencyOf(s.currency),
        billingCycle: s.billingCycle ?? 'monthly',
        status: s.status,
        currentPeriodEnd: s.currentPeriodEnd?.toISOString() ?? null,
        orderId: null,
        paymentId: s.paymentId,
      })),
    ];

    const byCycle = rows.filter((r) => r.status === 'active');

    return NextResponse.json({
      rows,
      counts: {
        total: rows.length,
        active: byCycle.length,
        workspace: rows.filter((r) => r.kind === 'workspace').length,
        tool: rows.filter((r) => r.kind === 'tool').length,
        plan: rows.filter((r) => r.kind === 'plan').length,
      },
    });
  } catch (error) {
    console.error('Failed to load subscriptions:', error);
    return NextResponse.json({ error: 'Failed to load subscriptions' }, { status: 500 });
  }
}
