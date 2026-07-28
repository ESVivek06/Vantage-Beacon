export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getClient } from '@vb/database';

export async function GET(): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getClient();
  const userId = session.user.id;

  const matches = await db.match.findMany({
    where: { sourceId: userId, deletedAt: null },
    orderBy: { matchedAt: 'desc' },
    take: 10,
    include: { target: { select: { id: true, name: true, role: true, image: true } } },
  });

  // No Escrow or Dispute DB models yet — return empty stubs; future migration will populate these.
  return NextResponse.json({
    earningsPence: 0,
    contracts: [],
    disputes: [],
    matches,
  });
}
