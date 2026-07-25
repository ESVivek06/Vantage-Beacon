'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { Send, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProposalStatusWidget, ProposalSummary, ProposalStatus } from '@/components/supplier/ProposalStatusWidget';
import { cn } from '@/lib/utils';

const STATUS_FILTERS: Array<{ value: 'all' | ProposalStatus; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'sent', label: 'Sent' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'rejected', label: 'Rejected' },
];

export default function ProposalsPage() {
  const { data: session } = useSession();
  const [proposals, setProposals] = useState<ProposalSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | ProposalStatus>('all');

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/proposals');
        if (res.ok) {
          const data = await res.json();
          setProposals(data.proposals ?? []);
        }
      } catch {
        // non-blocking
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const role = (session?.user as { role?: string })?.role;
  if (role && role !== 'supplier') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <p className="text-neutral-500 text-sm">Proposals are only available to suppliers.</p>
      </div>
    );
  }

  const filtered =
    filter === 'all' ? proposals : proposals.filter((p) => p.status === filter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-display-md font-bold text-neutral-900">Proposals</h1>
          <p className="text-neutral-500 mt-1">Track and manage your submitted proposals</p>
        </div>
        <Button variant="primary" size="md" asChild>
          <Link href="/proposals/new">
            <Send className="h-4 w-4" />
            New proposal
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Main list */}
        <div>
          {/* Status filter bar */}
          <div
            className="flex gap-2 mb-5 overflow-x-auto pb-1 scrollbar-hide"
            role="tablist"
            aria-label="Filter proposals by status"
          >
            {STATUS_FILTERS.map((sf) => {
              const count =
                sf.value === 'all'
                  ? proposals.length
                  : proposals.filter((p) => p.status === sf.value).length;
              return (
                <button
                  key={sf.value}
                  role="tab"
                  aria-selected={filter === sf.value}
                  onClick={() => setFilter(sf.value)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border whitespace-nowrap transition-colors',
                    filter === sf.value
                      ? 'bg-primary-600 text-white border-primary-600'
                      : 'border-neutral-200 text-neutral-700 hover:border-neutral-300 bg-neutral-0',
                  )}
                >
                  {sf.label}
                  {count > 0 && (
                    <span
                      className={cn(
                        'text-xs rounded-full px-1.5 py-0 min-w-[1.25rem] text-center',
                        filter === sf.value
                          ? 'bg-white/20 text-white'
                          : 'bg-neutral-100 text-neutral-500',
                      )}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-24 rounded-lg animate-pulse bg-neutral-100" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-20 rounded-xl border border-dashed border-neutral-200">
              <Filter className="h-12 w-12 mx-auto mb-4 text-neutral-200" />
              <p className="text-sm font-medium text-neutral-500">No proposals match this filter</p>
              <button
                onClick={() => setFilter('all')}
                className="mt-2 text-sm text-primary-600 hover:underline"
              >
                Clear filter
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((p) => (
                <ProposalListRow key={p.id} proposal={p} />
              ))}
            </div>
          )}
        </div>

        {/* Sidebar widget */}
        <aside className="hidden lg:block">
          <ProposalStatusWidget proposals={proposals} />
        </aside>
      </div>
    </div>
  );
}

// ─── Full-width proposal row (for list view) ──────────────────────────────────

const STATUS_BADGE_MAP: Record<ProposalStatus, { variant: React.ComponentProps<typeof Badge>['variant']; label: string }> = {
  draft: { variant: 'neutral', label: 'Draft' },
  sent: { variant: 'primary', label: 'Sent' },
  under_review: { variant: 'accent', label: 'Under Review' },
  accepted: { variant: 'success', label: 'Accepted' },
  rejected: { variant: 'error', label: 'Rejected' },
  withdrawn: { variant: 'neutral', label: 'Withdrawn' },
};

function ProposalListRow({ proposal }: { proposal: ProposalSummary }) {
  const config = STATUS_BADGE_MAP[proposal.status];

  return (
    <Link
      href={`/proposals/${proposal.id}`}
      className="block bg-neutral-0 border border-neutral-200 rounded-lg px-5 py-4 hover:shadow-sm hover:border-neutral-300 transition-all duration-fast group"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-neutral-900 truncate group-hover:text-primary-700 transition-colors">
            {proposal.opportunityTitle}
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5 truncate">To: {proposal.recipientName}</p>
        </div>
        <Badge variant={config.variant}>{config.label}</Badge>
      </div>

      <div className="flex items-center gap-4 mt-3">
        <span className="text-sm font-medium text-neutral-700">
          {proposal.currency} {parseFloat(proposal.budgetAmount).toLocaleString()}
        </span>
        {proposal.sentAt && (
          <span className="text-xs text-neutral-400">
            Sent{' '}
            {new Date(proposal.sentAt).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
            })}
          </span>
        )}
        <span className="text-xs text-neutral-400 ml-auto">
          Updated{' '}
          {new Date(proposal.updatedAt).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
          })}
        </span>
      </div>
    </Link>
  );
}
