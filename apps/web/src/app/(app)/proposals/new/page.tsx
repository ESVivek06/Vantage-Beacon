'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { ProposalWizard, ProposalDraft } from '@/components/supplier/ProposalWizard';

function NewProposalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const opportunityId = searchParams.get('opportunityId') ?? '';
  const opportunityTitle = searchParams.get('title') ?? 'Untitled Opportunity';
  const recipientName = searchParams.get('recipient') ?? 'the project owner';

  async function handleSubmit(draft: ProposalDraft) {
    const res = await fetch('/api/proposals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...draft, status: 'sent' }),
    });

    if (!res.ok) throw new Error('Failed to submit proposal');

    const data = await res.json();
    router.push(`/proposals/${data.proposal.id}?submitted=1`);
  }

  async function handleSaveDraft(draft: ProposalDraft) {
    await fetch('/api/proposals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...draft, status: 'draft' }),
    });
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <ProposalWizard
          opportunityId={opportunityId}
          opportunityTitle={opportunityTitle}
          recipientName={recipientName}
          onSubmit={handleSubmit}
          onSaveDraft={handleSaveDraft}
          onCancel={() => router.back()}
        />
      </div>
    </div>
  );
}

export default function NewProposalPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <div className="h-8 w-8 rounded-full border-2 border-primary-600 border-t-transparent animate-spin" />
        </div>
      }
    >
      <NewProposalContent />
    </Suspense>
  );
}
