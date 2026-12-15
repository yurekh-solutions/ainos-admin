'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Bell, Command, Menu } from 'lucide-react';

interface TopBarProps {
  user: { email: string; name?: string } | null;
  title?: string;
  subtitle?: string;
  onMenuToggle?: () => void;
  // Real count of companies awaiting review. The bell used to render a purple
  // dot that was hardcoded on, signalling an unread item that never existed.
  pendingCount?: number;
}

export default function TopBar({ user, title = 'Overview', subtitle = 'Workspace', onMenuToggle, pendingCount = 0 }: TopBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // The visible hint must actually do something: ⌘K/Ctrl-K focuses the field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const submitSearch = () => {
    const term = query.trim();
    // The box used to accept typing and discard it. It now drives the companies
    // list, which is the only dataset here that a search is meaningful against.
    router.push(term ? `/dashboard/companies?search=${encodeURIComponent(term)}` : '/dashboard/companies');
  };

  return (
    <header className="sticky top-0 z-30 bg-[hsl(var(--background))]/80 backdrop-blur-xl border-b border-[hsl(var(--border))]">
      <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-6 py-3">
        {/* Left: Hamburger + Breadcrumb */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            onClick={onMenuToggle}
            className="lg:hidden p-2 -ml-1 rounded-xl hover:bg-[hsl(var(--secondary))] transition-colors shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5 text-[hsl(var(--muted-foreground))]" />
          </button>
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="hidden md:inline text-[hsl(var(--muted-foreground))] shrink-0">{subtitle}</span>
            <span className="hidden md:inline text-[hsl(var(--muted-foreground))]">/</span>
            <span className="text-[hsl(var(--foreground))] font-medium truncate">{title}</span>
          </div>
        </div>

        {/* Right: Search + Notifications + Avatar */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--muted-foreground))]" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submitSearch()}
              placeholder="Search companies..."
              aria-label="Search companies"
              className="w-28 sm:w-48 md:w-56 lg:w-64 pl-8 sm:pl-9 pr-2 md:pr-16 py-2 bg-[hsl(var(--secondary))] border border-[hsl(var(--border))] rounded-xl text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-[#5b21b6]/40 focus:border-[#5b21b6]"
            />
            <div className="hidden md:flex absolute right-3 top-1/2 -translate-y-1/2 items-center gap-1 text-xs text-[hsl(var(--muted-foreground))]">
              <Command className="w-3 h-3" />
              <span>K</span>
            </div>
          </div>

          {/* Pending approvals: a real destination and a real number */}
          <button
            onClick={() => router.push('/dashboard/companies?status=pending')}
            className="relative p-2 rounded-xl hover:bg-[hsl(var(--secondary))] transition-colors"
            aria-label={`${pendingCount} companies awaiting review`}
            title={`${pendingCount} companies awaiting review`}
          >
            <Bell className="w-5 h-5 text-[hsl(var(--muted-foreground))]" />
            {pendingCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-[#5b21b6] rounded-full text-[10px] font-semibold text-white flex items-center justify-center">
                {pendingCount}
              </span>
            )}
          </button>

          {/* Avatar */}
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-600 to-violet-700 flex items-center justify-center shrink-0">
            <span className="text-sm font-medium text-white">
              {user?.name?.charAt(0) || user?.email?.charAt(0) || 'A'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}