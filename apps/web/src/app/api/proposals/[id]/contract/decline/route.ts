export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getClient } from '@vb/database';

export async function POST(
  _req: Request,
  { params }: { params: { id: string } },
): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if ((session.user as { role?: string }).role !== 'supplier') {
    return NextResponse.json({ error: 'Forbidden — supplier role required' }, { status: 403 });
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

  await (db as any).proposal.update({
    where: { id: params.id },
    data: { status: 'rejected' },
  });

  return new NextResponse(null, { status: 200 });
}
