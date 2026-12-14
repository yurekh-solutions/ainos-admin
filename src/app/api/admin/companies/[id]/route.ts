import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

/**
 * Everything about one company, in one response.
 *
 * This is the screen that replaces reading five tables by hand: identity,
 * onboarding state, what they rent, what they have paid, what credits are left,
 * who logs in, and how much they actually use the product. Usage is included on
 * purpose - a customer with a paid workspace and zero invoices is a churn
 * warning, not a healthy account.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireAdmin(req);
    if (denied) return denied;

    const { id } = await params;

    const company = await prisma.company.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        website: true,
        address: true,
        city: true,
        state: true,
        country: true,
        pincode: true,
        currency: true,
        gstNumber: true,
        gstStatus: true,
        taxId: true,
        companyType: true,
        logoUrl: true,
        createdAt: true,
        onboardingStatus: true,
        onboardingSubmittedAt: true,
        onboardingReviewedAt: true,
        onboardingRejectionReason: true,
        aLaCarteEnabled: true,
        enabledVerticals: true,
        subscriptionStatus: true,
        subscriptionEndsAt: true,
        autoBlog: true,
        invoiceGen: true,
        crmAccess: true,
        inventoryMgmt: true,
        hrPayroll: true,
        emailMarketing: true,
        aiAssistant: true,
        websiteGen: true,
        creditBalance: { select: { balance: true, updatedAt: true } },
        creditTransactions: {
          select: { id: true, type: true, amount: true, balanceAfter: true, description: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 30,
        },
        creditPurchases: {
          select: { id: true, orderId: true, paymentId: true, credits: true, amountMinor: true, currency: true, status: true, paidAt: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        workspaceSubscriptions: {
          select: { id: true, verticalKey: true, label: true, seats: true, priceMinor: true, currency: true, billingCycle: true, status: true, currentPeriodEnd: true, orderId: true, paymentId: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
        toolSubscriptions: {
          select: { id: true, capabilityKey: true, label: true, edition: true, priceMinor: true, currency: true, billingCycle: true, status: true, currentPeriodEnd: true, orderId: true, paymentId: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
        subscriptions: {
          select: { id: true, plan: true, planName: true, amount: true, currency: true, billingCycle: true, status: true, currentPeriodEnd: true, paymentId: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
        users: {
          select: { id: true, name: true, email: true, role: true, isAdmin: true, emailVerifiedAt: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
        documents: {
          select: { id: true, name: true, type: true, category: true, verificationStatus: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 25,
        },
        _count: {
          select: {
            users: true,
            documents: true,
            contacts: true,
            leads: true,
            customers: true,
            deals: true,
            invoices: true,
            products: true,
            projects: true,
            tasks: true,
            employees: true,
            paymentLinks: true,
            quotes: true,
            expenses: true,
            toolRuns: true,
          },
        },
      },
    });

    if (!company) {
      return NextResponse.json({ error: 'Company not found' }, { status: 404 });
    }

    return NextResponse.json({ company });
  } catch (error) {
    console.error('Failed to load company:', error);
    return NextResponse.json({ error: 'Failed to load company' }, { status: 500 });
  }
}
