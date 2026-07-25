export const dynamic = 'force-dynamic';

import { type NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getClient } from '@vb/database';

export async function POST(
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

  let body: { note?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (!body.note?.trim()) {
    return NextResponse.json({ error: 'note is required' }, { status: 400 });
  }

  const db = getClient();
  const proposal = await (db as any).proposal.findUnique({
    where: { id: params.id },
    select: { supplierId: true },
  });

  if (!proposal) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  if (proposal.supplierId !== session.user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Note: in a full implementation this would create a message thread or notification.
  // For MVP the request is acknowledged and the contract remains in under_review status.
  return new NextResponse(null, { status: 200 });
}
