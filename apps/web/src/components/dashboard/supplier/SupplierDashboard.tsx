'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Send, Search, TrendingUp, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProposalStatusWidget, ProposalSummary } from '@/components/supplier/ProposalStatusWidget';
import { MatchCard } from '@/components/MatchCard';
import type { MatchCardProps } from '@/components/MatchCard';

interface SupplierDashboardProps {
  userName: string;
}

export function SupplierDashboard({ userName }: SupplierDashboardProps) {
  const [proposals, setProposals] = useState<ProposalSummary[]>([]);
  const [matches, setMatches] = useState<MatchCardProps[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [propRes, matchRes] = await Promise.allSettled([
          fetch('/api/proposals'),
          fetch('/api/matches?limit=3'),
        ]);

        if (propRes.status === 'fulfilled' && propRes.value.ok) {
          const d = await propRes.value.json();
          setProposals(d.proposals ?? []);
        }
        if (matchRes.status === 'fulfilled' && matchRes.value.ok) {
          const d = await matchRes.value.json();
          setMatches(d.matches ?? []);
        }
      } catch {
        // non-blocking
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const firstName = userName.split(' ')[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Welcome */}
      <div className="mb-8">
        <h1 className="text-display-sm font-bold text-neutral-900">
          Good to see you, {firstName}
        </h1>
        <p className="text-neutral-500 mt-1 text-sm">
          Here&apos;s your supplier activity at a glance.
        </p>
      </div>

      {/* Quick action strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        {[
          { href: '/proposals/new', icon: Send, label: 'New proposal', color: 'text-primary-600 bg-primary-50 border-primary-200' },
          { href: '/opportunities', icon: Search, label: 'Browse opportunities', color: 'text-secondary-600 bg-secondary-50 border-secondary-200' },
          { href: '/proposals', icon: TrendingUp, label: 'My proposals', color: 'text-accent-600 bg-accent-50 border-accent-200' },
          { href: '/messages', icon: MessageSquare, label: 'Inbox', color: 'text-neutral-600 bg-neutral-50 border-neutral-200' },
        ].map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className={`flex flex-col items-center justify-center gap-2 p-4 rounded-xl border text-center hover:shadow-sm transition-all duration-fast ${action.color}`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="text-xs font-medium leading-tight">{action.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Left — Matches */}
        <div className="space-y-6">
          <section aria-labelledby="matches-heading">
            <div className="flex items-center justify-between mb-4">
              <h2 id="matches-heading" className="text-md font-semibold text-neutral-900">
                New Matches
              </h2>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/matches">See all</Link>
              </Button>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[...Array(2)].map((_, i) => (
                  <div key={i} className="h-48 rounded-lg animate-pulse bg-neutral-100" />
                ))}
              </div>
            ) : matches.length === 0 ? (
              <div className="text-center py-12 rounded-xl border border-dashed border-neutral-200 bg-neutral-50">
                <Search className="h-10 w-10 mx-auto mb-3 text-neutral-200" aria-hidden="true" />
                <p className="text-sm font-medium text-neutral-500">No new matches yet</p>
                <p className="text-xs text-neutral-400 mt-1">
                  Complete your profile to improve match quality
                </p>
                <Button variant="secondary" size="sm" className="mt-4" asChild>
                  <Link href="/profile">Update profile</Link>
                </Button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {matches.map((m) => (
                  <MatchCard key={m.id} {...m} />
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right — Proposals widget */}
        <aside aria-label="Proposal pipeline">
          <ProposalStatusWidget proposals={proposals} maxRows={4} />
        </aside>
      </div>
    </div>
  );
}
