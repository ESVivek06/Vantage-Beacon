'use client';

import { useState, useEffect } from 'react';
import { Building2, Users, FolderOpen } from 'lucide-react';
import { LoadingSkeleton } from '@/components/dashboard/LoadingSkeleton';

interface EntityRow {
  id: string;
  name: string;
  type: 'company' | 'project' | 'person';
  status?: string;
  updatedAt?: string;
}

interface PlatformStat {
  label: string;
  value: string | number;
}

interface StakeholderDashboardProps {
  userName: string;
}

const TYPE_ICONS: Record<string, React.ElementType> = {
  company: Building2,
  project: FolderOpen,
  person: Users,
};

export function StakeholderDashboard({ userName }: StakeholderDashboardProps) {
  const [entities, setEntities] = useState<EntityRow[]>([]);
  const [stats, setStats] = useState<PlatformStat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/dashboard/stakeholder')
      .then((r) => r.ok ? r.json() : null)
      .then((d) => {
        if (!d) return;
        setEntities(d.entities ?? []);
        setStats(d.stats ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-display-sm font-bold text-neutral-900">Welcome, {userName}</h1>
        <p className="text-sm text-neutral-500 mt-1">Read-only overview of your platform entities.</p>
      </div>

      {/* KPI cards */}
      {loading ? (
        <LoadingSkeleton rows={1} height="h-24" />
      ) : stats.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {stats.map((s) => (
            <div key={s.label} className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
              <p className="text-xs text-neutral-500 mb-1">{s.label}</p>
              <p className="text-2xl font-bold text-neutral-900">{s.value}</p>
            </div>
          ))}
        </div>
      ) : null}

      {/* Entity table */}
      <section aria-labelledby="entity-table-heading">
        <h2 id="entity-table-heading" className="text-base font-semibold text-neutral-900 mb-4">
          Entities
        </h2>
        {loading ? (
          <LoadingSkeleton rows={5} height="h-14" />
        ) : entities.length === 0 ? (
          <div className="text-center py-12 rounded-xl border border-dashed border-neutral-200 bg-neutral-50">
            <p className="text-sm text-neutral-500">No entities to display.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xs">
            <table className="min-w-full divide-y divide-neutral-100">
              <thead className="bg-neutral-50">
                <tr>
                  <th scope="col" className="py-3 pl-4 pr-3 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wide">
                    Name
                  </th>
                  <th scope="col" className="py-3 px-3 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wide">
                    Type
                  </th>
                  <th scope="col" className="py-3 px-3 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wide">
                    Status
                  </th>
                  <th scope="col" className="py-3 pl-3 pr-4 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wide">
                    Updated
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {entities.map((entity) => {
                  const Icon = TYPE_ICONS[entity.type] ?? Users;
                  return (
                    <tr key={entity.id} className="hover:bg-neutral-50 transition-colors">
                      <td className="py-3 pl-4 pr-3 text-sm font-medium text-neutral-900">
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
                          {entity.name}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-neutral-600 capitalize">{entity.type}</td>
                      <td className="py-3 px-3">
                        {entity.status && (
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 capitalize">
                            {entity.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-xs text-neutral-400">
                        {entity.updatedAt
                          ? new Date(entity.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
