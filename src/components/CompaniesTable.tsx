'use client';

import { useState } from 'react';
import { Building2, Eye } from 'lucide-react';
import Link from 'next/link';

interface Company {
  id: string;
  name: string;
  email: string;
  companyType: string;
  onboardingStatus: string;
  createdAt: string;
}

interface CompaniesTableProps {
  companies: Company[];
}

const statusColors: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-600',
  docs_submitted: 'bg-blue-50 text-blue-600',
  under_review: 'bg-violet-100 text-violet-600',
  approved: 'bg-green-50 text-green-700',
  rejected: 'bg-red-50 text-red-600',
  suspended: 'bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]',
};

const tabs = ['All', 'Pending', 'Approved', 'Rejected'];

export default function CompaniesTable({ companies }: CompaniesTableProps) {
  const [activeTab, setActiveTab] = useState('All');

  const filtered = activeTab === 'All'
    ? companies
    : companies.filter(c => c.onboardingStatus.toLowerCase() === activeTab.toLowerCase());

  return (
    <div className="bg-[hsl(var(--secondary))] border border-[hsl(var(--border))] rounded-2xl p-4 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">Recent Companies</h3>
          <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1">
            Workspaces ordered by most recent sign-up.
          </p>
        </div>
        {/* Pointed at /admin/onboarding, which is the document-approval queue - a
            different job. "All companies" belongs on the companies list. */}
        <Link
          href="/dashboard/companies"
          className="text-sm text-violet-600 hover:text-violet-600 font-medium flex items-center gap-1 shrink-0"
        >
          View all companies
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 mb-4 border-b border-[hsl(var(--border))] overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 sm:px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab
                ? 'text-violet-600 border-b-2 border-violet-400'
                : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]'
            }`}
          >
            {tab}
            {tab === 'Pending' && (
              <span className="ml-2 px-2 py-0.5 text-xs bg-violet-100 text-violet-600 rounded-full">
                {companies.filter(c => c.onboardingStatus === 'pending').length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="overflow-x-auto scrollbar-hide" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        <table className="w-full min-w-[680px]">
          <thead>
            <tr className="border-b border-[hsl(var(--border))]">
              <th className="text-left py-3 px-4 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                Name / Company
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                Email
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                Type
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                Status
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                Submitted
              </th>
              <th className="text-right py-3 px-4 text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[hsl(var(--muted-foreground))]">
                  <Building2 className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>No companies found</p>
                </td>
              </tr>
            ) : (
              filtered.map((company) => (
                <tr
                  key={company.id}
                  className="border-b border-[hsl(var(--border))] hover:bg-white transition-colors"
                >
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-violet-100 flex items-center justify-center">
                        <Building2 className="w-5 h-5 text-violet-600" />
                      </div>
                      <div>
                        {/* The name opens the company's own page: subscriptions,
                            credits, users and usage. The eye icon stays on
                            onboarding approval, which is a different job. */}
                        <Link
                          href={`/dashboard/companies/${company.id}`}
                          className="text-sm font-medium text-[hsl(var(--foreground))] hover:text-violet-600"
                        >
                          {company.name}
                        </Link>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-4 text-sm text-[hsl(var(--muted-foreground))]">
                    {company.email}
                  </td>
                  <td className="py-4 px-4 text-sm text-[hsl(var(--muted-foreground))] capitalize">
                    {company.companyType?.replace('_', ' ') || '-'}
                  </td>
                  <td className="py-4 px-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      statusColors[company.onboardingStatus] || 'bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]'
                    }`}>
                      {company.onboardingStatus.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-sm text-[hsl(var(--muted-foreground))]">
                    {new Date(company.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-4 px-4 text-right">
                    <Link
                      href={`/admin/onboarding?company=${company.id}`}
                      className="p-2 hover:bg-[hsl(var(--muted))] rounded-lg transition-colors inline-block"
                    >
                      <Eye className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}