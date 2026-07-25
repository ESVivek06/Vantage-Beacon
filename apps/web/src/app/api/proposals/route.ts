export const dynamic = 'force-dynamic';

import { type NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getClient } from '@vb/database';

export async function GET(): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if ((session.user as { role?: string }).role !== 'supplier') {
    return NextResponse.json({ error: 'Forbidden — supplier role required' }, { status: 403 });
  }

  const db = getClient();
  const proposals = await (db as any).proposal.findMany({
    where: { supplierId: session.user.id },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      opportunityTitle: true,
      recipientName: true,
      recipientRole: true,
      status: true,
      budgetAmount: true,
      currency: true,
      sentAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({ proposals });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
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

  const {
    opportunityId,
    opportunityTitle,
    recipientName,
    recipientRole,
    scopeTitle,
    scopeDescription,
    startDate,
    estimatedDuration,
    durationUnit,
    milestones,
    budgetType,
    budgetAmount,
    currency,
    paymentSchedule,
    portfolioLinks,
    attachmentNames,
    status,
  } = body;

  if (!opportunityTitle || !scopeTitle || !scopeDescription || !budgetAmount) {
    return NextResponse.json({ error: 'Missing required fields: opportunityTitle, scopeTitle, scopeDescription, budgetAmount' }, { status: 400 });
  }

  const isSending = status === 'sent';

  const db = getClient();
  const proposal = await (db as any).proposal.create({
    data: {
      supplierId: session.user.id,
      opportunityId: (opportunityId as string) ?? '',
      opportunityTitle: opportunityTitle as string,
      recipientName: (recipientName as string) ?? '',
      recipientRole: (recipientRole as string) ?? 'founder',
      scopeTitle: scopeTitle as string,
      scopeDescription: scopeDescription as string,
      startDate: (startDate as string) || null,
      estimatedDuration: (estimatedDuration as string) || null,
      durationUnit: (durationUnit as string) || 'weeks',
      milestones: (milestones as object[]) ?? [],
      budgetType: (budgetType as string) || 'fixed',
      budgetAmount: budgetAmount as string,
      currency: (currency as string) || 'GBP',
      paymentSchedule: (paymentSchedule as string) || 'on_completion',
      portfolioLinks: (portfolioLinks as string[]) ?? [],
      attachmentNames: (attachmentNames as string[]) ?? [],
      status: isSending ? 'sent' : 'draft',
      sentAt: isSending ? new Date() : null,
    },
    select: { id: true, status: true },
  });

  return NextResponse.json({ proposal }, { status: 201 });
}
