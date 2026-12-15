'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Building2, FileCheck, Users,
  HelpCircle, ChevronDown, X, Workflow,
  TrendingUp, Repeat, Boxes
} from 'lucide-react';
import Image from 'next/image';
import { SUITES } from '@/lib/suites';
import SuiteIcon from '@/components/SuiteIcon';

interface SidebarProps {
  user: { email: string; name?: string } | null;
  pendingCount?: number;
  isOpen?: boolean;
  onClose?: () => void;
}

// Revenue and Subscriptions sit above Companies on purpose: "who pays me" is
// the first question an operator opens this panel to answer, and the answer
// used to require reading five database tables by hand.
// Suites sits directly under Overview: the panel is read the way the customer
// dashboard is laid out - pick a suite, then the pages inside it. Revenue and
// Subscriptions stay below as the cross-suite money views.
const navItems = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/suites', label: 'Suites', icon: Boxes, expandable: true },
  { href: '/dashboard/revenue', label: 'Revenue', icon: TrendingUp },
  { href: '/dashboard/subscriptions', label: 'Subscriptions', icon: Repeat },
  { href: '/dashboard/companies', label: 'Companies', icon: Building2, badge: true },
  { href: '/admin/onboarding', label: 'Approvals', icon: FileCheck },
  { href: '/admin/tools', label: 'Tools', icon: Workflow },
  { href: '/dashboard/users', label: 'Users', icon: Users },
];

export default function Sidebar({ user, pendingCount = 0, isOpen = true, onClose }: SidebarProps) {
  const pathname = usePathname();
  const [suitesOpen, setSuitesOpen] = useState(false);

  // Opening any suite page expands the group, so the list stays where the
  // operator already is instead of collapsing on them.
  useEffect(() => {
    if (pathname?.startsWith('/dashboard/suites')) setSuitesOpen(true);
  }, [pathname]);

  const sidebarContent = (
    <>
      {/* Close button (mobile) */}
      {onClose && (
        <div className="absolute top-4 right-4 lg:hidden">
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-[hsl(var(--secondary))] transition-colors"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5 text-[hsl(var(--muted-foreground))]" />
          </button>
        </div>
      )}

      {/* Workspace identity. This used to be a button with a chevron wired to a
          state variable nothing ever read - the arrow spun and no list appeared.
          The expand behaviour now lives on Suites below, so the dead control is
          removed instead of left looking broken. */}
      <div className="p-4 border-b border-[hsl(var(--border))]">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg">
          {/* The AINOS mark, not a generic glyph. It sits in a light violet
              chip so it never reads as a placeholder or lands dark-on-dark. */}
          <div className="w-9 h-9 rounded-xl bg-violet-100 ring-1 ring-violet-200 flex items-center justify-center flex-shrink-0">
            <Image src="/ainos-alpha.png" alt="AINOS" width={22} height={22} className="object-contain" />
          </div>
          <div className="flex-1 text-left min-w-0">
            <p className="text-sm font-semibold text-[hsl(var(--foreground))] truncate">AINOS</p>
            <p className="text-xs text-[hsl(var(--muted-foreground))] truncate">Admin console</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        <p className="px-3 py-2 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
          Workspace
        </p>
        {navItems.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname?.startsWith(item.href));
          const isSuites = item.expandable;
          return (
            <div key={item.href}>
              <div className="flex items-center">
                <Link
                  href={item.href}
                  onClick={onClose}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors flex-1 min-w-0 ${
                    isActive
                      ? 'bg-violet-100 text-violet-600 border border-violet-200'
                      : 'text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--secondary))] hover:text-[hsl(var(--foreground))]'
                  }`}
                >
                  <item.icon className="w-5 h-5 flex-shrink-0" />
                  <span className="text-sm font-medium flex-1">{item.label}</span>
                  {item.badge && pendingCount > 0 && (
                    <span className="px-2 py-0.5 text-xs font-medium bg-violet-100 text-violet-600 rounded-full">
                      {pendingCount}
                    </span>
                  )}
                </Link>
                {isSuites && (
                  <button
                    onClick={() => setSuitesOpen(open => !open)}
                    aria-label={suitesOpen ? 'Collapse suites' : 'Expand suites'}
                    aria-expanded={suitesOpen}
                    className="p-2 ml-1 rounded-lg text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--secondary))] hover:text-[hsl(var(--foreground))]"
                  >
                    <ChevronDown className={`w-4 h-4 transition-transform ${suitesOpen ? 'rotate-180' : ''}`} />
                  </button>
                )}
              </div>

              {/* The twelve suites, listed the same way the customer dashboard
                  groups them. Names come from the shared catalogue, so a rename
                  in one place shows up here rather than going stale. */}
              {isSuites && suitesOpen && (
                <div className="mt-1 mb-1 ml-5 pl-3 border-l border-[hsl(var(--border))] space-y-0.5 max-h-[45vh] overflow-y-auto">
                  {SUITES.map((suite) => {
                    const href = `/dashboard/suites/${suite.key}`;
                    const childActive = pathname === href;
                    return (
                      <Link
                        key={suite.key}
                        href={href}
                        onClick={onClose}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                          childActive
                            ? 'bg-violet-100 text-violet-600'
                            : 'text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--secondary))] hover:text-[hsl(var(--foreground))]'
                        }`}
                      >
                        <SuiteIcon suiteKey={suite.key} className="w-3.5 h-3.5 flex-shrink-0" />
                        <span className="truncate">{suite.shortTitle}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Help Card */}
      <div className="p-3">
        <div className="bg-violet-100/70 border border-violet-200 rounded-xl p-4">
          <div className="flex items-start gap-2 mb-2">
            <HelpCircle className="w-5 h-5 text-violet-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-[hsl(var(--foreground))]">Big ideas. Real progress.</p>
              <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                A little clarity goes a long way. Your team is here to help.
              </p>
            </div>
          </div>
          {/* Removed: a "Visit help center" button with no handler and no target.
              A control that goes nowhere reads as broken to an operator. */}
        </div>
      </div>

      {/* User Profile */}
      <div className="p-3 border-t border-[hsl(var(--border))]">
        <div className="flex items-center gap-3 px-3 py-2">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-600 to-violet-700 flex items-center justify-center flex-shrink-0">
            <span className="text-sm font-medium text-white">
              {user?.name?.charAt(0) || user?.email?.charAt(0) || 'A'}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-[hsl(var(--foreground))] truncate">
              {user?.name || 'Admin'}
            </p>
            <p className="text-xs text-[hsl(var(--muted-foreground))] truncate">
              Workspace admin
            </p>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && onClose && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Desktop: always visible fixed sidebar */}
      <aside className="hidden lg:flex fixed left-0 top-0 h-screen w-64 bg-white border-r border-[hsl(var(--border))] flex-col z-40">
        {sidebarContent}
      </aside>

      {/* Mobile: slide-in drawer */}
      <aside
        className={`flex lg:hidden fixed left-0 top-0 h-screen w-72 max-w-[85vw] bg-white border-r border-[hsl(var(--border))] flex-col z-50 transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </aside>
    </>
  );
}