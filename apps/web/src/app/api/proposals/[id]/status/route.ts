export const dynamic = 'force-dynamic';

import { type NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getClient } from '@vb/database';

const VALID_STATUSES = ['draft', 'sent', 'under_review', 'accepted', 'rejected', 'withdrawn'] as const;
type ProposalStatus = (typeof VALID_STATUSES)[number];

// Supplier-allowed transitions: from → allowed next statuses
const ALLOWED_TRANSITIONS: Record<ProposalStatus, ProposalStatus[]> = {
  draft: ['sent', 'withdrawn'],
  sent: ['withdrawn'],
  under_review: ['withdrawn'],
  accepted: [],
  rejected: [],
  withdrawn: [],
};

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } },
): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if ((session.user as { role?: string }).role !== 'supplier') {
    return NextResponse.json({ error: 'Forbidden — supplier role required' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { status } = body;
  if (!status || !VALID_STATUSES.includes(status as ProposalStatus)) {
    return NextResponse.json(
      { error: `status must be one of: ${VALID_STATUSES.join(', ')}` },
      { status: 400 },
    );
  }

  const db = getClient();
  const proposal = await (db as any).proposal.findUnique({
    where: { id: params.id },
    select: { supplierId: true, status: true },
  });

  if (!proposal) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  if (proposal.supplierId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const currentStatus = proposal.status as ProposalStatus;
  const allowed = ALLOWED_TRANSITIONS[currentStatus] ?? [];
  if (!allowed.includes(status as ProposalStatus)) {
    return NextResponse.json(
      { error: `Invalid transition: ${currentStatus} → ${status as string}` },
      { status: 422 },
    );
  }

  const updated = await (db as any).proposal.update({
    where: { id: params.id },
    data: {
      status: status as string,
      ...(status === 'sent' ? { sentAt: new Date() } : {}),
    },
    select: { id: true, status: true, sentAt: true, updatedAt: true },
  });

  return NextResponse.json({ proposal: updated });
}
