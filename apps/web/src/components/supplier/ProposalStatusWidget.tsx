'use client';

import { useState } from 'react';
import {
  Send,
  Eye,
  CheckCircle2,
  XCircle,
  ChevronRight,
  Clock,
  FileText,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { cn } from '@/lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────

export type ProposalStatus = 'draft' | 'sent' | 'under_review' | 'accepted' | 'rejected' | 'withdrawn';

export interface ProposalSummary {
  id: string;
  opportunityTitle: string;
  recipientName: string;
  recipientRole: string;
  status: ProposalStatus;
  budgetAmount: string;
  currency: string;
  sentAt: string | null;
  updatedAt: string;
}

// ─── Status config ────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<
  ProposalStatus,
  {
    label: string;
    badgeVariant: 'neutral' | 'primary' | 'accent' | 'success' | 'error' | 'secondary';
    icon: React.ElementType;
    description: string;
  }
> = {
  draft: {
    label: 'Draft',
    badgeVariant: 'neutral',
    icon: FileText,
    description: 'Not yet sent',
  },
  sent: {
    label: 'Sent',
    badgeVariant: 'primary',
    icon: Send,
    description: 'Awaiting response',
  },
  under_review: {
    label: 'Under Review',
    badgeVariant: 'accent',
    icon: Eye,
    description: 'Being considered',
  },
  accepted: {
    label: 'Accepted',
    badgeVariant: 'success',
    icon: CheckCircle2,
    description: 'Proposal accepted',
  },
  rejected: {
    label: 'Rejected',
    badgeVariant: 'error',
    icon: XCircle,
    description: 'Not selected',
  },
  withdrawn: {
    label: 'Withdrawn',
    badgeVariant: 'neutral',
    icon: XCircle,
    description: 'You withdrew this',
  },
};

// ─── Funnel counts ────────────────────────────────────────────────────────────

interface FunnelStep {
  status: ProposalStatus;
  count: number;
  label: string;
  icon: React.ElementType;
  color: string;
}

function ProposalFunnel({ proposals }: { proposals: ProposalSummary[] }) {
  const counts: Record<ProposalStatus, number> = {
    draft: 0,
    sent: 0,
    under_review: 0,
    accepted: 0,
    rejected: 0,
    withdrawn: 0,
  };
  for (const p of proposals) counts[p.status]++;

  const steps: FunnelStep[] = [
    { status: 'sent', count: counts.sent, label: 'Sent', icon: Send, color: 'text-primary-600 bg-primary-50' },
    {
      status: 'under_review',
      count: counts.under_review,
      label: 'Under Review',
      icon: Eye,
      color: 'text-accent-600 bg-accent-50',
    },
    {
      status: 'accepted',
      count: counts.accepted,
      label: 'Accepted',
      icon: CheckCircle2,
      color: 'text-success-600 bg-success-50',
    },
    {
      status: 'rejected',
      count: counts.rejected,
      label: 'Rejected',
      icon: XCircle,
      color: 'text-neutral-500 bg-neutral-100',
    },
  ];

  return (
    <div className="grid grid-cols-4 gap-2" role="list" aria-label="Proposal pipeline summary">
      {steps.map((step, idx) => {
        const Icon = step.icon;
        const isLast = idx === steps.length - 1;

        return (
          <div key={step.status} className="relative flex flex-col items-center text-center" role="listitem">
            <div className={cn('h-10 w-10 rounded-full flex items-center justify-center mb-2', step.color)}>
              <Icon className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-display-sm font-bold text-neutral-900 leading-none" aria-label={`${step.count} ${step.label}`}>
              {step.count}
            </span>
            <span className="text-2xs text-neutral-500 mt-0.5 leading-tight">{step.label}</span>

            {!isLast && (
              <div className="absolute top-5 left-[calc(50%+20px)] right-0 h-px bg-neutral-200" aria-hidden="true" />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Activity timeline row ────────────────────────────────────────────────────

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function ProposalRow({ proposal }: { proposal: ProposalSummary }) {
  const config = STATUS_CONFIG[proposal.status];
  const Icon = config.icon;

  return (
    <Link
      href={`/proposals/${proposal.id}`}
      className="group flex items-center gap-3 p-3 rounded-lg hover:bg-neutral-50 transition-colors duration-fast"
    >
      <div
        className={cn(
          'h-8 w-8 rounded-full flex items-center justify-center shrink-0',
          proposal.status === 'accepted' ? 'bg-success-100' : 'bg-neutral-100',
        )}
        aria-hidden="true"
      >
        <Icon
          className={cn(
            'h-4 w-4',
            proposal.status === 'accepted' ? 'text-success-600' : 'text-neutral-400',
          )}
        />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-neutral-900 truncate">{proposal.opportunityTitle}</p>
        <p className="text-xs text-neutral-500 truncate">{proposal.recipientName}</p>
      </div>

      <div className="flex flex-col items-end gap-1 shrink-0">
        <Badge variant={config.badgeVariant}>{config.label}</Badge>
        <div className="flex items-center gap-1 text-2xs text-neutral-400">
          <Clock className="h-2.5 w-2.5" aria-hidden="true" />
          {relativeTime(proposal.updatedAt)}
        </div>
      </div>

      <ChevronRight
        className="h-4 w-4 text-neutral-300 group-hover:text-neutral-500 transition-colors shrink-0"
        aria-hidden="true"
      />
    </Link>
  );
}

// ─── Main Widget ──────────────────────────────────────────────────────────────

interface ProposalStatusWidgetProps {
  proposals: ProposalSummary[];
  maxRows?: number;
}

export function ProposalStatusWidget({ proposals, maxRows = 5 }: ProposalStatusWidgetProps) {
  const [expanded, setExpanded] = useState(false);

  const active = proposals.filter((p) => p.status !== 'draft');
  const draft = proposals.filter((p) => p.status === 'draft');
  const displayed = expanded ? active : active.slice(0, maxRows);

  return (
    <section
      aria-labelledby="proposal-widget-heading"
      className="bg-neutral-0 border border-neutral-200 rounded-xl shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
        <div>
          <h2 id="proposal-widget-heading" className="text-md font-semibold text-neutral-900">
            My Proposals
          </h2>
          <p className="text-xs text-neutral-400 mt-0.5">
            {active.length} active · {draft.length} draft
          </p>
        </div>
        <Button variant="primary" size="sm" asChild>
          <Link href="/proposals/new">
            <Send className="h-3.5 w-3.5" />
            New proposal
          </Link>
        </Button>
      </div>

      {/* Pipeline funnel */}
      <div className="px-5 py-4 border-b border-neutral-100">
        <ProposalFunnel proposals={proposals} />
      </div>

      {/* Activity list */}
      {active.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <Send className="h-10 w-10 text-neutral-200 mx-auto mb-3" aria-hidden="true" />
          <p className="text-sm font-medium text-neutral-500">No proposals sent yet</p>
          <p className="text-xs text-neutral-400 mt-1">
            Browse opportunities and send your first proposal
          </p>
          <Button variant="secondary" size="sm" className="mt-4" asChild>
            <Link href="/opportunities">Browse opportunities</Link>
          </Button>
        </div>
      ) : (
        <div className="px-2 py-2">
          <div role="list" aria-label="Recent proposals">
            {displayed.map((p) => (
              <div key={p.id} role="listitem">
                <ProposalRow proposal={p} />
              </div>
            ))}
          </div>

          {active.length > maxRows && (
            <div className="px-3 pb-2">
              <button
                onClick={() => setExpanded((v) => !v)}
                className="w-full text-sm text-primary-600 hover:text-primary-700 hover:underline py-2 transition-colors"
              >
                {expanded ? 'Show less' : `Show all ${active.length} proposals`}
              </button>
            </div>
          )}
        </div>
      )}

      {draft.length > 0 && (
        <div className="border-t border-neutral-100 px-5 py-3">
          <Link
            href="/proposals?filter=draft"
            className="flex items-center justify-between text-sm text-neutral-500 hover:text-neutral-700 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              {draft.length} draft{draft.length !== 1 ? 's' : ''} saved
            </span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}
    </section>
  );
}
