'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Send, Search, TrendingUp, MessageSquare, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MatchCard } from '@/components/MatchCard';
import type { MatchCardProps } from '@/components/MatchCard';
import { LoadingSkeleton } from '@/components/dashboard/LoadingSkeleton';

interface Contract {
  id: string;
  title: string;
  status: string;
  counterpartyName?: string;
  valuePence?: number;
}

interface Dispute {
  id: string;
  description: string;
  createdAt: string;
}

interface SupplierDashboardProps {
  userName: string;
  /** SSR-injected earnings in pence — not stored in client state beyond render */
  earningsPence?: number;
  disputes?: Dispute[];
  disputeBannerEnabled?: boolean;
}

export function SupplierDashboard({
  userName,
  earningsPence: earningsPenceProp,
  disputes: disputesProp,
  disputeBannerEnabled: disputeBannerEnabledProp,
}: SupplierDashboardProps) {
  const [matches, setMatches] = useState<MatchCardProps[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [earningsPence, setEarningsPence] = useState<number | undefined>(earningsPenceProp);
  const [disputes, setDisputes] = useState<Dispute[]>(disputesProp ?? []);
  const [disputeBannerEnabled, setDisputeBannerEnabled] = useState(disputeBannerEnabledProp ?? false);

  useEffect(() => {
    async function load() {
      try {
        const [dashRes, contractRes] = await Promise.allSettled([
          fetch('/api/dashboard/supplier'),
          fetch('/api/escrow?limit=5'),
        ]);
        if (dashRes.status === 'fulfilled' && dashRes.value.ok) {
          const d = await dashRes.value.json();
          if (typeof d.earningsPence === 'number') setEarningsPence(d.earningsPence);
          if (Array.isArray(d.disputes)) setDisputes(d.disputes);
          if (typeof d.disputeBannerEnabled === 'boolean') setDisputeBannerEnabled(d.disputeBannerEnabled);
          if (Array.isArray(d.matches)) setMatches(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            d.matches.map((m: any) => ({
              id: m.id,
              name: m.target?.name ?? 'Unknown',
              role: m.target?.role ?? 'founder',
              photoUrl: m.target?.image ?? undefined,
            }))
          );
        }
        if (contractRes.status === 'fulfilled' && contractRes.value.ok) {
          const d = await contractRes.value.json();
          setContracts(d.escrows ?? []);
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
  const earningsGBP = earningsPence != null ? (earningsPence / 100).toFixed(2) : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* DisputeBanner — conditional, feature-flagged */}
      {disputeBannerEnabled && disputes.length > 0 && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4"
        >
          <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-amber-800">
              {disputes.length} active dispute{disputes.length !== 1 ? 's' : ''}
            </p>
            <p className="text-xs text-amber-700 mt-0.5">
              Review and respond to keep your supplier rating in good standing.
            </p>
            <Link
              href="/disputes"
              className="mt-2 inline-block text-xs font-medium text-amber-800 underline hover:no-underline"
            >
              View disputes →
            </Link>
          </div>
        </div>
      )}

      {/* Welcome + Earnings (SSR value — not held in client state) */}
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display-sm font-bold text-neutral-900">Good to see you, {firstName}</h1>
          <p className="text-sm text-neutral-500 mt-1">Here&apos;s your supplier activity at a glance.</p>
        </div>
        {earningsGBP != null && (
          <div className="bg-white border border-neutral-200 rounded-xl p-4 text-right shadow-xs">
            <p className="text-xs text-neutral-500 mb-0.5">Total earnings</p>
            <p className="text-2xl font-bold text-neutral-900">£{earningsGBP}</p>
          </div>
        )}
      </div>

      {/* Quick actions */}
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

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Matches */}
        <section aria-labelledby="supplier-matches-heading">
          <div className="flex items-center justify-between mb-4">
            <h2 id="supplier-matches-heading" className="text-base font-semibold text-neutral-900">
              New Matches
            </h2>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/matches">See all</Link>
            </Button>
          </div>
          {loading ? (
            <LoadingSkeleton rows={2} height="h-48" />
          ) : matches.length === 0 ? (
            <div className="text-center py-12 rounded-xl border border-dashed border-neutral-200 bg-neutral-50">
              <Search className="h-10 w-10 mx-auto mb-3 text-neutral-300" aria-hidden="true" />
              <p className="text-sm font-medium text-neutral-500">No new matches yet</p>
              <p className="text-xs text-neutral-400 mt-1">Complete your profile to improve match quality</p>
              <Button variant="secondary" size="sm" className="mt-4" asChild>
                <Link href="/profile">Update profile</Link>
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {matches.map((m) => <MatchCard key={m.id} {...m} />)}
            </div>
          )}
        </section>

        {/* Active contracts */}
        <aside aria-labelledby="supplier-contracts-heading">
          <h2 id="supplier-contracts-heading" className="text-base font-semibold text-neutral-900 mb-4">
            Active Contracts
          </h2>
          {loading ? (
            <LoadingSkeleton rows={3} height="h-16" />
          ) : contracts.length === 0 ? (
            <div className="text-center py-8 rounded-xl border border-dashed border-neutral-200 bg-neutral-50">
              <p className="text-sm text-neutral-500">No active contracts</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {contracts.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between bg-white border border-neutral-200 rounded-xl p-3 shadow-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-neutral-900 truncate">{c.title}</p>
                    {c.counterpartyName && (
                      <p className="text-xs text-neutral-500 truncate">{c.counterpartyName}</p>
                    )}
                  </div>
                  <span className="ml-2 text-xs font-medium px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 capitalize shrink-0">
                    {c.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
