'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { ContractReviewView, ContractTerms } from '@/components/supplier/ContractReviewView';
import { ReportSupplierModal } from '@/components/ReportSupplierModal';

export default function ContractPage() {
  const { proposalId } = useParams<{ proposalId: string }>();
  const [contract, setContract] = useState<ContractTerms | null>(null);
  const [loading, setLoading] = useState(true);
  const [showReport, setShowReport] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/proposals/${proposalId}/contract`);
        if (res.ok) {
          const data = await res.json();
          setContract(data.contract);
        }
      } catch {
        // non-blocking
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [proposalId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]" aria-busy="true" aria-label="Loading contract">
        <div className="h-8 w-8 rounded-full border-2 border-primary-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!contract) {
    return (
      <div className="text-center py-20">
        <p className="text-neutral-500 text-sm">Contract not found or no longer available.</p>
      </div>
    );
  }

  return (
    <>
      <ContractReviewView
        contract={contract}
        onAccept={async () => {
          await fetch(`/api/proposals/${proposalId}/contract/accept`, { method: 'POST' });
        }}
        onRequestChanges={async (note) => {
          await fetch(`/api/proposals/${proposalId}/contract/changes`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ note }),
          });
        }}
        onDecline={async () => {
          await fetch(`/api/proposals/${proposalId}/contract/decline`, { method: 'POST' });
        }}
        onReport={() => setShowReport(true)}
      />

      {showReport && (
        <ReportSupplierModal
          supplierId={contract.founderName}
          supplierName={contract.founderName}
          onClose={() => setShowReport(false)}
        />
      )}
    </>
  );
}
