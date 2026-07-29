'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ChevronRight, LayoutDashboard, Users, Inbox, Banknote } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { EscrowDashboardTab } from '@/components/escrow/EscrowDashboardTab';
import { MatchCard } from '@/components/MatchCard';
import type { MatchCardProps } from '@/components/MatchCard';
import { ActivityFeed } from '@/components/dashboard/founder/ActivityFeed';
import type { ActivityItem } from '@/components/dashboard/founder/ActivityFeed';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { initials } from '@/lib/utils';
import { LoadingSkeleton } from '@/components/dashboard/LoadingSkeleton';

interface PortfolioConnection {
  id: string;
  name: string;
  role: string;
  company?: string;
  connectedAt?: string;
}

type InvestorTab = 'dealflow' | 'portfolio' | 'activity' | 'escrow';

export function InvestorDashboard({ userName }: { userName: string }) {
  const [activeTab, setActiveTab] = useState<InvestorTab>('dealflow');
  const [dealFlowMatches, setDealFlowMatches] = useState<MatchCardProps[]>([]);
  const [portfolioConnections, setPortfolioConnections] = useState<PortfolioConnection[]>([]);
  const [activityItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/dashboard/investor')
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (!data) return;
        const matches: MatchCardProps[] = (data.pipeline ?? []).map((m: {
          id: string;
          target?: { id: string; name?: string; role?: string; image?: string };
        }) => ({
          id: m.id,
          name: m.target?.name ?? 'Unknown',
          role: m.target?.role ?? 'founder',
          photoUrl: m.target?.image ?? undefined,
        }));
        setDealFlowMatches(matches);
        setPortfolioConnections(data.portfolio ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const tabDef: { id: InvestorTab; label: string; icon: React.ElementType }[] = [
    { id: 'dealflow', label: 'Deal Flow', icon: LayoutDashboard },
    { id: 'portfolio', label: 'Portfolio', icon: Users },
    { id: 'activity', label: 'Activity', icon: Inbox },
    { id: 'escrow', label: 'Escrow', icon: Banknote },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div
        role="tablist"
        aria-label="Investor dashboard sections"
        className="flex gap-1 bg-neutral-100 rounded-xl p-1"
      >
        {tabDef.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={activeTab === id}
            aria-controls={`investor-panel-${id}`}
            onClick={() => setActiveTab(id)}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-sm font-medium transition-colors duration-fast',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-inset',
              activeTab === id
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-500 hover:text-neutral-700',
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      {/* Deal Flow panel */}
      <section
        id="investor-panel-dealflow"
        role="tabpanel"
        aria-labelledby="tab-dealflow"
        hidden={activeTab !== 'dealflow'}
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-neutral-900">Deal Flow</h2>
          <Link href="/feed" className="text-sm text-primary-600 hover:underline flex items-center gap-1">
            Browse all <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Pipeline summary bar */}
        {!loading && dealFlowMatches.length > 0 && (
          <div className="flex gap-2 mb-4 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-50 text-primary-700 text-xs font-medium">
              Pipeline
              <span className="bg-primary-100 text-primary-800 rounded-full px-1.5 py-0.5 text-xs font-semibold">
                {dealFlowMatches.length}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 text-neutral-600 text-xs font-medium">
              Portfolio
              <span className="bg-neutral-200 text-neutral-700 rounded-full px-1.5 py-0.5 text-xs font-semibold">
                {portfolioConnections.length}
              </span>
            </span>
          </div>
        )}

        {loading ? (
          <LoadingSkeleton rows={3} height="h-32" />
        ) : dealFlowMatches.length === 0 ? (
          <div className="bg-white rounded-xl border border-neutral-200 shadow-xs p-10 text-center">
            <p className="text-sm text-neutral-500 mb-2">No deal flow matches yet.</p>
            <Link href="/feed">
              <Button variant="primary" size="sm">Find opportunities</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
            {dealFlowMatches.map((m) => (
              <MatchCard key={m.id} {...m} />
            ))}
          </div>
        )}
      </section>

      {/* Portfolio Connections panel */}
      <section
        id="investor-panel-portfolio"
        role="tabpanel"
        aria-labelledby="tab-portfolio"
        hidden={activeTab !== 'portfolio'}
      >
        <h2 className="text-base font-semibold text-neutral-900 mb-4">Portfolio Connections</h2>
        {loading ? (
          <LoadingSkeleton rows={4} height="h-16" />
        ) : portfolioConnections.length === 0 ? (
          <div className="bg-white rounded-xl border border-neutral-200 shadow-xs p-10 text-center">
            <p className="text-sm text-neutral-500">No portfolio connections yet.</p>
            <p className="text-xs text-neutral-400 mt-1">Accepted connections with founders and suppliers appear here.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {portfolioConnections.map((conn) => (
              <li
                key={conn.id}
                className="flex items-center gap-3 bg-white rounded-xl border border-neutral-200 shadow-xs p-4"
              >
                <Avatar className="h-10 w-10 shrink-0">
                  <AvatarFallback className="text-sm bg-primary-100 text-primary-700 font-semibold">
                    {initials(conn.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-neutral-900 truncate">{conn.name}</p>
                  {conn.company && <p className="text-xs text-neutral-500 truncate">{conn.company}</p>}
                  {conn.connectedAt && (
                    <p className="text-xs text-neutral-400 mt-0.5">
                      Connected {new Date(conn.connectedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  )}
                </div>
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 capitalize shrink-0">
                  {conn.role}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Activity panel */}
      <section
        id="investor-panel-activity"
        role="tabpanel"
        aria-labelledby="tab-activity"
        hidden={activeTab !== 'activity'}
      >
        <h2 className="text-base font-semibold text-neutral-900 mb-4">Recent activity</h2>
        <ActivityFeed initialItems={activityItems} />
      </section>

      {/* Escrow panel */}
      <section
        id="investor-panel-escrow"
        role="tabpanel"
        aria-labelledby="tab-escrow"
        hidden={activeTab !== 'escrow'}
      >
        <EscrowDashboardTab viewerRole="counterparty" viewerName={userName} />
      </section>
    </div>
  );
}
