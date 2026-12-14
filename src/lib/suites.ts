/**
 * The 12 AINOS suites (verticals), mirrored here on purpose.
 *
 * ainos-admin is a separate Next.js project and module resolution refuses to
 * reach across into ../ainos, so the two authoritative lists in the main app
 * cannot be imported:
 *   - ainos/src/lib/verticals.ts          (suite identity + owned route prefixes)
 *   - ainos/src/components/layout/navigation.ts  (the pages inside each suite)
 *
 * This copy carries both, merged, so the console can show "suite -> its pages"
 * the same way the customer dashboard does. If a suite or page is added or
 * renamed in the main app, change it here too.
 *
 * Kept data-only (no icon components) so API routes can import it without
 * pulling a UI library into the server bundle.
 */

export interface SuitePage {
  label: string;
  href: string;
  /** 'advanced' pages tuck below the core ones, matching the customer sidebar. */
  tier?: 'core' | 'advanced';
}

export interface Suite {
  key: string;
  title: string;
  shortTitle: string;
  tagline: string;
  /** Routes this suite owns. Longest prefix wins, matching the main app. */
  routePrefixes: string[];
  /** The pages inside the suite, in sidebar order. */
  pages: SuitePage[];
  /** Catalogue list price, per seat, per month. Display only - never billed from here. */
  priceInr: number;
  priceUsd: number;
}

export const SUITES: Suite[] = [
  {
    key: 'crm', title: 'AINOS CRM', shortTitle: 'CRM',
    tagline: 'Leads, deals, contacts and follow-ups.',
    routePrefixes: ['/crm'],
    pages: [
      { label: 'Leads', href: '/crm/leads' },
      { label: 'Deals', href: '/crm/deals' },
      { label: 'Contacts', href: '/crm/contacts' },
      { label: 'Follow-ups', href: '/crm/follow-ups' },
    ],
    priceInr: 999, priceUsd: 29,
  },
  {
    key: 'supply', title: 'AINOS Supply Chain', shortTitle: 'Supply Chain',
    tagline: 'Stock, purchase orders, sales orders and vendors.',
    routePrefixes: ['/inventory'],
    pages: [
      { label: 'Stock', href: '/inventory/stock' },
      { label: 'Purchase Orders', href: '/inventory/orders' },
      { label: 'Sales Orders', href: '/inventory/sales-orders' },
      { label: 'Vendors', href: '/inventory/vendors' },
      { label: 'Warehouses', href: '/inventory/warehouses' },
    ],
    priceInr: 799, priceUsd: 25,
  },
  {
    key: 'people', title: 'AINOS People', shortTitle: 'People',
    tagline: 'Employees, attendance, planning and payroll.',
    routePrefixes: ['/hr', '/planning'],
    pages: [
      { label: 'Employees', href: '/hr/employees' },
      { label: 'Attendance', href: '/hr/attendance' },
      { label: 'Planning', href: '/planning' },
      { label: 'Time Off', href: '/hr/leaves' },
      { label: 'Payroll', href: '/hr/payroll' },
      { label: 'Recruitment', href: '/hr/recruitment' },
      { label: 'Timesheets', href: '/hr/timesheet' },
    ],
    priceInr: 799, priceUsd: 20,
  },
  {
    key: 'support', title: 'AINOS Support', shortTitle: 'Support',
    tagline: 'Helpdesk tickets and knowledge base.',
    routePrefixes: ['/support'],
    pages: [
      { label: 'Helpdesk', href: '/support/helpdesk' },
      { label: 'Knowledge Base', href: '/support/knowledge-base' },
    ],
    priceInr: 599, priceUsd: 18,
  },
  {
    key: 'workspace', title: 'AINOS Workspace', shortTitle: 'Workspace',
    tagline: 'Projects, calendar, team, automations and approvals.',
    routePrefixes: ['/projects', '/calendar', '/team', '/automations', '/reports', '/approvals', '/compliance'],
    pages: [
      { label: 'Projects', href: '/projects' },
      { label: 'Calendar', href: '/calendar' },
      { label: 'Team', href: '/team' },
      { label: 'Automations', href: '/automations' },
      { label: 'Reports', href: '/reports' },
      { label: 'Approvals', href: '/approvals' },
      { label: 'Compliance', href: '/compliance/documents' },
    ],
    priceInr: 499, priceUsd: 15,
  },
  {
    key: 'finance', title: 'AINOS Finance', shortTitle: 'Finance',
    tagline: 'Invoices, customers, expenses and GST.',
    routePrefixes: [
      '/dashboard/finance', '/invoices', '/customers', '/products',
      '/finance/expenses', '/finance/reminders', '/finance/business-cards',
      '/finance/quotes', '/finance/purchase-orders', '/finance/challans',
      '/finance/tally', '/finance/templates',
    ],
    pages: [
      { label: 'Invoices', href: '/invoices' },
      { label: 'Customers', href: '/customers' },
      { label: 'Expenses', href: '/finance/expenses' },
      { label: 'Pending Payments', href: '/finance/reminders' },
      { label: 'Business Card Scanner', href: '/finance/business-cards' },
      { label: 'Products', href: '/products', tier: 'advanced' },
      { label: 'Quotations', href: '/finance/quotes', tier: 'advanced' },
      { label: 'Purchase Orders', href: '/finance/purchase-orders', tier: 'advanced' },
      { label: 'Delivery Challans', href: '/finance/challans', tier: 'advanced' },
      { label: 'Tally / Excel Export', href: '/finance/tally', tier: 'advanced' },
      { label: 'Invoice Design', href: '/finance/templates', tier: 'advanced' },
    ],
    priceInr: 1299, priceUsd: 39,
  },
  {
    key: 'billing', title: 'AINOS Accounting', shortTitle: 'Accounting',
    tagline: 'Day book, reports, GST filings and bank accounts.',
    routePrefixes: [
      '/finance/daybook', '/finance/reports', '/finance/gst-reports',
      '/finance/recurring-invoices', '/finance/bank-accounts',
      '/finance/credit-notes', '/finance/debit-notes',
    ],
    pages: [
      { label: 'Daybook', href: '/finance/daybook' },
      { label: 'Profit & Reports', href: '/finance/reports' },
      { label: 'GST Reports', href: '/finance/gst-reports' },
      { label: 'Recurring Invoices', href: '/finance/recurring-invoices', tier: 'advanced' },
      { label: 'Bank Accounts', href: '/finance/bank-accounts', tier: 'advanced' },
      { label: 'Credit Notes', href: '/finance/credit-notes', tier: 'advanced' },
      { label: 'Debit Notes', href: '/finance/debit-notes', tier: 'advanced' },
    ],
    priceInr: 999, priceUsd: 29,
  },
  {
    key: 'marketing', title: 'AINOS Marketing', shortTitle: 'Marketing',
    tagline: 'Email campaigns, social media, SEO and blogs.',
    routePrefixes: ['/dashboard/marketing', '/marketing'],
    pages: [
      { label: 'Email Campaigns', href: '/marketing/campaigns' },
      { label: 'Social Media', href: '/marketing/social-media' },
      { label: 'SEO Platform', href: '/marketing/seo' },
      { label: 'Blog & Content', href: '/marketing/blog' },
      { label: 'Invitations', href: '/marketing/invitations' },
    ],
    // Launch offer, not a real price point: billed at ₹1 while the whole module
    // is being tried end to end. Kept as-is so the console matches what a
    // customer actually sees instead of showing a prettier number.
    priceInr: 1, priceUsd: 1,
  },
  {
    key: 'ecommerce', title: 'AINOS eCommerce', shortTitle: 'eCommerce',
    tagline: 'Stores, products, orders and reviews.',
    routePrefixes: ['/ecommerce'],
    pages: [
      { label: 'Stores', href: '/ecommerce/stores' },
      { label: 'Products', href: '/ecommerce/products' },
      { label: 'Orders', href: '/ecommerce/orders' },
      { label: 'Customers', href: '/ecommerce/customers' },
      { label: 'Analytics', href: '/ecommerce/analytics' },
      { label: 'Coupons', href: '/ecommerce/coupons' },
      { label: 'Reviews', href: '/ecommerce/reviews' },
      { label: 'Settings', href: '/ecommerce/settings' },
    ],
    priceInr: 999, priceUsd: 29,
  },
  {
    key: 'pos', title: 'AINOS Point of Sale', shortTitle: 'Point of Sale',
    tagline: 'Counter sessions, register and orders.',
    routePrefixes: ['/pos'],
    pages: [
      { label: 'Sessions', href: '/pos/sessions' },
      { label: 'Register', href: '/pos/register' },
      { label: 'Orders', href: '/pos/orders' },
      { label: 'Products', href: '/pos/products' },
      { label: 'Reports', href: '/pos/reports' },
    ],
    priceInr: 499, priceUsd: 15,
  },
  {
    key: 'manufacturing', title: 'AINOS Manufacturing', shortTitle: 'Manufacturing',
    tagline: 'Work centers, BOM, work orders and quality.',
    routePrefixes: ['/manufacturing'],
    pages: [
      { label: 'All Modules', href: '/manufacturing' },
    ],
    priceInr: 1499, priceUsd: 32,
  },
  {
    key: 'operations', title: 'AINOS Operations', shortTitle: 'Operations',
    tagline: 'Field service, maintenance, fleet and rental.',
    routePrefixes: ['/operations', '/rental'],
    pages: [
      { label: 'Field Service', href: '/operations/field-service' },
      { label: 'Maintenance', href: '/operations/maintenance' },
      { label: 'Fleet', href: '/operations/fleet' },
      { label: 'Quality', href: '/operations/quality' },
      { label: 'Repair', href: '/operations/repair' },
      { label: 'Rental', href: '/rental' },
    ],
    priceInr: 599, priceUsd: 22,
  },
];

export function suiteByKey(key?: string | null): Suite | null {
  if (!key) return null;
  return SUITES.find(s => s.key === key) ?? null;
}

/**
 * Which suite owns a navigation href. ToolSubscription.capabilityKey stores
 * exactly these hrefs, so this is what lets a per-tool sale be traced back to a
 * suite. Longest match wins, the same rule the main app's middleware uses.
 */
export function suiteForHref(href?: string | null): Suite | null {
  if (!href) return null;
  let best: Suite | null = null;
  let bestLen = -1;
  for (const suite of SUITES) {
    for (const prefix of suite.routePrefixes) {
      if ((href === prefix || href.startsWith(`${prefix}/`)) && prefix.length > bestLen) {
        best = suite;
        bestLen = prefix.length;
      }
    }
  }
  return best;
}
