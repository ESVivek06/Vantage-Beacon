'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MessageSquare,
  XCircle,
  Flag,
  Calendar,
  DollarSign,
  Target,
  FileText,
  ChevronDown,
  ChevronUp,
  Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ContractMilestone {
  label: string;
  dueDate: string;
  amount?: string;
}

export interface ContractTerms {
  id: string;
  proposalTitle: string;
  founderName: string;
  supplierName: string;
  scope: string;
  startDate: string;
  estimatedEndDate: string;
  totalBudget: string;
  currency: string;
  paymentSchedule: string;
  milestones: ContractMilestone[];
  revisionRounds: number;
  ipOwnership: string;
  confidentiality: boolean;
  governingLaw: string;
  createdAt: string;
}

interface ContractReviewViewProps {
  contract: ContractTerms;
  onAccept: () => Promise<void>;
  onRequestChanges: (note: string) => Promise<void>;
  onDecline: () => Promise<void>;
  onReport: () => void;
}

// ─── Key term card ────────────────────────────────────────────────────────────

function TermCard({
  icon: Icon,
  label,
  value,
  highlight = false,
  className,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  highlight?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-1.5 p-4 rounded-lg border',
        highlight ? 'border-primary-200 bg-primary-50' : 'border-neutral-200 bg-neutral-50',
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <Icon
          className={cn('h-4 w-4 shrink-0', highlight ? 'text-primary-600' : 'text-neutral-400')}
          aria-hidden="true"
        />
        <span className="text-xs font-medium text-neutral-500 uppercase tracking-wide">{label}</span>
      </div>
      <p className={cn('text-sm font-semibold', highlight ? 'text-primary-900' : 'text-neutral-800')}>{value}</p>
    </div>
  );
}

// ─── Changes request modal ────────────────────────────────────────────────────

function RequestChangesModal({
  onSubmit,
  onClose,
}: {
  onSubmit: (note: string) => Promise<void>;
  onClose: () => void;
}) {
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const MAX = 1000;

  async function handleSubmit() {
    if (!note.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit(note);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 bg-neutral-900/60 backdrop-blur-[2px] z-40"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-[520px] mx-4 bg-neutral-0 rounded-2xl shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="changes-dialog-title"
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 id="changes-dialog-title" className="text-lg font-bold text-neutral-900">
              Request Changes
            </h2>
            <button
              onClick={onClose}
              className="h-8 w-8 flex items-center justify-center rounded text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 transition-colors"
              aria-label="Close"
            >
              <XCircle className="h-5 w-5" />
            </button>
          </div>

          <p className="text-sm text-neutral-500 mb-4">
            Describe what you'd like changed. Your note will be shared with the other party to
            discuss before a revised contract is issued.
          </p>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="changes-note" className="text-sm font-medium text-neutral-700">
                Your changes requested
              </label>
              <span
                className={cn(
                  'text-xs tabular-nums',
                  note.length >= MAX ? 'text-error-600' : 'text-neutral-400',
                )}
              >
                {note.length}/{MAX}
              </span>
            </div>
            <textarea
              id="changes-note"
              rows={5}
              placeholder="e.g. Please update the milestone dates to allow 2 extra weeks, and clarify the IP ownership clause…"
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, MAX))}
              className="w-full rounded-sm border border-neutral-300 text-sm px-3 py-2.5 resize-none focus:outline-none focus:border-primary-500 focus:shadow-[0_0_0_3px_rgba(99,102,241,0.15)] placeholder:text-neutral-400"
            />
          </div>

          <div className="flex gap-3 justify-end mt-5">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!note.trim() || submitting}
              onClick={handleSubmit}
            >
              {submitting ? 'Sending…' : 'Send request'}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

// ─── Decline confirm modal ────────────────────────────────────────────────────

function DeclineConfirmModal({
  onConfirm,
  onClose,
}: {
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);

  async function handleConfirm() {
    setSubmitting(true);
    try {
      await onConfirm();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 bg-neutral-900/60 backdrop-blur-[2px] z-40"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-[400px] mx-4 bg-neutral-0 rounded-2xl shadow-2xl p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="decline-dialog-title"
      >
        <div className="flex flex-col items-center text-center">
          <div className="h-12 w-12 rounded-full bg-error-50 flex items-center justify-center mb-4">
            <XCircle className="h-6 w-6 text-error-600" aria-hidden="true" />
          </div>
          <h2 id="decline-dialog-title" className="text-lg font-bold text-neutral-900 mb-2">
            Decline this contract?
          </h2>
          <p className="text-sm text-neutral-500 mb-6">
            The other party will be notified. You can still discuss alternative terms via the inbox.
          </p>
          <div className="flex gap-3 w-full">
            <Button variant="ghost" size="md" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="md"
              className="flex-1"
              disabled={submitting}
              onClick={handleConfirm}
            >
              {submitting ? 'Declining…' : 'Decline'}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

// ─── Main view ────────────────────────────────────────────────────────────────

export function ContractReviewView({
  contract,
  onAccept,
  onRequestChanges,
  onDecline,
  onReport,
}: ContractReviewViewProps) {
  const [milestonesOpen, setMilestonesOpen] = useState(false);
  const [showChangesModal, setShowChangesModal] = useState(false);
  const [showDeclineModal, setShowDeclineModal] = useState(false);
  const [actionState, setActionState] = useState<'idle' | 'accepting' | 'done'>('idle');

  async function handleAccept() {
    setActionState('accepting');
    try {
      await onAccept();
      setActionState('done');
    } catch {
      setActionState('idle');
    }
  }

  if (actionState === 'done') {
    return (
      <div className="flex flex-col items-center justify-center text-center py-20 px-6">
        <div className="h-16 w-16 rounded-full bg-success-100 flex items-center justify-center mb-5">
          <CheckCircle2 className="h-8 w-8 text-success-600" aria-hidden="true" />
        </div>
        <h2 className="text-display-sm font-bold text-neutral-900 mb-2">Contract accepted</h2>
        <p className="text-sm text-neutral-500 max-w-sm">
          {contract.founderName} has been notified. Check your inbox to start coordinating the project.
        </p>
        <Button variant="primary" size="md" className="mt-6" asChild>
          <a href="/messages">Open inbox</a>
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Page header */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="accent">Contract Review</Badge>
            <span className="text-xs text-neutral-400">
              Issued{' '}
              {new Date(contract.createdAt).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>
          <h1 className="text-display-sm font-bold text-neutral-900">{contract.proposalTitle}</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Between <strong className="text-neutral-800">{contract.founderName}</strong> and{' '}
            <strong className="text-neutral-800">{contract.supplierName}</strong>
          </p>
        </div>

        {/* MVP no-escrow warning */}
        <div
          role="alert"
          className="flex items-start gap-3 px-4 py-3.5 rounded-lg border border-amber-200 bg-amber-50 border-l-4 border-l-accent-500 mb-6"
        >
          <AlertTriangle className="h-5 w-5 text-accent-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-neutral-800">Payments are not held in escrow</p>
            <p className="text-xs text-neutral-600 mt-0.5">
              V.B does not currently hold funds. Agree payment terms directly with the other party. If a
              dispute arises, use the Report button below.
            </p>
          </div>
        </div>

        {/* Key terms grid */}
        <section aria-labelledby="key-terms-heading" className="mb-6">
          <h2 id="key-terms-heading" className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-3">
            Key Terms
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <TermCard
              icon={DollarSign}
              label="Total budget"
              value={`${contract.currency} ${parseFloat(contract.totalBudget).toLocaleString()}`}
              highlight
            />
            <TermCard icon={Calendar} label="Start date" value={contract.startDate} />
            <TermCard icon={Calendar} label="End date" value={contract.estimatedEndDate} />
            <TermCard
              icon={Target}
              label="Revisions"
              value={`${contract.revisionRounds} round${contract.revisionRounds !== 1 ? 's' : ''}`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
            <TermCard icon={DollarSign} label="Payment schedule" value={contract.paymentSchedule} />
            <TermCard icon={FileText} label="IP ownership" value={contract.ipOwnership} />
          </div>
        </section>

        {/* Scope */}
        <section aria-labelledby="scope-heading" className="mb-6">
          <h2 id="scope-heading" className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-3">
            Scope of Work
          </h2>
          <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-4">
            <p className="text-sm text-neutral-700 whitespace-pre-line leading-relaxed">{contract.scope}</p>
          </div>
        </section>

        {/* Milestones (collapsible) */}
        {contract.milestones.length > 0 && (
          <section aria-labelledby="milestones-heading" className="mb-6">
            <button
              onClick={() => setMilestonesOpen((v) => !v)}
              className="flex items-center justify-between w-full text-left mb-3 group"
              aria-expanded={milestonesOpen}
              aria-controls="milestones-list"
            >
              <h2
                id="milestones-heading"
                className="text-xs font-semibold text-neutral-500 uppercase tracking-wide group-hover:text-neutral-700 transition-colors"
              >
                Milestones ({contract.milestones.length})
              </h2>
              {milestonesOpen ? (
                <ChevronUp className="h-4 w-4 text-neutral-400" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-neutral-400" aria-hidden="true" />
              )}
            </button>

            {milestonesOpen && (
              <ol id="milestones-list" className="space-y-2">
                {contract.milestones.map((m, idx) => (
                  <li
                    key={idx}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg border border-neutral-200 bg-neutral-0"
                  >
                    <span
                      className="h-6 w-6 rounded-full bg-primary-100 text-primary-700 text-xs font-bold flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      {idx + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-neutral-800">{m.label}</p>
                      {m.amount && (
                        <p className="text-xs text-neutral-500">
                          Payment: {contract.currency} {m.amount}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-neutral-500 shrink-0">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      {m.dueDate}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}

        {/* Legal */}
        <section aria-labelledby="legal-heading" className="mb-8">
          <h2 id="legal-heading" className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-3">
            Legal
          </h2>
          <div className="rounded-lg border border-neutral-200 divide-y divide-neutral-100">
            {[
              { label: 'Governing law', value: contract.governingLaw },
              {
                label: 'Confidentiality',
                value: contract.confidentiality ? 'NDA applies — do not share project details' : 'No NDA required',
              },
            ].map((row) => (
              <div key={row.label} className="flex items-center gap-4 px-4 py-3">
                <dt className="text-xs text-neutral-500 font-medium w-36 shrink-0">{row.label}</dt>
                <dd className="text-sm text-neutral-700">{row.value}</dd>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2 mt-3 px-1">
            <Info className="h-3.5 w-3.5 text-neutral-400 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs text-neutral-400">
              This is a platform-generated summary. V.B is not a party to this agreement and provides
              no legal advice.
            </p>
          </div>
        </section>

        {/* CTAs */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button
            variant="primary"
            size="lg"
            onClick={handleAccept}
            disabled={actionState !== 'idle'}
            className="flex-1 sm:flex-none"
          >
            <CheckCircle2 className="h-4 w-4" />
            {actionState === 'accepting' ? 'Accepting…' : 'Accept contract'}
          </Button>

          <Button
            variant="secondary"
            size="lg"
            onClick={() => setShowChangesModal(true)}
            disabled={actionState !== 'idle'}
            className="flex-1 sm:flex-none"
          >
            <MessageSquare className="h-4 w-4" />
            Request changes
          </Button>

          <Button
            variant="ghost"
            size="lg"
            onClick={() => setShowDeclineModal(true)}
            disabled={actionState !== 'idle'}
            className="flex-1 sm:flex-none text-error-600 border-error-200 hover:bg-error-50"
          >
            <XCircle className="h-4 w-4" />
            Decline
          </Button>
        </div>

        {/* Report link */}
        <div className="mt-6 pt-6 border-t border-neutral-100 flex justify-center">
          <button
            onClick={onReport}
            className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-error-600 transition-colors"
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            Report an issue with this contract
          </button>
        </div>
      </div>

      {showChangesModal && (
        <RequestChangesModal
          onSubmit={async (note) => {
            await onRequestChanges(note);
            setShowChangesModal(false);
          }}
          onClose={() => setShowChangesModal(false)}
        />
      )}

      {showDeclineModal && (
        <DeclineConfirmModal
          onConfirm={async () => {
            await onDecline();
            setShowDeclineModal(false);
          }}
          onClose={() => setShowDeclineModal(false)}
        />
      )}
    </>
  );
}
