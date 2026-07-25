'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  FileText,
  Clock,
  DollarSign,
  Paperclip,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Link as LinkIcon,
  X,
  Upload,
  Save,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ProposalDraft {
  opportunityId: string;
  opportunityTitle: string;
  recipientName: string;

  // Step 1 — Scope
  scopeTitle: string;
  scopeDescription: string;

  // Step 2 — Timeline
  startDate: string;
  estimatedDuration: string;
  durationUnit: 'days' | 'weeks' | 'months';
  milestones: Array<{ label: string; dueDate: string }>;

  // Step 3 — Pricing
  budgetType: 'fixed' | 'hourly' | 'retainer';
  budgetAmount: string;
  currency: 'GBP' | 'USD' | 'EUR' | 'INR';
  paymentSchedule: 'on_completion' | 'milestone' | 'upfront_50' | 'monthly';

  // Step 4 — Attachments
  portfolioLinks: string[];
  attachmentNames: string[]; // file names for display (actual upload handled by API)
}

interface ProposalWizardProps {
  opportunityId: string;
  opportunityTitle: string;
  recipientName: string;
  onSubmit: (draft: ProposalDraft) => Promise<void>;
  onSaveDraft?: (draft: ProposalDraft) => Promise<void>;
  onCancel: () => void;
  initialDraft?: Partial<ProposalDraft>;
}

// ─── Step indicator ───────────────────────────────────────────────────────────

const STEPS = [
  { id: 1, label: 'Scope', icon: FileText },
  { id: 2, label: 'Timeline', icon: Clock },
  { id: 3, label: 'Pricing', icon: DollarSign },
  { id: 4, label: 'Attachments', icon: Paperclip },
];

function StepBar({ current, completed }: { current: number; completed: Set<number> }) {
  return (
    <nav aria-label="Proposal submission steps" className="mb-8">
      <ol className="flex items-center gap-0">
        {STEPS.map((step, idx) => {
          const isActive = step.id === current;
          const isDone = completed.has(step.id);
          const isLast = idx === STEPS.length - 1;
          const Icon = step.icon;

          return (
            <li key={step.id} className={cn('flex items-center', !isLast && 'flex-1')}>
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className={cn(
                    'h-9 w-9 rounded-full flex items-center justify-center border-2 transition-all duration-normal',
                    isActive && 'border-primary-600 bg-primary-600 text-white shadow-focus-ring',
                    isDone && !isActive && 'border-success-500 bg-success-500 text-white',
                    !isActive && !isDone && 'border-neutral-200 bg-neutral-50 text-neutral-400',
                  )}
                  aria-current={isActive ? 'step' : undefined}
                >
                  {isDone && !isActive ? (
                    <CheckCircle2 className="h-4.5 w-4.5" aria-hidden="true" />
                  ) : (
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
                <span
                  className={cn(
                    'text-xs font-medium hidden sm:block',
                    isActive ? 'text-primary-700' : isDone ? 'text-success-700' : 'text-neutral-400',
                  )}
                >
                  {step.label}
                </span>
              </div>

              {!isLast && (
                <div
                  className={cn(
                    'h-0.5 flex-1 mx-2 rounded-full transition-colors duration-normal',
                    completed.has(step.id) ? 'bg-success-400' : 'bg-neutral-200',
                  )}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// ─── Auto-save indicator ──────────────────────────────────────────────────────

function AutoSaveIndicator({ state }: { state: 'idle' | 'saving' | 'saved' | 'error' }) {
  if (state === 'idle') return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full transition-all',
        state === 'saving' && 'text-neutral-400',
        state === 'saved' && 'text-success-600 bg-success-50',
        state === 'error' && 'text-error-600 bg-error-50',
      )}
    >
      {state === 'saving' && (
        <>
          <Save className="h-3 w-3 animate-pulse" aria-hidden="true" />
          Saving…
        </>
      )}
      {state === 'saved' && (
        <>
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          Draft saved
        </>
      )}
      {state === 'error' && (
        <>
          <AlertCircle className="h-3 w-3" aria-hidden="true" />
          Save failed
        </>
      )}
    </div>
  );
}

// ─── Character counter ────────────────────────────────────────────────────────

function CharCount({ current, max, warn = 0.8 }: { current: number; max: number; warn?: number }) {
  const ratio = current / max;
  return (
    <span
      className={cn(
        'text-xs tabular-nums',
        ratio >= 1 ? 'text-error-600 font-semibold' : ratio >= warn ? 'text-warning-600' : 'text-neutral-400',
      )}
      aria-label={`${current} of ${max} characters used`}
    >
      {current}/{max}
    </span>
  );
}

// ─── Step 1: Scope ────────────────────────────────────────────────────────────

const SCOPE_MAX = 2000;
const TITLE_MAX = 100;

function StepScope({
  draft,
  onChange,
  errors,
}: {
  draft: ProposalDraft;
  onChange: (patch: Partial<ProposalDraft>) => void;
  errors: Record<string, string>;
}) {
  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <Label htmlFor="scope-title">Proposal title</Label>
          <CharCount current={draft.scopeTitle.length} max={TITLE_MAX} />
        </div>
        <Input
          id="scope-title"
          placeholder="e.g. End-to-end brand identity package"
          value={draft.scopeTitle}
          onChange={(e) => onChange({ scopeTitle: e.target.value.slice(0, TITLE_MAX) })}
          error={!!errors.scopeTitle}
          aria-describedby={errors.scopeTitle ? 'scope-title-err' : undefined}
        />
        {errors.scopeTitle && (
          <p id="scope-title-err" className="mt-1 text-xs text-error-600 flex items-center gap-1">
            <AlertCircle className="h-3 w-3" /> {errors.scopeTitle}
          </p>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <Label htmlFor="scope-desc">Scope description</Label>
          <CharCount current={draft.scopeDescription.length} max={SCOPE_MAX} />
        </div>
        <textarea
          id="scope-desc"
          rows={8}
          placeholder="Describe what you'll deliver, how you'll approach the work, and why you're the right supplier for this opportunity…"
          value={draft.scopeDescription}
          onChange={(e) => onChange({ scopeDescription: e.target.value.slice(0, SCOPE_MAX) })}
          className={cn(
            'w-full rounded-sm border text-sm text-neutral-900 px-3 py-2.5 resize-y min-h-[160px]',
            'placeholder:text-neutral-400 transition-all focus:outline-none',
            errors.scopeDescription
              ? 'border-error-500 focus:shadow-[0_0_0_3px_rgba(239,68,68,0.2)]'
              : 'border-neutral-300 focus:border-primary-500 focus:shadow-[0_0_0_3px_rgba(99,102,241,0.15)]',
          )}
          aria-describedby={errors.scopeDescription ? 'scope-desc-err' : 'scope-desc-hint'}
        />
        <div className="flex items-center justify-between mt-1">
          <p id="scope-desc-hint" className="text-xs text-neutral-400">
            Be specific — founders and investors compare multiple proposals.
          </p>
          {errors.scopeDescription && (
            <p id="scope-desc-err" className="text-xs text-error-600 flex items-center gap-1">
              <AlertCircle className="h-3 w-3" /> {errors.scopeDescription}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Step 2: Timeline ─────────────────────────────────────────────────────────

const DURATION_UNITS: Array<{ value: 'days' | 'weeks' | 'months'; label: string }> = [
  { value: 'days', label: 'Days' },
  { value: 'weeks', label: 'Weeks' },
  { value: 'months', label: 'Months' },
];

function StepTimeline({
  draft,
  onChange,
  errors,
}: {
  draft: ProposalDraft;
  onChange: (patch: Partial<ProposalDraft>) => void;
  errors: Record<string, string>;
}) {
  function addMilestone() {
    onChange({ milestones: [...draft.milestones, { label: '', dueDate: '' }] });
  }

  function updateMilestone(idx: number, field: 'label' | 'dueDate', value: string) {
    const next = draft.milestones.map((m, i) => (i === idx ? { ...m, [field]: value } : m));
    onChange({ milestones: next });
  }

  function removeMilestone(idx: number) {
    onChange({ milestones: draft.milestones.filter((_, i) => i !== idx) });
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="start-date" className="mb-1.5 block">
            Estimated start date
          </Label>
          <Input
            id="start-date"
            type="date"
            value={draft.startDate}
            onChange={(e) => onChange({ startDate: e.target.value })}
            error={!!errors.startDate}
            min={new Date().toISOString().split('T')[0]}
          />
          {errors.startDate && (
            <p className="mt-1 text-xs text-error-600 flex items-center gap-1">
              <AlertCircle className="h-3 w-3" /> {errors.startDate}
            </p>
          )}
        </div>

        <div>
          <Label className="mb-1.5 block">Estimated duration</Label>
          <div className="flex gap-2">
            <Input
              type="number"
              min="1"
              max="999"
              placeholder="e.g. 6"
              value={draft.estimatedDuration}
              onChange={(e) => onChange({ estimatedDuration: e.target.value })}
              error={!!errors.estimatedDuration}
              className="w-24 flex-shrink-0"
              aria-label="Duration amount"
            />
            <div className="flex gap-1">
              {DURATION_UNITS.map((u) => (
                <button
                  key={u.value}
                  type="button"
                  onClick={() => onChange({ durationUnit: u.value })}
                  className={cn(
                    'flex-1 px-3 py-2 text-sm rounded-sm border transition-colors',
                    draft.durationUnit === u.value
                      ? 'border-primary-600 bg-primary-50 text-primary-700 font-medium'
                      : 'border-neutral-200 text-neutral-600 hover:border-neutral-300',
                  )}
                  aria-pressed={draft.durationUnit === u.value}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </div>
          {errors.estimatedDuration && (
            <p className="mt-1 text-xs text-error-600 flex items-center gap-1">
              <AlertCircle className="h-3 w-3" /> {errors.estimatedDuration}
            </p>
          )}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <Label className="block">Key milestones</Label>
            <p className="text-xs text-neutral-400 mt-0.5">Optional — helps build trust with founders</p>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={addMilestone} disabled={draft.milestones.length >= 8}>
            + Add milestone
          </Button>
        </div>

        {draft.milestones.length === 0 && (
          <p className="text-sm text-neutral-400 text-center py-6 rounded-lg border border-dashed border-neutral-200 bg-neutral-50">
            No milestones added yet
          </p>
        )}

        <div className="space-y-2">
          {draft.milestones.map((m, idx) => (
            <div key={idx} className="flex gap-2 items-start">
              <div className="flex-1">
                <Input
                  placeholder={`Milestone ${idx + 1}, e.g. Design mockups delivered`}
                  value={m.label}
                  onChange={(e) => updateMilestone(idx, 'label', e.target.value)}
                  aria-label={`Milestone ${idx + 1} description`}
                />
              </div>
              <Input
                type="date"
                value={m.dueDate}
                onChange={(e) => updateMilestone(idx, 'dueDate', e.target.value)}
                className="w-40 flex-shrink-0"
                aria-label={`Milestone ${idx + 1} due date`}
              />
              <button
                type="button"
                onClick={() => removeMilestone(idx)}
                className="h-10 w-10 flex items-center justify-center rounded-sm text-neutral-400 hover:text-error-600 hover:bg-error-50 transition-colors"
                aria-label={`Remove milestone ${idx + 1}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Step 3: Pricing ─────────────────────────────────────────────────────────

const BUDGET_TYPES = [
  { value: 'fixed', label: 'Fixed price', desc: 'One-off payment on agreed scope' },
  { value: 'hourly', label: 'Hourly rate', desc: 'Billed per hour worked' },
  { value: 'retainer', label: 'Monthly retainer', desc: 'Ongoing monthly engagement' },
] as const;

const CURRENCIES = ['GBP', 'USD', 'EUR', 'INR'] as const;

const PAYMENT_SCHEDULES: Array<{ value: ProposalDraft['paymentSchedule']; label: string }> = [
  { value: 'on_completion', label: 'On completion' },
  { value: 'milestone', label: 'Per milestone' },
  { value: 'upfront_50', label: '50% upfront, 50% on completion' },
  { value: 'monthly', label: 'Monthly (retainer)' },
];

function StepPricing({
  draft,
  onChange,
  errors,
}: {
  draft: ProposalDraft;
  onChange: (patch: Partial<ProposalDraft>) => void;
  errors: Record<string, string>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <Label className="mb-3 block">Engagement type</Label>
        <div className="grid gap-2 sm:grid-cols-3">
          {BUDGET_TYPES.map((bt) => (
            <label
              key={bt.value}
              className={cn(
                'flex flex-col gap-1 p-4 rounded-lg border cursor-pointer transition-all duration-fast',
                draft.budgetType === bt.value
                  ? 'border-primary-500 bg-primary-50 shadow-xs'
                  : 'border-neutral-200 hover:border-primary-300 hover:bg-neutral-50',
              )}
            >
              <input
                type="radio"
                name="budget-type"
                value={bt.value}
                checked={draft.budgetType === bt.value}
                onChange={() => onChange({ budgetType: bt.value })}
                className="sr-only"
              />
              <span className="text-sm font-semibold text-neutral-900">{bt.label}</span>
              <span className="text-xs text-neutral-500">{bt.desc}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="budget-amount" className="mb-1.5 block">
            {draft.budgetType === 'hourly' ? 'Hourly rate' : draft.budgetType === 'retainer' ? 'Monthly fee' : 'Total budget'}
          </Label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 flex items-center">
              <select
                value={draft.currency}
                onChange={(e) => onChange({ currency: e.target.value as ProposalDraft['currency'] })}
                className="h-full rounded-l-sm border-r border-neutral-300 bg-neutral-50 pl-2 pr-6 text-sm text-neutral-700 focus:outline-none focus:border-primary-500 appearance-none"
                aria-label="Currency"
                style={{ minWidth: '4.5rem' }}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <Input
              id="budget-amount"
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={draft.budgetAmount}
              onChange={(e) => onChange({ budgetAmount: e.target.value })}
              error={!!errors.budgetAmount}
              className="pl-20"
              aria-describedby={errors.budgetAmount ? 'budget-err' : undefined}
            />
          </div>
          {errors.budgetAmount && (
            <p id="budget-err" className="mt-1 text-xs text-error-600 flex items-center gap-1">
              <AlertCircle className="h-3 w-3" /> {errors.budgetAmount}
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="payment-schedule" className="mb-1.5 block">
            Payment schedule
          </Label>
          <select
            id="payment-schedule"
            value={draft.paymentSchedule}
            onChange={(e) =>
              onChange({ paymentSchedule: e.target.value as ProposalDraft['paymentSchedule'] })
            }
            className="w-full h-10 rounded-sm border border-neutral-300 bg-neutral-0 px-3 text-sm text-neutral-900 focus:outline-none focus:border-primary-500 focus:shadow-[0_0_0_3px_rgba(99,102,241,0.15)]"
          >
            {PAYMENT_SCHEDULES.map((ps) => (
              <option key={ps.value} value={ps.value}>
                {ps.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        role="note"
        className="flex items-start gap-3 p-4 rounded-lg border border-amber-200 bg-amber-50"
      >
        <AlertCircle className="h-4 w-4 text-accent-600 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs text-neutral-700">
          <strong className="font-semibold">MVP note:</strong> Escrow is not available in the current version. Payments are handled
          directly between supplier and client. Use the Report button if a dispute arises.
        </p>
      </div>
    </div>
  );
}

// ─── Step 4: Attachments ──────────────────────────────────────────────────────

function StepAttachments({
  draft,
  onChange,
}: {
  draft: ProposalDraft;
  onChange: (patch: Partial<ProposalDraft>) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState('');

  function handleFiles(files: FileList | null) {
    if (!files) return;
    const names = Array.from(files).map((f) => f.name);
    onChange({ attachmentNames: [...draft.attachmentNames, ...names].slice(0, 5) });
  }

  function removeFile(name: string) {
    onChange({ attachmentNames: draft.attachmentNames.filter((n) => n !== name) });
  }

  function addLink() {
    try {
      new URL(linkInput);
      setLinkError('');
      if (!draft.portfolioLinks.includes(linkInput)) {
        onChange({ portfolioLinks: [...draft.portfolioLinks, linkInput].slice(0, 10) });
      }
      setLinkInput('');
    } catch {
      setLinkError('Please enter a valid URL (include https://)');
    }
  }

  function removeLink(link: string) {
    onChange({ portfolioLinks: draft.portfolioLinks.filter((l) => l !== link) });
  }

  return (
    <div className="space-y-6">
      {/* File drop zone */}
      <div>
        <Label className="mb-2 block">Documents</Label>
        <div
          role="button"
          tabIndex={0}
          aria-label="Upload documents — click or drag files here"
          onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={cn(
            'flex flex-col items-center justify-center gap-2 p-8 rounded-lg border-2 border-dashed cursor-pointer transition-all duration-fast',
            dragOver
              ? 'border-primary-400 bg-primary-50'
              : 'border-neutral-300 bg-neutral-50 hover:border-primary-300 hover:bg-primary-50',
          )}
        >
          <Upload className="h-8 w-8 text-neutral-300" aria-hidden="true" />
          <p className="text-sm font-medium text-neutral-600">
            Drop files here, or <span className="text-primary-600 underline underline-offset-2">browse</span>
          </p>
          <p className="text-xs text-neutral-400">PDF, DOCX, PNG, JPEG — max 10 MB each, up to 5 files</p>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.doc,.png,.jpg,.jpeg"
          className="sr-only"
          aria-hidden="true"
          onChange={(e) => handleFiles(e.target.files)}
        />

        {draft.attachmentNames.length > 0 && (
          <ul className="mt-3 space-y-2" aria-label="Attached files">
            {draft.attachmentNames.map((name) => (
              <li
                key={name}
                className="flex items-center gap-2 px-3 py-2 rounded-sm bg-neutral-50 border border-neutral-200 text-sm"
              >
                <FileText className="h-4 w-4 text-primary-500 shrink-0" aria-hidden="true" />
                <span className="flex-1 truncate text-neutral-700">{name}</span>
                <button
                  type="button"
                  onClick={() => removeFile(name)}
                  className="text-neutral-400 hover:text-error-600 transition-colors"
                  aria-label={`Remove ${name}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Portfolio / external links */}
      <div>
        <Label htmlFor="portfolio-link" className="mb-2 block">
          Portfolio links
        </Label>
        <p className="text-xs text-neutral-400 mb-2">
          Add links to relevant work, case studies, or your portfolio (up to 10)
        </p>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" aria-hidden="true" />
            <Input
              id="portfolio-link"
              type="url"
              placeholder="https://your-portfolio.com/case-study"
              value={linkInput}
              onChange={(e) => {
                setLinkInput(e.target.value);
                setLinkError('');
              }}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addLink())}
              className="pl-9"
              error={!!linkError}
              aria-describedby={linkError ? 'link-err' : undefined}
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={addLink}
            disabled={!linkInput || draft.portfolioLinks.length >= 10}
          >
            Add
          </Button>
        </div>
        {linkError && (
          <p id="link-err" className="mt-1 text-xs text-error-600 flex items-center gap-1">
            <AlertCircle className="h-3 w-3" /> {linkError}
          </p>
        )}

        {draft.portfolioLinks.length > 0 && (
          <ul className="mt-3 space-y-2" aria-label="Portfolio links">
            {draft.portfolioLinks.map((link) => (
              <li
                key={link}
                className="flex items-center gap-2 px-3 py-2 rounded-sm bg-neutral-50 border border-neutral-200 text-sm"
              >
                <LinkIcon className="h-4 w-4 text-secondary-500 shrink-0" aria-hidden="true" />
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 truncate text-primary-600 hover:underline underline-offset-2"
                >
                  {link}
                </a>
                <button
                  type="button"
                  onClick={() => removeLink(link)}
                  className="text-neutral-400 hover:text-error-600 transition-colors"
                  aria-label={`Remove ${link}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ─── Review summary ───────────────────────────────────────────────────────────

function ReviewSummary({ draft }: { draft: ProposalDraft }) {
  return (
    <div className="space-y-6">
      <p className="text-sm text-neutral-500">
        Review your proposal before sending to <strong className="text-neutral-800">{draft.recipientName}</strong>.
      </p>

      {[
        {
          label: 'Scope',
          rows: [
            { key: 'Title', value: draft.scopeTitle || '—' },
            { key: 'Description', value: draft.scopeDescription ? `${draft.scopeDescription.slice(0, 120)}…` : '—' },
          ],
        },
        {
          label: 'Timeline',
          rows: [
            { key: 'Start date', value: draft.startDate || 'Not specified' },
            {
              key: 'Duration',
              value: draft.estimatedDuration
                ? `${draft.estimatedDuration} ${draft.durationUnit}`
                : 'Not specified',
            },
            { key: 'Milestones', value: draft.milestones.length ? `${draft.milestones.length} milestone(s)` : 'None' },
          ],
        },
        {
          label: 'Pricing',
          rows: [
            { key: 'Type', value: BUDGET_TYPES.find((b) => b.value === draft.budgetType)?.label ?? draft.budgetType },
            {
              key: 'Amount',
              value: draft.budgetAmount ? `${draft.currency} ${parseFloat(draft.budgetAmount).toLocaleString()}` : '—',
            },
            {
              key: 'Payment',
              value: PAYMENT_SCHEDULES.find((p) => p.value === draft.paymentSchedule)?.label ?? draft.paymentSchedule,
            },
          ],
        },
        {
          label: 'Attachments',
          rows: [
            { key: 'Files', value: draft.attachmentNames.length ? draft.attachmentNames.join(', ') : 'None' },
            { key: 'Links', value: draft.portfolioLinks.length ? `${draft.portfolioLinks.length} link(s)` : 'None' },
          ],
        },
      ].map((section) => (
        <div key={section.label} className="rounded-lg border border-neutral-200 overflow-hidden">
          <div className="px-4 py-2.5 bg-neutral-50 border-b border-neutral-200">
            <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">{section.label}</h3>
          </div>
          <dl className="divide-y divide-neutral-100">
            {section.rows.map((row) => (
              <div key={row.key} className="flex px-4 py-3 gap-4">
                <dt className="text-xs text-neutral-500 font-medium w-28 shrink-0">{row.key}</dt>
                <dd className="text-sm text-neutral-800 flex-1">{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

// ─── Validation ───────────────────────────────────────────────────────────────

function validateStep(step: number, draft: ProposalDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (step === 1) {
    if (!draft.scopeTitle.trim()) errors.scopeTitle = 'Title is required';
    if (draft.scopeDescription.trim().length < 50)
      errors.scopeDescription = 'Please write at least 50 characters describing your scope';
  }
  if (step === 2) {
    if (!draft.estimatedDuration) errors.estimatedDuration = 'Duration is required';
  }
  if (step === 3) {
    if (!draft.budgetAmount || parseFloat(draft.budgetAmount) <= 0)
      errors.budgetAmount = 'Please enter a valid amount';
  }
  return errors;
}

// ─── Main Wizard ──────────────────────────────────────────────────────────────

const EMPTY_DRAFT = (opportunityId: string, opportunityTitle: string, recipientName: string): ProposalDraft => ({
  opportunityId,
  opportunityTitle,
  recipientName,
  scopeTitle: '',
  scopeDescription: '',
  startDate: '',
  estimatedDuration: '',
  durationUnit: 'weeks',
  milestones: [],
  budgetType: 'fixed',
  budgetAmount: '',
  currency: 'GBP',
  paymentSchedule: 'on_completion',
  portfolioLinks: [],
  attachmentNames: [],
});

export function ProposalWizard({
  opportunityId,
  opportunityTitle,
  recipientName,
  onSubmit,
  onSaveDraft,
  onCancel,
  initialDraft,
}: ProposalWizardProps) {
  const [step, setStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [draft, setDraft] = useState<ProposalDraft>({
    ...EMPTY_DRAFT(opportunityId, opportunityTitle, recipientName),
    ...initialDraft,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [autoSaveState, setAutoSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [submitting, setSubmitting] = useState(false);
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const totalSteps = 5; // 4 steps + review

  const updateDraft = useCallback(
    (patch: Partial<ProposalDraft>) => {
      setDraft((prev) => {
        const next = { ...prev, ...patch };

        // Debounce auto-save
        if (onSaveDraft) {
          if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
          setAutoSaveState('saving');
          autoSaveTimer.current = setTimeout(async () => {
            try {
              await onSaveDraft(next);
              setAutoSaveState('saved');
              setTimeout(() => setAutoSaveState('idle'), 3000);
            } catch {
              setAutoSaveState('error');
            }
          }, 1500);
        }

        return next;
      });
      setErrors({});
    },
    [onSaveDraft],
  );

  useEffect(() => {
    return () => {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    };
  }, []);

  function goNext() {
    if (step <= 4) {
      const stepErrors = validateStep(step, draft);
      if (Object.keys(stepErrors).length > 0) {
        setErrors(stepErrors);
        return;
      }
      setCompletedSteps((prev) => new Set([...prev, step]));
    }
    setStep((s) => Math.min(s + 1, totalSteps));
    setErrors({});
  }

  function goPrev() {
    setStep((s) => Math.max(s - 1, 1));
    setErrors({});
  }

  async function handleSubmit() {
    setSubmitting(true);
    try {
      await onSubmit(draft);
    } finally {
      setSubmitting(false);
    }
  }

  const isReview = step === 5;

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-1">
          <h1 className="text-display-sm font-bold text-neutral-900">New Proposal</h1>
          <AutoSaveIndicator state={autoSaveState} />
        </div>
        <p className="text-sm text-neutral-500">
          Responding to: <span className="font-medium text-neutral-700">{opportunityTitle}</span>
        </p>
      </div>

      <StepBar current={step <= 4 ? step : 4} completed={completedSteps} />

      {/* Step content */}
      <div
        className="bg-neutral-0 rounded-xl border border-neutral-200 shadow-sm p-6 mb-6 min-h-[340px]"
        role="main"
      >
        {step === 1 && (
          <>
            <h2 className="text-lg font-semibold text-neutral-900 mb-4">Describe your scope</h2>
            <StepScope draft={draft} onChange={updateDraft} errors={errors} />
          </>
        )}
        {step === 2 && (
          <>
            <h2 className="text-lg font-semibold text-neutral-900 mb-4">Set your timeline</h2>
            <StepTimeline draft={draft} onChange={updateDraft} errors={errors} />
          </>
        )}
        {step === 3 && (
          <>
            <h2 className="text-lg font-semibold text-neutral-900 mb-4">Pricing</h2>
            <StepPricing draft={draft} onChange={updateDraft} errors={errors} />
          </>
        )}
        {step === 4 && (
          <>
            <h2 className="text-lg font-semibold text-neutral-900 mb-4">Attachments & portfolio</h2>
            <StepAttachments draft={draft} onChange={updateDraft} />
          </>
        )}
        {isReview && (
          <>
            <h2 className="text-lg font-semibold text-neutral-900 mb-4">Review & send</h2>
            <ReviewSummary draft={draft} />
          </>
        )}
      </div>

      {/* Footer nav */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-2">
          {step > 1 && (
            <Button type="button" variant="ghost" size="md" onClick={goPrev} disabled={submitting}>
              <ChevronLeft className="h-4 w-4" />
              Back
            </Button>
          )}
          {step === 1 && (
            <Button type="button" variant="ghost" size="md" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-neutral-400 hidden sm:block" aria-live="polite">
            Step {step} of {totalSteps}
          </span>
          {!isReview ? (
            <Button type="button" variant="primary" size="md" onClick={goNext}>
              Continue
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting ? 'Sending…' : 'Send proposal'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
